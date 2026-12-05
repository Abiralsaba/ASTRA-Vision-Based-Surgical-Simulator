import { useCallback, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Line, OrbitControls, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import type { SurgicalInstrumentType } from '@astra/vision-engine';
import { SurgicalInstrumentMesh } from '../simulator/SurgicalAssets3D';
import { LocalStudioEnvironment } from '../three/LocalStudioEnvironment';
import { useViewportVisibility } from '../../hooks/useViewportVisibility';

interface DemoSceneProps {
  closureRef: React.MutableRefObject<number>;
  rollRef: React.MutableRefObject<number>;
  autoPlay: boolean;
  instrument: SurgicalInstrumentType;
  onSyncReadout: (closurePct: number, rollDeg: number, locked: boolean) => void;
}

const BONE_PAIRS: ReadonlyArray<readonly [number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // Thumb
  [0, 5], [5, 6], [6, 7], [7, 8],       // Index
  [0, 9], [9, 10], [10, 11], [11, 12],  // Middle
  [0, 13], [13, 14], [14, 15], [15, 16],// Ring
  [0, 17], [17, 18], [18, 19], [19, 20],// Pinky
  [5, 9], [9, 13], [13, 17],            // Palm arch
];

function computeHandJoints(closure: number): THREE.Vector3[] {
  const c = Math.max(0, Math.min(1, closure));
  const pts: THREE.Vector3[] = new Array(21);

  // Wrist (0) & 4 MCP knuckles (5, 9, 13, 17)
  pts[0] = new THREE.Vector3(0, -0.58, 0);
  pts[5] = new THREE.Vector3(-0.27, -0.05, 0.04);
  pts[9] = new THREE.Vector3(-0.08, 0.01, 0.02);
  pts[13] = new THREE.Vector3(0.11, -0.03, 0);
  pts[17] = new THREE.Vector3(0.28, -0.11, -0.03);

  // Thumb (1..4) articulates inward toward index tip as closure rises
  pts[1] = new THREE.Vector3(-0.28, -0.44, 0.1);
  pts[2] = new THREE.Vector3(-0.46 + c * 0.06, -0.22 + c * 0.04, 0.18 + c * 0.06);
  pts[3] = new THREE.Vector3(-0.56 + c * 0.16, 0.02 + c * 0.07, 0.24 + c * 0.12);
  pts[4] = new THREE.Vector3(-0.58 + c * 0.28, 0.24 + c * 0.09, 0.28 + c * 0.16);

  // Index finger (5..8) curves cleanly to meet thumb tip at closure = 1
  pts[6] = new THREE.Vector3(-0.29, 0.25 - c * 0.03, 0.09 + c * 0.09);
  pts[7] = new THREE.Vector3(-0.3, 0.48 - c * 0.1, 0.15 + c * 0.19);
  pts[8] = new THREE.Vector3(-0.29 - c * 0.01, 0.66 - c * 0.31, 0.2 + c * 0.24);

  // Middle, Ring, Pinky fingers stay poised with subtle natural sympathetic flex
  const buildFinger = (mcpIdx: number, x: number, len: number, zOff: number, flex: number) => {
    const base = pts[mcpIdx];
    const f = flex + c * 0.18;
    pts[mcpIdx + 1] = new THREE.Vector3(x, base.y + len * 0.42, zOff + f * 0.08);
    pts[mcpIdx + 2] = new THREE.Vector3(x, base.y + len * 0.74 - f * 0.05, zOff + f * 0.18);
    pts[mcpIdx + 3] = new THREE.Vector3(x, base.y + len - f * 0.14, zOff + f * 0.28);
  };
  buildFinger(9, -0.08, 0.76, 0.02, 0.06);
  buildFinger(13, 0.11, 0.7, 0, 0.12);
  buildFinger(17, 0.29, 0.56, -0.02, 0.18);

  return pts;
}

/**
 * Unified 3D Dual-Viewport Vision-to-Instrument Rig:
 * Left: Live 21-Landmark 3D Hand Skeleton · Right: Real 3D Surgical Instrument + Grabbable Suture Ring.
 */
function VisionToInstrument3DRig({
  closureRef,
  rollRef,
  autoPlay,
  instrument,
  onSyncReadout,
}: DemoSceneProps) {
  const handGroupRef = useRef<THREE.Group>(null);
  const instGroupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const jointMeshRefs = useRef<Array<THREE.Mesh | null>>([]);
  const boneMeshRefs = useRef<Array<THREE.Mesh | null>>([]);
  const pinchLineRef = useRef<THREE.Mesh>(null);
  const lastUiSyncRef = useRef(0);

  const [liveJaw, setLiveJaw] = useState(0.65);
  const [liveAction, setLiveAction] = useState(false);

  const bridgePts = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.7, 0.05, 0.1),
      new THREE.Vector3(-0.05, 0.32, 0.25),
      new THREE.Vector3(0.68, 0.08, 0.08),
    ]);
    return curve.getPoints(28);
  }, []);

  const tmpMid = useMemo(() => new THREE.Vector3(), []);
  const tmpDir = useMemo(() => new THREE.Vector3(), []);
  const upVec = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const tmpQuat = useMemo(() => new THREE.Quaternion(), []);

  useFrame((state, delta) => {
    const dt = Math.min(0.05, delta);
    const t = state.clock.getElapsedTime();
    if (autoPlay) {
      // Smooth surgical pick-pinch-rotate-release cinematic cycle
      const wave = 0.5 - 0.5 * Math.cos(t * 1.45);
      closureRef.current = Math.pow(wave, 1.15);
      rollRef.current = Math.sin(t * 0.95) * 0.65;
    }

    const closure = closureRef.current;
    const roll = rollRef.current;
    const pinching = closure >= 0.72;
    const jawOpen = 1 - closure;

    // Update 21-landmark 3D skeleton joints & cylindrical bone links
    const joints = computeHandJoints(closure);
    for (let i = 0; i < 21; i++) {
      const m = jointMeshRefs.current[i];
      if (m) m.position.copy(joints[i]);
    }
    BONE_PAIRS.forEach(([a, b], idx) => {
      const m = boneMeshRefs.current[idx];
      if (!m) return;
      const pa = joints[a];
      const pb = joints[b];
      tmpMid.addVectors(pa, pb).multiplyScalar(0.5);
      tmpDir.subVectors(pb, pa);
      const len = tmpDir.length();
      m.position.copy(tmpMid);
      m.scale.set(1, Math.max(0.001, len), 1);
      if (len > 1e-4) {
        tmpQuat.setFromUnitVectors(upVec, tmpDir.normalize());
        m.quaternion.copy(tmpQuat);
      }
    });

    // Update thumb-index glowing pinch vector bridge
    if (pinchLineRef.current) {
      const pa = joints[4];
      const pb = joints[8];
      tmpMid.addVectors(pa, pb).multiplyScalar(0.5);
      tmpDir.subVectors(pb, pa);
      const len = tmpDir.length();
      pinchLineRef.current.position.copy(tmpMid);
      pinchLineRef.current.scale.set(1, Math.max(0.005, len), 1);
      if (len > 1e-4) {
        tmpQuat.setFromUnitVectors(upVec, tmpDir.normalize());
        pinchLineRef.current.quaternion.copy(tmpQuat);
      }
    }

    // Apply smooth axial wrist roll to both 3D hand and 3D surgical instrument
    if (handGroupRef.current) {
      handGroupRef.current.rotation.z = roll * 0.65;
      handGroupRef.current.rotation.y = 0.25 + Math.sin(t * 0.5) * 0.14;
      handGroupRef.current.position.y = Math.sin(t * 1.1) * 0.04;
    }

    if (instGroupRef.current) {
      instGroupRef.current.rotation.set(0.22, -roll * 0.85, -0.42 + roll * 0.25);
      instGroupRef.current.position.y = pinching ? 0.14 : 0.02 + Math.sin(t * 1.2) * 0.03;
    }

    // Suture ring physically lifts into the air when forceps/needle driver pinch locks!
    if (ringRef.current) {
      const targetY = pinching && (instrument === 'forceps' || instrument === 'needle_holder') ? 0.04 : -0.34;
      ringRef.current.position.y += (targetY - ringRef.current.position.y) * (1 - Math.exp(-dt * 9.5));
      ringRef.current.rotation.z = roll * 0.55;
    }

    // Throttle jaw sync smoothly (~16 Hz) and push slider readouts via zero-rerender DOM refs
    if (t - lastUiSyncRef.current >= 0.06) {
      lastUiSyncRef.current = t;
      setLiveJaw(jawOpen);
      setLiveAction((prev) => (prev === pinching ? prev : pinching));
      if (autoPlay) {
        onSyncReadout(Math.round(closure * 100), Math.round((roll * 180) / Math.PI), pinching);
      }
    }
  });

  return (
    <group>
      {/* ==================== LEFT STAGE: 21-LANDMARK 3D HOLOGRAPHIC HAND ==================== */}
      <group ref={handGroupRef} position={[-1.22, -0.02, 0]}>
        {Array.from({ length: 21 }).map((_, idx) => {
          const isTip = idx === 4 || idx === 8;
          return (
            <mesh
              key={idx}
              ref={(el) => {
                jointMeshRefs.current[idx] = el;
              }}
            >
              <sphereGeometry args={[isTip ? 0.055 : 0.032, 16, 16]} />
              <meshStandardMaterial
                color={isTip ? (liveAction ? '#92db67' : '#ffffff') : '#7dd3fc'}
                emissive={isTip ? (liveAction ? '#92db67' : '#00E5FF') : '#0284c7'}
                emissiveIntensity={isTip ? 1.85 : 0.75}
                roughness={0.2}
              />
            </mesh>
          );
        })}

        {BONE_PAIRS.map((_, idx) => (
          <mesh
            key={idx}
            ref={(el) => {
              boneMeshRefs.current[idx] = el;
            }}
          >
            <cylinderGeometry args={[0.015, 0.015, 1, 10]} />
            <meshStandardMaterial
              color="#94c6d8"
              emissive="#0369a1"
              emissiveIntensity={0.45}
              metalness={0.45}
              roughness={0.28}
            />
          </mesh>
        ))}

        {/* Glowing Thumb-Index Pinch Aperture Laser Link */}
        <mesh ref={pinchLineRef}>
          <cylinderGeometry args={[0.011, 0.011, 1, 10]} />
          <meshStandardMaterial
            color={liveAction ? '#92db67' : '#f59e0b'}
            emissive={liveAction ? '#92db67' : '#f59e0b'}
            emissiveIntensity={2.0}
          />
        </mesh>

        {/* Pedestal Disc under 3D Hand */}
        <mesh position={[0, -0.68, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.42, 0.45, 48]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.35} />
        </mesh>
      </group>

      {/* ==================== TELEMETRY BRIDGE ARC ==================== */}
      <Line
        points={bridgePts}
        color={liveAction ? '#92db67' : '#38bdf8'}
        lineWidth={2}
        dashed
        dashSize={0.07}
        gapSize={0.04}
      />

      {/* ==================== RIGHT STAGE: 3D SURGICAL INSTRUMENT + TARGET RING ==================== */}
      <group position={[1.18, 0, 0]}>
        <group ref={instGroupRef} position={[0, 0.05, 0]}>
          <SurgicalInstrumentMesh
            type={instrument}
            jawOpen={liveJaw}
            actionActive={liveAction}
            accentColor={liveAction ? '#92db67' : '#00E5FF'}
            scale={3.6}
          />
        </group>

        {/* Interactive 3D Suture Transfer Ring */}
        <mesh ref={ringRef} position={[0, -0.34, 0.04]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.15, 0.04, 16, 36]} />
          <meshPhysicalMaterial
            color={liveAction ? '#92db67' : '#38bdf8'}
            emissive={liveAction ? '#4d7c0f' : '#0369a1'}
            emissiveIntensity={liveAction ? 0.65 : 0.3}
            roughness={0.18}
            metalness={0.2}
            clearcoat={0.9}
          />
        </mesh>

        {/* Sterile Surgical Tray Base */}
        <mesh position={[0, -0.52, 0]} receiveShadow>
          <cylinderGeometry args={[0.58, 0.62, 0.06, 48]} />
          <meshStandardMaterial color="#162126" metalness={0.68} roughness={0.28} />
        </mesh>
        <mesh position={[0, -0.485, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.46, 0.49, 48]} />
          <meshBasicMaterial color={liveAction ? '#92db67' : '#00E5FF'} transparent opacity={0.45} />
        </mesh>
      </group>

      <Sparkles count={28} scale={[4.4, 1.8, 1.4]} size={1.4} speed={0.35} opacity={0.35} color="#7dd3fc" />
    </group>
  );
}

