import { useMemo } from 'react';
import { Html, Line } from '@react-three/drei';
import * as THREE from 'three';
import type { HandInteractionSnapshot } from '@astra/vision-engine';
import type { IncisionTrainerState, TrainingMode } from '@astra/simulation-engine';
import { SurgicalInstrumentMesh, useProceduralTissueTextures } from '../SurgicalAssets3D';

interface Props {
  state: IncisionTrainerState;
  dominantHand: HandInteractionSnapshot;
  mode: TrainingMode;
}

/**
 * Module 3: Incision Precision Trainer 3D Scene
 * Inspired by clinical wet-tissue training pads with illuminated green/amber target rings,
 * real-time crimson incision trace, vascular danger zones, and armed No. 15 scalpel.
 */
export function IncisionScene3D({ state, dominantHand, mode }: Props) {
  const { map, bumpMap } = useProceduralTissueTextures();

  const guideCurvePoints = useMemo(() => {
    const pts = state.checkpoints.map(
      (c) => new THREE.Vector3(c.position.x, c.position.y + 0.003, c.position.z)
    );
    return new THREE.CatmullRomCurve3(pts).getPoints(64);
  }, [state.checkpoints]);

  const tracePoints = useMemo(
    () => state.trace.map((p) => [p.position.x, p.position.y + 0.002, p.position.z] as [number, number, number]),
    [state.trace]
  );

  const nextIdx = state.checkpoints.findIndex((c) => !c.reached);

  return (
    <group>
      {/* Clinical White Polymer Tissue Tray Surround (Inspired by Image 2) */}
      <mesh position={[0, -0.015, 0]} receiveShadow>
        <boxGeometry args={[0.74, 0.04, 0.48]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.25} roughness={0.35} />
      </mesh>

      {/* Realistic Wet Vascularized Dermal Tissue Pad */}
      <mesh position={[0, 0.004, 0]} receiveShadow>
        <boxGeometry args={[0.66, 0.036, 0.4]} />
        <meshPhysicalMaterial
          map={map}
          bumpMap={bumpMap}
          bumpScale={0.008}
          roughness={0.22}
          metalness={0.02}
          clearcoat={0.78}
          clearcoatRoughness={0.16}
        />
      </mesh>

      {/* Illuminated Surgical Guide Path (Hidden in Examination Mode except Entry/Exit) */}
      {mode !== 'examination' && (
        <Line
          points={guideCurvePoints}
          color="#10B981"
          lineWidth={2.2}
          dashed
          dashSize={0.014}
          gapSize={0.008}
        />
      )}

      {/* Glowing Green & Amber Circular Target Checkpoints */}
      {state.checkpoints.map((cp, idx) => {
        const isNext = idx === nextIdx;
        const visible = mode !== 'examination' || idx === 0 || idx === state.checkpoints.length - 1 || cp.reached;
        if (!visible) return null;
        return (
          <group key={cp.id} position={[cp.position.x, cp.position.y + 0.003, cp.position.z]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[isNext ? 0.015 : 0.011, isNext ? 0.022 : 0.016, 28]} />
              <meshBasicMaterial
                color={cp.reached ? '#10B981' : isNext ? '#F59E0B' : '#34D399'}
                transparent
                opacity={cp.reached ? 0.95 : isNext ? 1.0 : 0.72}
              />
            </mesh>
            {isNext && (
              <Html position={[0, 0.026, 0]} center distanceFactor={1.2} style={{ pointerEvents: 'none' }}>
                <div className="whitespace-nowrap rounded bg-amber-400 px-1.5 py-0.5 font-mono-tech text-[9px] font-bold text-slate-950">
                  TARGET {cp.index}
                </div>
              </Html>
            )}
          </group>
        );
      })}

      {/* Real-Time Incision Cut Line Painted Along Tissue */}
      {tracePoints.length >= 2 && (
        <Line points={tracePoints} color="#3b0712" lineWidth={4.5} />
      )}

      {/* Superficial Vascular Danger Zones (No-Cut Corridors) */}
      {state.dangerZones.map((dz) => (
        <group key={dz.id} position={[dz.position.x, dz.position.y + 0.002, dz.position.z]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[dz.radius, 28]} />
            <meshBasicMaterial
              color="#EF4444"
              transparent
              opacity={dz.breached ? 0.52 : 0.2}
            />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[dz.radius * 0.88, dz.radius, 28]} />
            <meshBasicMaterial color="#EF4444" transparent opacity={0.85} />
          </mesh>
          {mode !== 'examination' && (
            <Html position={[0, 0.018, 0]} center distanceFactor={1.4} style={{ pointerEvents: 'none' }}>
              <div className="whitespace-nowrap rounded border border-rose-500/40 bg-slate-950/80 px-1.5 py-0.5 font-mono-tech text-[8px] text-rose-300">
                VESSEL ZONE
              </div>
            </Html>
          )}
        </group>
      ))}

      {/* Dominant Hand Virtual No. 15 Surgical Scalpel */}
      <group
        position={[
          dominantHand.worldPosition.x,
          Math.max(0.024, dominantHand.worldPosition.y),
          dominantHand.worldPosition.z,
        ]}
        rotation={[0.25, -dominantHand.wristRollRad * 0.45, -0.35]}
      >
        <group position={[0, 0.055, 0]}>
          <SurgicalInstrumentMesh
            type="scalpel"
            actionActive={state.bladeEngaged}
            accentColor={dominantHand.isFrozen ? '#EF4444' : '#00E5FF'}
            scale={1.0}
          />
        </group>
        {/* Tip Laser Precision Projection onto Tissue Surface */}
        <mesh position={[0, -(Math.max(0.024, dominantHand.worldPosition.y) - 0.025), 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.005, 0.01, 20]} />
          <meshBasicMaterial
            color={state.bladeEngaged ? '#10B981' : '#00E5FF'}
            transparent
            opacity={0.9}
          />
        </mesh>
      </group>
    </group>
  );
}
