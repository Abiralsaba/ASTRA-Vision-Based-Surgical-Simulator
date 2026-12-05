import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, Line } from '@react-three/drei';
import * as THREE from 'three';
import type { HandInteractionSnapshot } from '@astra/vision-engine';
import type { CabgBypassState, TrainingMode } from '@astra/simulation-engine';
import { AnatomicalHeart3D } from '../../three/AnatomicalHeart3D';
import { SurgicalInstrumentMesh } from '../SurgicalAssets3D';

interface Props {
  state: CabgBypassState;
  dominantHand: HandInteractionSnapshot;
  mode: TrainingMode;
}

/**
 * Flagship Real Heart Operation #1:
 * Off-Pump Coronary Artery Bypass Graft (LIMA-to-LAD Anastomosis).
 * Renders the REAL beating HuBMAP 3D human heart lying supine inside an open
 * median sternotomy Finochietto retractor with pericardial cradle sutures,
 * proximal yellow LAD stenotic plaque, Octopus dual-foot vacuum stabilizer + flex arm,
 * titanium Bulldog micro-clamps, longitudinal arteriotomy, mobilized LIMA graft,
 * and circumferential 7-0 blue Prolene micro-sutures.
 */
export function CabgBypassScene3D({ state, dominantHand, mode }: Props) {
  const beatingFieldRef = useRef<THREE.Group>(null);
  const pulseRingRef = useRef<THREE.Mesh>(null);

  const { ladGeo, diagLGeo, diagRGeo, limaGeo, flexArmGeo, staySutures, sutureLoops } = useMemo(() => {
    const lad = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.018, -0.185),
        new THREE.Vector3(0.002, 0.026, -0.095),
        new THREE.Vector3(0, 0.03, 0),
        new THREE.Vector3(-0.002, 0.026, 0.095),
        new THREE.Vector3(0.006, 0.015, 0.185),
      ]),
      42,
      0.013,
      16,
      false
    );

    const diagL = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.008, 0.026, -0.028),
        new THREE.Vector3(-0.085, 0.018, 0.022),
        new THREE.Vector3(-0.155, 0.004, 0.085),
      ]),
      18,
      0.0065,
      10,
      false
    );

    const diagR = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.008, 0.025, 0.038),
        new THREE.Vector3(0.095, 0.016, 0.082),
        new THREE.Vector3(0.168, 0.002, 0.132),
      ]),
      18,
      0.006,
      10,
      false
    );

    // Mobilized LIMA (Left Internal Mammary Artery) pedicle descending from superior-left chest wall
    const lima = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.24, 0.145, -0.175),
        new THREE.Vector3(0.125, 0.088, -0.095),
        new THREE.Vector3(0.036, 0.048, -0.032),
        new THREE.Vector3(0.0, 0.034, 0.0),
      ]),
      30,
      0.012,
      14,
      false
    );

    // Articulated Octopus vacuum stabilizer flexible arm anchored to the right Finochietto retractor blade
    const flexArm = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.046, -0.088),
        new THREE.Vector3(-0.095, 0.075, -0.115),
        new THREE.Vector3(-0.22, 0.082, -0.095),
        new THREE.Vector3(-0.268, 0.042, -0.045),
      ]),
      24,
      0.0085,
      12,
      false
    );

    // 4 Pericardial stay sutures retracting the pericardial cradle radially to the drapes
    const stays = [
      [new THREE.Vector3(-0.17, 0.012, -0.14), new THREE.Vector3(-0.27, 0.026, -0.18)],
      [new THREE.Vector3(0.17, 0.012, -0.14), new THREE.Vector3(0.27, 0.026, -0.18)],
      [new THREE.Vector3(-0.17, 0.012, 0.14), new THREE.Vector3(-0.27, 0.026, 0.18)],
      [new THREE.Vector3(0.17, 0.012, 0.14), new THREE.Vector3(0.27, 0.026, 0.18)],
    ];

    const loops = state.suturePoints
      .filter((s) => s.completed)
      .map((s) => {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(s.position.x - 0.013, 0.032, s.position.z),
          new THREE.Vector3(s.position.x, 0.052, s.position.z),
          new THREE.Vector3(s.position.x + 0.013, 0.032, s.position.z),
        ]);
        return { id: s.id, pts: curve.getPoints(16) };
      });

    return {
      ladGeo: lad,
      diagLGeo: diagL,
      diagRGeo: diagR,
      limaGeo: lima,
      flexArmGeo: flexArm,
      staySutures: stays,
      sutureLoops: loops,
    };
  }, [state.suturePoints]);

  // Synchronized local epicardial motion (visibly damped 85% once Octopus stabilizer locks)
  useFrame((r3f) => {
    const t = r3f.clock.getElapsedTime();
    if (pulseRingRef.current) {
      const s = 1 + Math.sin(t * 5.2) * 0.08;
      pulseRingRef.current.scale.set(s, s, 1);
    }
    if (!beatingFieldRef.current || state.bpm <= 0) return;
    const cycle = (t * (state.bpm / 60)) % 1;
    const beat = Math.exp(-Math.pow((cycle - 0.25) / 0.06, 2));
    const amp = state.stabilized ? 0.0022 : 0.0145;
    beatingFieldRef.current.position.y = beat * amp;
    beatingFieldRef.current.scale.set(1 + beat * amp * 1.15, 1, 1 + beat * amp * 1.05);
  });

  const activeToolType =
    state.stage === 'arteriotomy'
      ? 'scalpel'
      : state.stage === 'anastomosis'
        ? 'needle_holder'
        : 'forceps';

  const incisedCount = state.arteriotomyPoints.filter((p) => p.completed).length;
  const clampsReleased = state.complete;

  return (
    <group>
      {/* ==================== OPEN MEDIAN STERNOTOMY & FINOCHIETTO RETRACTOR ==================== */}
      {/* Deep Mediastinal Pericardial Well */}
      <mesh position={[0, -0.22, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.31, 48]} />
        <meshStandardMaterial color="#1a060b" roughness={0.85} />
      </mesh>

      {/* Sterile Fenestrated Surgical Drape Sheet */}
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.265, 0.56, 56]} />
        <meshStandardMaterial color="#0b2b3d" roughness={0.72} metalness={0.08} />
      </mesh>
      {/* Sub-drape Incised Pericardial Margin */}
      <mesh position={[0, 0.019, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.242, 0.272, 48]} />
        <meshStandardMaterial color="#832b34" roughness={0.42} />
      </mesh>

      {/* Finochietto Titanium Sternal Retractor Blades (Left & Right) + Ratchet Rack */}
      <group position={[0, 0.028, 0]}>
        {/* Left & Right Curved Sternal Blades */}
        <mesh position={[-0.268, 0, 0]}>
          <boxGeometry args={[0.024, 0.018, 0.3]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.18} />
        </mesh>
        <mesh position={[0.268, 0, 0]}>
          <boxGeometry args={[0.024, 0.018, 0.3]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.18} />
        </mesh>
        {/* Caudal Rack Bar & Crank Handle */}
        <mesh position={[0, 0.004, 0.245]}>
          <boxGeometry args={[0.58, 0.012, 0.02]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.22} />
        </mesh>
        <mesh position={[0.275, 0.014, 0.245]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.014, 0.014, 0.05, 16]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.95} roughness={0.14} />
        </mesh>
      </group>

      {/* Radial Pericardial Cradle Stay Sutures */}
      {staySutures.map((pts, idx) => (
        <Line key={idx} points={pts} color="#94a3b8" lineWidth={1.5} />
      ))}

      {/* Arrhythmia / Myocardial Trauma Red Rim Warning Flash */}
      {state.arrhythmiaFlash && (
        <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.248, 0.268, 48]} />
          <meshBasicMaterial color="#EF4444" transparent opacity={0.85} />
        </mesh>
      )}

      {/* ==================== REAL BEATING HuBMAP HUMAN HEART (SUPINE STERNOTOMY VIEW) ==================== */}
      <group ref={beatingFieldRef}>
        {/* Full 43,450-vertex HuBMAP Heart positioned supine so anterior LAD faces surgeon */}
        <group position={[0.012, -0.198, -0.045]} rotation={[-Math.PI / 2, 0, 0]}>
          <AnatomicalHeart3D
            visualStyle="clinical"
            bpm={state.bpm}
            stabilized={state.stabilized}
            perfusionPct={state.perfusionPct}
            scale={1.36}
          />
        </group>

        {/* Sub-Epicardial Adipose Sulcus Bed along Anterior Interventricular Groove */}
        <mesh position={[0, 0.016, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.06, 0.34]} />
          <meshStandardMaterial color="#e4be68" transparent opacity={0.34} roughness={0.38} />
        </mesh>

        {/* Surgical-Magnification Target LAD Coronary Artery + Diagonal Branches */}
        <mesh geometry={ladGeo} castShadow>
          <meshPhysicalMaterial
            color={state.perfusionPct >= 80 ? '#ef4444' : '#b91c1c'}
            emissive={state.perfusionPct >= 80 ? '#dc2626' : '#450a0a'}
            emissiveIntensity={state.perfusionPct >= 80 ? 0.55 : 0.2}
            roughness={0.18}
            clearcoat={0.92}
          />
        </mesh>
        <mesh geometry={diagLGeo}>
          <meshPhysicalMaterial color="#b91c1c" roughness={0.22} clearcoat={0.85} />
        </mesh>
        <mesh geometry={diagRGeo}>
          <meshPhysicalMaterial color="#b91c1c" roughness={0.22} clearcoat={0.85} />
        </mesh>

        {/* Proximal Calcified Atherosclerotic Stenosis Plaque (78% Occlusion Marker) */}
        <mesh position={[0, 0.029, -0.082]} rotation={[Math.PI / 2, 0, 0]}>
          <capsuleGeometry args={[0.0145, 0.022, 10, 18]} />
          <meshStandardMaterial
            color="#eab308"
            emissive="#a16207"
            emissiveIntensity={0.48}
            roughness={0.34}
          />
        </mesh>

        {/* STAGE 1: Epicardial Stabilizer Target Ring -> Locked Octopus Dual-Foot Vacuum Fork + Flex Arm */}
        {!state.stabilized ? (
          <group position={[0, 0.038, 0]}>
            <mesh ref={pulseRingRef} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.042, 0.052, 32]} />
              <meshBasicMaterial color="#F59E0B" />
            </mesh>
            {mode !== 'examination' && (
              <Html position={[0, 0.048, 0]} center distanceFactor={1.1} style={{ pointerEvents: 'none' }}>
                <div className="whitespace-nowrap rounded bg-amber-400 px-2 py-0.5 font-mono-tech text-[9px] font-bold text-slate-950 shadow">
                  1. LOCK OCTOPUS STABILIZER HERE
                </div>
              </Html>
            )}
          </group>
        ) : (
          <group position={[0, 0.035, 0]}>
            {/* Left & Right Suction Foot Prongs Straddling the Mid-LAD */}
            {[-0.04, 0.04].map((xOff, i) => (
              <group key={i} position={[xOff, 0, 0]}>
                <mesh>
                  <boxGeometry args={[0.015, 0.009, 0.155]} />
                  <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.16} />
                </mesh>
                {/* Vacuum Suction Pods */}
                {[-0.05, 0, 0.05].map((zPod, j) => (
                  <mesh key={j} position={[0, -0.006, zPod]}>
                    <cylinderGeometry args={[0.006, 0.007, 0.005, 12]} />
                    <meshStandardMaterial color="#38bdf8" roughness={0.35} />
                  </mesh>
                ))}
              </group>
            ))}
            {/* Bridge Yoke + Articulated Flex-Arm to Sternal Retractor */}
            <mesh position={[0, 0.011, -0.088]}>
              <boxGeometry args={[0.098, 0.012, 0.016]} />
              <meshStandardMaterial color="#00E5FF" metalness={0.65} roughness={0.26} />
            </mesh>
            <mesh geometry={flexArmGeo}>
              <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.22} />
            </mesh>
          </group>
        )}

        {/* STAGE 2: Proximal & Distal Titanium Bulldog Microvascular Clamps (Release cleanly on completion!) */}
        {state.stageIndex >= 1 &&
          !clampsReleased &&
          state.clamps.map((cl) => (
            <group key={cl.id} position={[cl.position.x, 0.042, cl.position.z]}>
              {cl.completed ? (
                <group>
                  <mesh rotation={[0, 0, Math.PI / 2]}>
                    <cylinderGeometry args={[0.0075, 0.0075, 0.054, 14]} />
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
                    <Html position={[0, 0.036, 0]} center distanceFactor={1.1} style={{ pointerEvents: 'none' }}>
                      <div className="whitespace-nowrap rounded bg-amber-400 px-1.5 py-0.5 font-mono-tech text-[9px] font-bold text-slate-950">
                        {cl.label.toUpperCase()}
                      </div>
                    </Html>
                  )}
                </>
              )}
            </group>
          ))}

        {/* STAGE 3: Precision Longitudinal LAD Arteriotomy Lumen */}
        {incisedCount >= 2 && (
          <mesh position={[0, 0.0435, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.0075, 0.055 * (incisedCount - 1)]} />
            <meshBasicMaterial color="#1c0207" />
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

        {/* STAGE 4: Mobilized LIMA Arterial Graft + 7-0 Blue Prolene Micro-Sutures */}
        {state.stageIndex >= 3 && (
          <>
            <mesh geometry={limaGeo} castShadow>
              <meshPhysicalMaterial
                color="#ef4444"
                emissive={state.complete ? '#dc2626' : '#7f1d1d'}
                emissiveIntensity={state.complete ? 0.6 : 0.25}
                roughness={0.18}
                clearcoat={0.92}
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
