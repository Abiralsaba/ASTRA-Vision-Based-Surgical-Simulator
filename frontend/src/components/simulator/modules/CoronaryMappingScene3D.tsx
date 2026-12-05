import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, Line } from '@react-three/drei';
import * as THREE from 'three';
import type { HandInteractionSnapshot } from '@astra/vision-engine';
import type { CoronaryMappingState, TrainingMode } from '@astra/simulation-engine';
import { AnatomicalHeart3D } from '../../three/AnatomicalHeart3D';

interface Props {
  state: CoronaryMappingState;
  leftHand: HandInteractionSnapshot;
  rightHand: HandInteractionSnapshot;
  mode: TrainingMode;
  onSelectLandmark: (id: string) => void;
  onHoverLandmark: (id: string | null) => void;
}

/**
 * Flagship Real Heart Operation #2:
 * Interactive Beating-Heart Coronary & Great Vessel Mapping Drill powered by the real HuBMAP 3D heart.
 * Left hand orbits/zooms the full heart hands-free; right hand projects a monocular-friendly laser probe
 * onto the front-facing hemisphere to tag coronary & great-vessel landmarks reliably at neutral distance.
 */
export function CoronaryMappingScene3D({
  state,
  leftHand,
  rightHand,
  mode,
  onSelectLandmark,
  onHoverLandmark,
}: Props) {
  const heartAnchorRef = useRef<THREE.Group>(null);
  const lastPinchRef = useRef(false);
  const hoveredWorldRef = useRef<[number, number, number] | null>(null);

  const probeX = Math.max(-0.34, Math.min(0.34, rightHand.worldPosition.x * 0.72));
  const probeY = Math.max(-0.32, Math.min(0.34, rightHand.worldPosition.y * 0.88));
  const probeZ = Math.max(0.08, Math.min(0.32, 0.21 + rightHand.relativeDepth * 0.08));

  useFrame((_, delta) => {
    if (!heartAnchorRef.current) return;

    if (!leftHand.isFrozen && leftHand.confidence > 0.5) {
      const targetRotY = leftHand.worldPosition.x * 5.0;
      const targetRotX = -leftHand.worldPosition.y * 2.6;
      const targetScale = 1.0 + leftHand.relativeDepth * 0.35;
      heartAnchorRef.current.rotation.y +=
        (targetRotY - heartAnchorRef.current.rotation.y) * Math.min(1, delta * 6);
      heartAnchorRef.current.rotation.x +=
        (targetRotX - heartAnchorRef.current.rotation.x) * Math.min(1, delta * 6);
      const s =
        heartAnchorRef.current.scale.x +
        (targetScale - heartAnchorRef.current.scale.x) * Math.min(1, delta * 5);
      heartAnchorRef.current.scale.setScalar(Math.max(0.7, Math.min(1.45, s)));
    } else {
      heartAnchorRef.current.rotation.y += delta * 0.18;
    }

    if (!rightHand.isFrozen && rightHand.confidence > 0.45) {
      let closestId: string | null = null;
      let closestScore = 0.085;
      let closestPt: [number, number, number] | null = null;
      const wp = new THREE.Vector3();

      for (const lm of state.landmarks) {
        wp.set(lm.position.x, lm.position.y, lm.position.z);
        heartAnchorRef.current.localToWorld(wp);

        // Screen-aligned XY targeting with anterior hemisphere preference for intuitive monocular aiming
        const xyDist = Math.hypot(wp.x - probeX, wp.y - probeY);
        const frontFacing = wp.z >= -0.08;
        const score = frontFacing ? xyDist : xyDist + 0.09;
        if (score < closestScore) {
          closestScore = score;
          closestId = lm.id;
          closestPt = [wp.x, wp.y, wp.z];
        }
      }

      hoveredWorldRef.current = closestPt;
      if (closestId !== state.hoveredId) {
        onHoverLandmark(closestId);
      }

      const pinchingNow = rightHand.instrumentActionActive;
      if (pinchingNow && !lastPinchRef.current && closestId) {
        onSelectLandmark(closestId);
      }
      lastPinchRef.current = pinchingNow;
    } else {
      hoveredWorldRef.current = null;
    }
  });

  return (
    <group>
      {/* Surgical Cardiac Pedestal Halo */}
      <mesh position={[0, -0.34, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.25, 0.275, 56]} />
        <meshBasicMaterial color="#F43F5E" transparent opacity={0.35} />
      </mesh>

      <group ref={heartAnchorRef} position={[0, -0.01, 0]}>
        <AnatomicalHeart3D
          visualStyle="clinical"
          xrayMode={state.xrayMode}
          bpm={state.bpm}
          showStenosis
          scale={1.0}
        />

        {/* Interactive Coronary & Great Vessel Landmark Pins aligned to HuBMAP surface */}
        {state.landmarks.map((lm) => {
          const identified = state.identifiedIds.includes(lm.id);
          const hovered = state.hoveredId === lm.id;
          const isTarget = state.activeTargetId === lm.id;
          const showLabel =
            identified ||
            (mode === 'guided' && (hovered || isTarget));

          return (
            <group key={lm.id} position={[lm.position.x, lm.position.y, lm.position.z]}>
              <mesh
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectLandmark(lm.id);
                }}
                onPointerOver={() => onHoverLandmark(lm.id)}
                onPointerOut={() => onHoverLandmark(null)}
              >
                <sphereGeometry args={[hovered || isTarget ? 0.02 : 0.013, 18, 18]} />
                <meshStandardMaterial
                  color={identified ? '#10B981' : hovered ? '#F59E0B' : lm.color}
                  emissive={identified ? '#10B981' : hovered ? '#F59E0B' : lm.color}
                  emissiveIntensity={hovered || isTarget ? 2.1 : 0.95}
                />
              </mesh>
              {showLabel && (
                <Html position={[0, 0.036, 0]} center distanceFactor={1.2} style={{ pointerEvents: 'none' }}>
                  <div
                    className={`whitespace-nowrap rounded-md border px-2 py-0.5 font-mono-tech text-[9px] ${
                      identified
                        ? 'border-emerald-400/60 bg-emerald-950/90 text-emerald-200'
                        : isTarget
                          ? 'border-amber-400 bg-amber-950/90 text-amber-200'
                          : 'border-cyan-400 bg-slate-950/90 text-cyan-200'
                    }`}
                  >
                    {identified ? '✓ ' : ''}
                    {lm.name}
                  </div>
                </Html>
              )}
            </group>
          );
        })}
      </group>

      {/* Right Hand Virtual Cardiac Laser Probe + Targeting Lock Beam */}
      <mesh position={[probeX, probeY, probeZ]}>
        <sphereGeometry args={[0.012, 16, 16]} />
        <meshStandardMaterial
          color={rightHand.instrumentActionActive ? '#10B981' : '#00E5FF'}
          emissive={rightHand.instrumentActionActive ? '#10B981' : '#00E5FF'}
          emissiveIntensity={1.7}
        />
      </mesh>
      {hoveredWorldRef.current && (
        <Line
          points={[
            [probeX, probeY, probeZ],
            hoveredWorldRef.current,
          ]}
          color={rightHand.instrumentActionActive ? '#10B981' : '#F59E0B'}
          lineWidth={2}
        />
      )}
    </group>
  );
}
