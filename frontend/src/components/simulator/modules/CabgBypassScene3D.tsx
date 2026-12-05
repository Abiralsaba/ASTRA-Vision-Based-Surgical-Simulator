import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, Line } from '@react-three/drei';
import * as THREE from 'three';
import type { HandInteractionSnapshot } from '@astra/vision-engine';
import type { CabgBypassState, TrainingMode } from '@astra/simulation-engine';
import { SurgicalInstrumentMesh, useProceduralTissueTextures } from '../SurgicalAssets3D';

interface Props {
  state: CabgBypassState;
  dominantHand: HandInteractionSnapshot;
  mode: TrainingMode;
}

/**
 * Flagship Real Heart Operation 3D Scene:
 * Off-Pump Coronary Artery Bypass Graft (LIMA-to-LAD Anastomosis).
 * Renders a beating close-up anterior epicardial heart operating window with
 * sternotomy drapes, pulsating crimson myocardium, LAD artery with yellow stenotic plaque,
 * Octopus dual-foot epicardial stabilizer, Bulldog micro-clamps, longitudinal arteriotomy,
 * mobilized LIMA graft, and 7-0 blue Prolene circumferential micro-sutures.
 */
export function CabgBypassScene3D({ state, dominantHand, mode }: Props) {
  const beatingFieldRef = useRef<THREE.Group>(null);
  const { map, bumpMap } = useProceduralTissueTextures();

  const { ladGeo, diagLGeo, diagRGeo, limaGeo, sutureLoops } = useMemo(() => {
    const lad = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.022, -0.2),
        new THREE.Vector3(0.002, 0.028, -0.1),
        new THREE.Vector3(0, 0.03, 0),
        new THREE.Vector3(-0.002, 0.028, 0.1),
        new THREE.Vector3(0.004, 0.02, 0.2),
      ]),
      40,
      0.014,
      16,
      false
    );

    const diagL = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.008, 0.028, -0.03),
        new THREE.Vector3(-0.095, 0.022, 0.02),
        new THREE.Vector3(-0.18, 0.012, 0.09),
      ]),
      20,
      0.007,
      10,
      false
    );

    const diagR = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.008, 0.026, 0.04),
        new THREE.Vector3(0.11, 0.02, 0.09),
        new THREE.Vector3(0.19, 0.01, 0.14),
      ]),
      20,
      0.0065,
      10,
      false
    );

    // Mobilized LIMA Graft descending gracefully onto the mid-LAD arteriotomy
    const lima = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.22, 0.16, -0.16),
        new THREE.Vector3(-0.11, 0.095, -0.09),
        new THREE.Vector3(-0.03, 0.052, -0.03),
        new THREE.Vector3(0.0, 0.036, 0.0),
      ]),
      28,
      0.0125,
      14,
      false
    );

    const loops = state.suturePoints
      .filter((s) => s.completed)
      .map((s) => {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(s.position.x - 0.012, 0.032, s.position.z),
          new THREE.Vector3(s.position.x, 0.052, s.position.z),
          new THREE.Vector3(s.position.x + 0.012, 0.032, s.position.z),
        ]);
        return { id: s.id, pts: curve.getPoints(16) };
      });

    return { ladGeo: lad, diagLGeo: diagL, diagRGeo: diagR, limaGeo: lima, sutureLoops: loops };
  }, [state.suturePoints]);

  // Live beating anterior myocardial field — noticeably damped once epicardial stabilizer locks!
  useFrame((r3f) => {
    if (!beatingFieldRef.current || state.bpm <= 0) return;
    const t = r3f.clock.getElapsedTime();
    const cycle = (t * (state.bpm / 60)) % 1;
    const beat = Math.exp(-Math.pow((cycle - 0.25) / 0.06, 2));
    const amp = state.stabilized ? 0.0025 : 0.014;
    beatingFieldRef.current.position.y = beat * amp;
    beatingFieldRef.current.scale.set(1 + beat * amp * 1.4, 1, 1 + beat * amp * 1.2);
  });

  const activeToolType =
    state.stage === 'arteriotomy'
      ? 'scalpel'
      : state.stage === 'anastomosis'
        ? 'needle_holder'
        : 'forceps';

  const incisedCount = state.arteriotomyPoints.filter((p) => p.completed).length;

  return (
    <group>
      {/* Sterile Median Sternotomy Retractor & Surgical Drape Rim */}
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.255, 0.44, 48]} />
        <meshStandardMaterial color="#0b293b" roughness={0.65} metalness={0.12} />
      </mesh>
      <mesh position={[0, 0.022, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.26, 0.011, 14, 48]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.18} />
      </mesh>

      {/* Beating Anterior Epicardial Cardiac Field */}
      <group ref={beatingFieldRef}>
        {/* Curved Convex Anterior Ventricular Myocardium Dome */}
        <mesh position={[0, -0.08, 0]} scale={[1.15, 0.48, 1.12]} receiveShadow>
          <sphereGeometry args={[0.24, 48, 32]} />
          <meshPhysicalMaterial
            map={map}
            bumpMap={bumpMap}
            bumpScale={0.008}
            color="#a62b38"
            roughness={0.22}
            clearcoat={0.86}
            clearcoatRoughness={0.14}
          />
        </mesh>

        {/* Sub-Epicardial Adipose Sulcus Bed along LAD */}
        <mesh position={[0, 0.018, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.068, 0.36]} />
          <meshStandardMaterial color="#e5c16a" transparent opacity={0.42} roughness={0.35} />
        </mesh>

        {/* Main Left Anterior Descending (LAD) Coronary Artery + Diagonals */}
        <mesh geometry={ladGeo} castShadow>
          <meshPhysicalMaterial
            color={state.perfusionPct >= 80 ? '#ef4444' : '#b91c1c'}
            emissive={state.perfusionPct >= 80 ? '#dc2626' : '#450a0a'}
            emissiveIntensity={state.perfusionPct >= 80 ? 0.55 : 0.2}
            roughness={0.18}
            clearcoat={0.9}
          />
        </mesh>
        <mesh geometry={diagLGeo}>
          <meshPhysicalMaterial color="#b91c1c" roughness={0.22} clearcoat={0.85} />
        </mesh>
        <mesh geometry={diagRGeo}>
          <meshPhysicalMaterial color="#b91c1c" roughness={0.22} clearcoat={0.85} />
        </mesh>

        {/* Proximal Stenotic Atherosclerotic Plaque Marker */}
        <mesh position={[0, 0.03, -0.082]} rotation={[Math.PI / 2, 0, 0]}>
          <capsuleGeometry args={[0.0155, 0.022, 8, 16]} />
          <meshStandardMaterial color="#eab308" emissive="#a16207" emissiveIntensity={0.45} roughness={0.35} />
        </mesh>

        {/* STAGE 1: Epicardial Stabilizer Target Ring / Locked Octopus Dual-Foot Fork */}
        {!state.stabilized ? (
          <group position={[0, 0.038, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.042, 0.052, 32]} />
              <meshBasicMaterial color="#F59E0B" />
            </mesh>
            {mode !== 'examination' && (
              <Html position={[0, 0.045, 0]} center distanceFactor={1.1} style={{ pointerEvents: 'none' }}>
                <div className="whitespace-nowrap rounded bg-amber-400 px-2 py-0.5 font-mono-tech text-[9px] font-bold text-slate-950">
                  1. LOCK EPICARDIAL STABILIZER HERE
                </div>
              </Html>
            )}
          </group>
        ) : (
          /* Locked Dual-Prong Vacuum Cardiac Stabilizer Fork straddling LAD */
          <group position={[0, 0.036, 0]}>
            <mesh position={[-0.042, 0, 0]}>
              <boxGeometry args={[0.016, 0.01, 0.155]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.16} />
            </mesh>
            <mesh position={[0.042, 0, 0]}>
              <boxGeometry args={[0.016, 0.01, 0.155]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.16} />
            </mesh>
            <mesh position={[0, 0.012, -0.09]}>
              <boxGeometry args={[0.1, 0.012, 0.016]} />
              <meshStandardMaterial color="#00E5FF" metalness={0.65} roughness={0.28} />
            </mesh>
          </group>
        )}

        {/* STAGE 2: Proximal & Distal Bulldog Microvascular Clamps */}
        {state.stageIndex >= 1 &&
          state.clamps.map((cl) => (
            <group key={cl.id} position={[cl.position.x, 0.042, cl.position.z]}>
              {cl.completed ? (
                <group>
                  {/* Gleaming Titanium Bulldog Clamp Applied Across Vessel */}
                  <mesh rotation={[0, 0, Math.PI / 2]}>
                    <cylinderGeometry args={[0.008, 0.008, 0.055, 14]} />
                    <meshStandardMaterial color="#f8fafc" metalness={0.96} roughness={0.12} />
                  </mesh>
                  <mesh position={[0.032, 0.008, 0]}>
                    <boxGeometry args={[0.022, 0.014, 0.018]} />
                    <meshStandardMaterial color="#10B981" metalness={0.6} roughness={0.25} />
                  </mesh>
                </group>
              ) : (
                <>
                  <mesh rotation={[-Math.PI / 2, 0, 0]}>
                    <ringGeometry args={[0.022, 0.03, 28]} />
                    <meshBasicMaterial color="#F59E0B" />
                  </mesh>
                  {mode !== 'examination' && (
                    <Html position={[0, 0.035, 0]} center distanceFactor={1.1} style={{ pointerEvents: 'none' }}>
                      <div className="whitespace-nowrap rounded bg-amber-400 px-1.5 py-0.5 font-mono-tech text-[9px] font-bold text-slate-950">
                        {cl.label.toUpperCase()}
                      </div>
                    </Html>
                  )}
                </>
              )}
            </group>
          ))}

        {/* STAGE 3: Precision Longitudinal Arteriotomy Checkpoints & Incised Lumen */}
        {incisedCount >= 2 && (
          <mesh position={[0, 0.0445, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.008, 0.055 * (incisedCount - 1)]} />
            <meshBasicMaterial color="#1f0308" />
          </mesh>
        )}
        {state.stage === 'arteriotomy' &&
          state.arteriotomyPoints.map((pt) => (
            <group key={pt.id} position={[pt.position.x, 0.046, pt.position.z]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.012, 0.018, 24]} />
                <meshBasicMaterial color={pt.completed ? '#10B981' : '#F59E0B'} />
              </mesh>
            </group>
          ))}

        {/* STAGE 4: Mobilized LIMA Graft + Circumferential 7-0 Blue Prolene Micro-Sutures */}
        {state.stageIndex >= 3 && (
          <>
            <mesh geometry={limaGeo} castShadow>
              <meshPhysicalMaterial
                color="#ef4444"
                emissive={state.complete ? '#dc2626' : '#7f1d1d'}
                emissiveIntensity={state.complete ? 0.55 : 0.25}
                roughness={0.2}
                clearcoat={0.9}
              />
            </mesh>
            {sutureLoops.map((loop) => (
              <Line key={loop.id} points={loop.pts} color="#38BDF8" lineWidth={3.5} />
            ))}
            {state.stage === 'anastomosis' &&
              state.suturePoints.map((s) => (
                <group key={s.id} position={[s.position.x, 0.046, s.position.z]}>
                  <mesh rotation={[-Math.PI / 2, 0, 0]}>
                    <ringGeometry args={[0.011, 0.017, 24]} />
                    <meshBasicMaterial color={s.completed ? '#10B981' : '#38BDF8'} />
                  </mesh>
                </group>
              ))}
          </>
        )}
      </group>

      {/* Dominant Hand Precision Cardiac Micro-Instrument */}
      <group
        position={[
          dominantHand.worldPosition.x,
          Math.max(0.032, dominantHand.worldPosition.y) + 0.045,
          dominantHand.worldPosition.z,
        ]}
        rotation={[0.28, -dominantHand.wristRollRad * 0.75, -0.35]}
      >
        <SurgicalInstrumentMesh
          type={activeToolType}
          jawOpen={dominantHand.jawOpen}
          actionActive={dominantHand.instrumentActionActive}
          accentColor={dominantHand.isFrozen ? '#EF4444' : '#00E5FF'}
          scale={0.98}
        />
      </group>
    </group>
  );
}
