import { Html } from '@react-three/drei';
import type { HandInteractionSnapshot } from '@astra/vision-engine';
import type { ForeignBodyState, TrainingMode } from '@astra/simulation-engine';
import { SurgicalInstrumentMesh, useProceduralTissueTextures } from '../SurgicalAssets3D';

interface Props {
  state: ForeignBodyState;
  leftHand: HandInteractionSnapshot;
  rightHand: HandInteractionSnapshot;
  mode: TrainingMode;
}

/**
 * Module 6: Foreign Body Extraction 3D Scene
 * Renders a recessed trauma cavity corridor surrounded by vascularized tissue,
 * three deeply lodged foreign fragments, an emerald specimen basin, and retrieval forceps.
 */
export function ForeignBodyScene3D({ state, leftHand, rightHand, mode }: Props) {
  const { map, bumpMap } = useProceduralTissueTextures();

  return (
    <group>
      {/* Sterile Trauma Field Baseplate */}
      <mesh position={[0, -0.055, 0]} receiveShadow>
        <boxGeometry args={[0.88, 0.04, 0.54]} />
        <meshStandardMaterial color="#0f172a" metalness={0.45} roughness={0.45} />
      </mesh>

      {/* Recessed Trauma Tissue Block (Left-Center) */}
      <mesh position={[state.corridorCenter.x, -0.015, state.corridorCenter.z]} receiveShadow>
        <cylinderGeometry args={[0.165, 0.175, 0.065, 36, 1, true]} />
        <meshPhysicalMaterial
          map={map}
          bumpMap={bumpMap}
          bumpScale={0.006}
          roughness={0.28}
          clearcoat={0.7}
        />
      </mesh>

      {/* Illuminated Trauma Cavity Inner Corridor Wall */}
      <mesh position={[state.corridorCenter.x, -0.01, state.corridorCenter.z]}>
        <cylinderGeometry args={[state.corridorRadius, state.corridorRadius * 0.92, 0.068, 32, 1, true]} />
        <meshStandardMaterial color="#7f1d1d" roughness={0.35} side={2} />
      </mesh>

      {/* Cavity Rim Ring (Safe Vertical Entry Guide) */}
      <mesh
        position={[state.corridorCenter.x, 0.025, state.corridorCenter.z]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <ringGeometry args={[state.corridorRadius * 0.92, state.corridorRadius * 1.12, 36]} />
        <meshBasicMaterial color={state.wallContacts > 0 ? '#F59E0B' : '#00E5FF'} transparent opacity={0.85} />
      </mesh>

      {/* Emerald Specimen Extraction Basin (Right Side) */}
      <group position={[state.extractionTrayPos.x, 0.0, state.extractionTrayPos.z]}>
        <mesh position={[0, -0.01, 0]}>
          <cylinderGeometry args={[state.extractionTrayRadius, state.extractionTrayRadius * 0.85, 0.032, 32]} />
          <meshStandardMaterial color="#064e3b" metalness={0.55} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[state.extractionTrayRadius * 0.85, state.extractionTrayRadius * 1.04, 32]} />
          <meshBasicMaterial color="#10B981" transparent opacity={0.9} />
        </mesh>
        {mode !== 'examination' && (
          <Html position={[0, 0.05, 0]} center distanceFactor={1.3} style={{ pointerEvents: 'none' }}>
            <div className="whitespace-nowrap rounded border border-emerald-400/50 bg-slate-950/90 px-2 py-0.5 font-mono-tech text-[10px] text-emerald-300">
              SPECIMEN BASIN ({state.extractedCount}/{state.totalCount})
            </div>
          </Html>
        )}
      </group>

      {/* 3 Deeply Lodged Foreign Fragments */}
      {state.fragments.map((frag) => {
        const hovered = leftHand.hoveredObjectId === frag.id || rightHand.hoveredObjectId === frag.id;
        return (
          <group key={frag.id} position={[frag.position.x, frag.position.y, frag.position.z]}>
            {frag.material === 'metal' ? (
              <mesh rotation={[0.4, 0.7, 0.2]} castShadow>
                <octahedronGeometry args={[0.018, 0]} />
                <meshStandardMaterial
                  color={frag.color}
                  emissive={hovered || frag.heldBy ? '#00E5FF' : '#000000'}
                  emissiveIntensity={0.65}
                  metalness={0.95}
                  roughness={0.18}
                />
              </mesh>
            ) : frag.material === 'glass' ? (
              <mesh rotation={[0.2, 1.1, 0.5]} castShadow>
                <tetrahedronGeometry args={[0.02, 0]} />
                <meshPhysicalMaterial
                  color={frag.color}
                  emissive={hovered || frag.heldBy ? '#00E5FF' : '#0284c7'}
                  emissiveIntensity={0.5}
                  roughness={0.08}
                  transmission={0.65}
                  thickness={0.4}
                />
              </mesh>
            ) : (
              <mesh rotation={[0.5, 0.2, 0.8]} castShadow>
                <dodecahedronGeometry args={[0.017, 0]} />
                <meshStandardMaterial
                  color={frag.color}
                  emissive={hovered || frag.heldBy ? '#10B981' : '#000000'}
                  emissiveIntensity={0.5}
                  roughness={0.45}
                />
              </mesh>
            )}
          </group>
        );
      })}

      {/* Alligator Retrieval Forceps */}
      {[leftHand, rightHand].map((hand) => (
        <group
          key={hand.side}
          position={[hand.worldPosition.x, hand.worldPosition.y + 0.05, hand.worldPosition.z]}
          rotation={[0.15, -hand.wristRollRad * 0.4, hand.side === 'left' ? 0.2 : -0.2]}
        >
          <SurgicalInstrumentMesh
            type="forceps"
            jawOpen={hand.jawOpen}
            actionActive={Boolean(hand.heldObjectId) || hand.instrumentActionActive}
            accentColor={hand.isFrozen ? '#EF4444' : hand.side === 'left' ? '#00E5FF' : '#14B8A6'}
            scale={0.95}
          />
        </group>
      ))}
    </group>
  );
}
