import { Html } from '@react-three/drei';
import { Physics, RigidBody } from '@react-three/rapier';
import type { HandInteractionSnapshot } from '@astra/vision-engine';
import type { PickPlaceState, TrainingMode } from '@astra/simulation-engine';
import { SurgicalInstrumentMesh } from '../SurgicalAssets3D';

interface Props {
  state: PickPlaceState;
  leftHand: HandInteractionSnapshot;
  rightHand: HandInteractionSnapshot;
  mode: TrainingMode;
}

/**
 * Module 1: Instrument Pick & Place 3D Scene
 * Combines Rapier rigid-body sterile tray colliders with strict hand-owned instrument pickup.
 */
export function PickPlaceScene3D({ state, leftHand, rightHand, mode }: Props) {
  const showHints = mode !== 'examination';

  return (
    <Physics gravity={[0, -9.81, 0]}>
      {/* Rigid-Body Surgical Operating Table */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh position={[0, -0.035, 0]} receiveShadow>
          <boxGeometry args={[0.92, 0.05, 0.56]} />
          <meshStandardMaterial color="#0f172a" metalness={0.45} roughness={0.42} />
        </mesh>
      </RigidBody>

      {/* Brushed Stainless Instrument Rack (Left Side) */}
      <mesh position={[-0.24, -0.004, 0]} receiveShadow>
        <boxGeometry args={[0.24, 0.012, 0.44]} />
        <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.28} />
      </mesh>

      {/* Sterile Target Tray Surface (Right Side) */}
      <mesh position={[0.22, -0.004, 0]} receiveShadow>
        <boxGeometry args={[0.24, 0.012, 0.44]} />
        <meshStandardMaterial color="#0b1f2d" metalness={0.5} roughness={0.35} />
      </mesh>

      {/* Workspace Boundary Perimeter Glow */}
      <mesh position={[0, -0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.42, 0.428, 4]} />
        <meshBasicMaterial color="#00E5FF" transparent opacity={0.18} />
      </mesh>

      {/* Designated Sterile Target Bays */}
      {state.zones.map((zone) => {
        const activeTarget =
          state.items.some((it) => it.heldBy !== null && it.targetZoneId === zone.id);
        return (
          <group key={zone.id} position={[zone.position.x, 0.004, zone.position.z]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[zone.radius * 0.72, zone.radius, 36]} />
              <meshBasicMaterial
                color={zone.occupied ? '#10B981' : activeTarget ? '#F59E0B' : zone.color}
                transparent
                opacity={zone.occupied ? 0.92 : activeTarget ? 0.95 : 0.55}
              />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]}>
              <circleGeometry args={[zone.radius * 0.7, 32]} />
              <meshBasicMaterial
                color={zone.occupied ? '#10B981' : zone.color}
                transparent
                opacity={zone.occupied ? 0.22 : 0.08}
              />
            </mesh>
            {showHints && (
              <Html position={[0, 0.032, 0]} center distanceFactor={1.4} style={{ pointerEvents: 'none' }}>
                <div className="whitespace-nowrap rounded-md border border-slate-700/80 bg-slate-950/85 px-2 py-0.5 font-mono-tech text-[10px] text-slate-200">
                  {zone.occupied ? '✓ ' : ''}
                  {zone.label}
                </div>
              </Html>
            )}
          </group>
        );
      })}

      {/* 4 Interactive Virtual Surgical Instruments */}
      {state.items.map((item) => {
        const isHovered =
          leftHand.hoveredObjectId === item.id || rightHand.hoveredObjectId === item.id;
        const isHeld = item.heldBy !== null;

        return (
          <group
            key={item.id}
            position={[item.position.x, item.position.y, item.position.z]}
            rotation={[Math.PI / 2, item.rotationY, 0]}
          >
            {/* Hover / Held Selection Halo */}
            {(isHovered || isHeld) && (
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0.01]}>
                <ringGeometry args={[0.048, 0.058, 32]} />
                <meshBasicMaterial
                  color={isHeld ? '#10B981' : '#00E5FF'}
                  transparent
                  opacity={0.9}
                />
              </mesh>
            )}

            <SurgicalInstrumentMesh
              type={item.instrumentType}
              jawOpen={isHeld ? 0.15 : 0.7}
              actionActive={isHeld || item.placed}
              accentColor={item.color}
              scale={0.75}
            />

            {showHints && !item.placed && (
              <Html position={[0, -0.04, -0.04]} center distanceFactor={1.4} style={{ pointerEvents: 'none' }}>
                <div
                  className={`whitespace-nowrap rounded px-1.5 py-0.5 font-mono-tech text-[9px] ${
                    isHeld
                      ? 'bg-emerald-500/90 text-slate-950 font-bold'
                      : isHovered
                        ? 'bg-cyan-500/90 text-slate-950 font-semibold'
                        : 'bg-slate-950/75 text-slate-300'
                  }`}
                >
                  {item.name}
                </div>
              </Html>
            )}
          </group>
        );
      })}

      {/* Left & Right 3D Hand Virtual Surgical Cursors */}
      {[leftHand, rightHand].map((hand) => (
        <group
          key={hand.side}
          position={[hand.worldPosition.x, hand.worldPosition.y, hand.worldPosition.z]}
          rotation={[0, 0, -hand.wristRollRad * 0.5]}
        >
          <mesh>
            <sphereGeometry args={[0.014, 18, 18]} />
            <meshStandardMaterial
              color={
                hand.isFrozen
                  ? '#EF4444'
                  : hand.heldObjectId
                    ? '#10B981'
                    : hand.hoveredObjectId
                      ? '#F59E0B'
                      : hand.side === 'left'
                        ? '#00E5FF'
                        : '#14B8A6'
              }
              emissive={hand.heldObjectId ? '#10B981' : '#00E5FF'}
              emissiveIntensity={0.85}
            />
          </mesh>
          {/* Jaw Aperture Indicator Ring */}
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.018 + hand.jawOpen * 0.016, 0.022 + hand.jawOpen * 0.016, 28]} />
            <meshBasicMaterial
              color={hand.isFrozen ? '#EF4444' : hand.heldObjectId ? '#10B981' : '#00E5FF'}
              transparent
              opacity={0.75}
            />
          </mesh>
        </group>
      ))}
    </Physics>
  );
}
