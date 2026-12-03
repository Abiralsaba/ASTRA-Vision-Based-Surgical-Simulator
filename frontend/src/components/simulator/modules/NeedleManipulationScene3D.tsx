import { useMemo } from 'react';
import { Html, Line } from '@react-three/drei';
import * as THREE from 'three';
import type { HandInteractionSnapshot } from '@astra/vision-engine';
import type { NeedleManipulationState, TrainingMode } from '@astra/simulation-engine';
import { SurgicalInstrumentMesh, useProceduralTissueTextures } from '../SurgicalAssets3D';

interface Props {
  state: NeedleManipulationState;
  dominantHand: HandInteractionSnapshot;
  mode: TrainingMode;
}

/**
 * Module 7: Curved Needle Manipulation & Interrupted Suture 3D Scene.
 * Directly captures the clinical wet-tissue + glowing green/amber rings + blue suture arc aesthetic.
 */
export function NeedleManipulationScene3D({ state, dominantHand, mode }: Props) {
  const { map, bumpMap } = useProceduralTissueTextures();

  const completedLoops = useMemo(() => {
    return state.bites
      .filter((b) => b.completed)
      .map((b) => {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(b.entryPos.x, b.entryPos.y + 0.002, b.entryPos.z),
          new THREE.Vector3(b.entryPos.x, b.entryPos.y + 0.024, 0),
          new THREE.Vector3(b.exitPos.x, b.exitPos.y + 0.002, b.exitPos.z),
        ]);
        return { id: b.id, pts: curve.getPoints(24) };
      });
  }, [state.bites]);

  // Live trailing blue suture filament from active bite to needle tail
  const activeSutureTrail = useMemo(() => {
    const active = state.bites[state.activeBiteIndex];
    if (!active) return null;
    const anchor = active.entryPierced ? active.entryPos : { x: active.entryPos.x - 0.04, y: active.entryPos.y, z: active.entryPos.z + 0.04 };
    const tip = state.needleTipPos;
    const midY = Math.max(tip.y + 0.09, 0.12);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(anchor.x, anchor.y + 0.003, anchor.z),
      new THREE.Vector3((anchor.x + tip.x) * 0.5, midY, (anchor.z + tip.z) * 0.5),
      new THREE.Vector3(tip.x, Math.max(0.03, tip.y), tip.z),
    ]);
    return curve.getPoints(28);
  }, [state.bites, state.activeBiteIndex, state.needleTipPos]);

  return (
    <group>
      {/* Clinical White Polymer Tissue Tray Surround */}
      <mesh position={[0, -0.015, 0]} receiveShadow>
        <boxGeometry args={[0.74, 0.04, 0.48]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.25} roughness={0.35} />
      </mesh>

      {/* Wet Vascularized Tissue Pad */}
      <mesh position={[0, 0.004, 0]} receiveShadow>
        <boxGeometry args={[0.66, 0.036, 0.4]} />
        <meshPhysicalMaterial
          map={map}
          bumpMap={bumpMap}
          bumpScale={0.008}
          roughness={0.2}
          clearcoat={0.82}
          clearcoatRoughness={0.14}
        />
      </mesh>

      {/* Central Dermal Incision Seam */}
      <mesh position={[0, 0.0235, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.46, 0.011]} />
        <meshBasicMaterial color="#2a070d" />
      </mesh>

      {/* 5 Paired Glowing Green & Amber Suture Entry/Exit Rings */}
      {state.bites.map((bite, idx) => {
        const isCurrent = idx === state.activeBiteIndex;
        return (
          <group key={bite.id}>
            {/* Entry Ring */}
            <mesh position={[bite.entryPos.x, bite.entryPos.y + 0.003, bite.entryPos.z]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.013, 0.019, 28]} />
              <meshBasicMaterial
                color={bite.completed || bite.entryPierced ? '#10B981' : isCurrent ? '#F59E0B' : '#34D399'}
                transparent
                opacity={isCurrent || bite.completed ? 1 : 0.65}
              />
            </mesh>
            {/* Exit Ring */}
            <mesh position={[bite.exitPos.x, bite.exitPos.y + 0.003, bite.exitPos.z]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.013, 0.019, 28]} />
              <meshBasicMaterial
                color={bite.completed ? '#10B981' : isCurrent && bite.entryPierced ? '#F59E0B' : '#34D399'}
                transparent
                opacity={isCurrent || bite.completed ? 1 : 0.65}
              />
            </mesh>

            {mode !== 'examination' && isCurrent && (
              <Html
                position={[
                  bite.entryPierced ? bite.exitPos.x : bite.entryPos.x,
                  0.048,
                  bite.entryPierced ? bite.exitPos.z : bite.entryPos.z,
                ]}
                center
                distanceFactor={1.2}
                style={{ pointerEvents: 'none' }}
              >
                <div className="whitespace-nowrap rounded bg-amber-400 px-1.5 py-0.5 font-mono-tech text-[9px] font-bold text-slate-950">
                  {bite.entryPierced ? `EXIT ${bite.index}` : `ENTRY ${bite.index}`}
                </div>
              </Html>
            )}
          </group>
        );
      })}

      {/* Completed Blue Polypropylene Suture Loops */}
      {completedLoops.map((loop) => (
        <Line key={loop.id} points={loop.pts} color="#38BDF8" lineWidth={3.2} />
      ))}

      {/* Active Trailing Blue Suture Thread */}
      {activeSutureTrail && (
        <Line points={activeSutureTrail} color="#60A5FA" lineWidth={2.4} />
      )}

      {/* Dominant Hand Articulated Needle Driver with Curved Needle */}
      <group
        position={[
          dominantHand.worldPosition.x,
          Math.max(0.03, dominantHand.worldPosition.y) + 0.04,
          dominantHand.worldPosition.z,
        ]}
        rotation={[0.3, -dominantHand.wristRollRad * 0.85, -0.45]}
      >
        <SurgicalInstrumentMesh
          type="needle_holder"
          jawOpen={dominantHand.jawOpen}
          actionActive={state.needleArmed}
          accentColor={dominantHand.isFrozen ? '#EF4444' : '#A78BFA'}
          scale={1.05}
        />
      </group>
    </group>
  );
}