const INSTRUMENTS: Array<{ id: SurgicalInstrumentType; label: string }> = [
  { id: 'forceps', label: 'Forceps' },
  { id: 'scalpel', label: 'Micro-Scalpel' },
  { id: 'needle_holder', label: 'Needle Driver' },
  { id: 'scissors', label: 'Scissors' },
];

export function GestureVisualizer() {
  const [isLocked, setIsLocked] = useState(false);
  const [autoPlay, setAutoPlay] = useState(true);
  const [instrument, setInstrument] = useState<SurgicalInstrumentType>('forceps');
  const { ref: visibilityRef, hasApproached, isVisible } = useViewportVisibility<HTMLDivElement>({
    eager: false,
    mountMargin: '550px 0px',
    activeMargin: '220px 0px',
  });

  const closureRef = useRef(0.38);
  const rollRef = useRef(0);
  const closureInputRef = useRef<HTMLInputElement | null>(null);
  const closureOutputRef = useRef<HTMLOutputElement | null>(null);
  const rollInputRef = useRef<HTMLInputElement | null>(null);
  const rollOutputRef = useRef<HTMLOutputElement | null>(null);

  const handleSyncReadout = useCallback((c: number, r: number, locked: boolean) => {
    if (closureInputRef.current) closureInputRef.current.value = String(c);
    if (closureOutputRef.current) closureOutputRef.current.textContent = `${c}%`;
    if (rollInputRef.current) rollInputRef.current.value = String(r);
    if (rollOutputRef.current) rollOutputRef.current.textContent = r > 0 ? `+${r}°` : `${r}°`;
    setIsLocked((prev) => (prev === locked ? prev : locked));
  }, []);

  const handleClosureInput = (val: number) => {
    setAutoPlay(false);
    closureRef.current = val / 100;
    if (closureOutputRef.current) closureOutputRef.current.textContent = `${val}%`;
    const locked = val >= 72;
    setIsLocked((prev) => (prev === locked ? prev : locked));
  };

  const handleRollInput = (val: number) => {
    setAutoPlay(false);
    rollRef.current = (val * Math.PI) / 180;
    if (rollOutputRef.current) rollOutputRef.current.textContent = val > 0 ? `+${val}°` : `${val}°`;
  };

  return (
    <div ref={visibilityRef} className="gesture-demo-3d">
      <div className="gesture-3d-header">
        <div className="gesture-3d-badges">
          <span className="gesture-chip">LEFT: 21-LANDMARK 3D HAND</span>
          <span className="gesture-chip">RIGHT: REAL 3D INSTRUMENT</span>
          <span className={`gesture-chip ${isLocked ? 'is-locked' : ''}`}>
            {isLocked ? '● GRASP LOCKED' : '○ JAWS OPEN'}
          </span>
        </div>

        <div className="gesture-tool-tabs" role="group" aria-label="Surgical instrument">
          {INSTRUMENTS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={instrument === t.id ? 'is-active' : ''}
              onClick={() => setInstrument(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="gesture-3d-canvas">
        {hasApproached && (
          <Canvas
            frameloop={isVisible ? 'always' : 'never'}
            shadows
            camera={{ position: [0, 0.35, 3.65], fov: 36 }}
            dpr={[1, 1.75]}
            gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          >
            <ambientLight intensity={0.55} />
            <directionalLight position={[3, 5, 4]} intensity={2.1} castShadow />
            <directionalLight position={[-4, 2, 2]} intensity={1.1} color="#38bdf8" />
            <pointLight position={[1.2, 0.6, 1.5]} intensity={1.1} color="#92db67" />
            <LocalStudioEnvironment intensity={0.75} />
            <VisionToInstrument3DRig
              closureRef={closureRef}
              rollRef={rollRef}
              autoPlay={autoPlay}
              instrument={instrument}
              onSyncReadout={handleSyncReadout}
            />
            <OrbitControls
              enableZoom={false}
              enablePan={false}
              enableDamping
              dampingFactor={0.07}
              maxPolarAngle={Math.PI * 0.65}
              minPolarAngle={Math.PI * 0.3}
            />
          </Canvas>
        )}
      </div>

      <div className="gesture-3d-controls">
        <label className="gesture-slider">
          <span>Pinch Closure</span>
          <input
            ref={closureInputRef}
            type="range"
            min={0}
            max={100}
            defaultValue={38}
            onChange={(e) => handleClosureInput(Number(e.target.value))}
          />
          <output ref={closureOutputRef}>38%</output>
        </label>

        <label className="gesture-slider">
          <span>Wrist Axial Roll</span>
          <input
            ref={rollInputRef}
            type="range"
            min={-65}
            max={65}
            defaultValue={0}
            onChange={(e) => handleRollInput(Number(e.target.value))}
          />
          <output ref={rollOutputRef}>0°</output>
        </label>
      </div>
    </div>
  );
}
