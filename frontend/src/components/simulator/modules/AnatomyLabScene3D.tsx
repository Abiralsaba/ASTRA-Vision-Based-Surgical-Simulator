import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type { HandInteractionSnapshot } from '@astra/vision-engine';
import type { AnatomyLabState, OrganAssemblyId, TrainingMode } from '@astra/simulation-engine';
import { AnatomicalHeart3D } from '../../three/AnatomicalHeart3D';

interface Props {
  state: AnatomyLabState;
  leftHand: HandInteractionSnapshot;
  rightHand: HandInteractionSnapshot;
  mode: TrainingMode;
  onSelectStructure: (id: string) => void;
  onHoverStructure: (id: string | null) => void;
}

// Render labels in the scene so they follow the mesh without independent DOM roots.
function LandmarkLabel({ text, accent, height, offset = .029 }: {
  text: string;
  accent: string;
  height: number;
  offset?: number;
}) {
  const label = useMemo(() => {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) return null;

    const font = '24px ui-monospace, monospace';
    context.font = font;
    canvas.width = Math.ceil(context.measureText(text).width) + 26;
    canvas.height = 42;
    context.font = font;
    context.fillStyle = '#0b1624';
    context.strokeStyle = accent;
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(1, 1, canvas.width - 2, canvas.height - 2, 7);
    context.fill();
    context.stroke();
    context.fillStyle = accent;
    context.textBaseline = 'middle';
    context.fillText(text, 13, canvas.height / 2 + 1);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return { texture, aspect: canvas.width / canvas.height };
  }, [text, accent]);

  useEffect(() => () => label?.texture.dispose(), [label]);
  if (!label) return null;

  return (
    <sprite position={[0, offset, 0]} scale={[height * label.aspect, height, 1]} renderOrder={4}>
      <spriteMaterial map={label.texture} transparent depthTest={false} depthWrite={false} toneMapped={false} />
    </sprite>
  );
}

class LiverModelBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed
      ? <LandmarkLabel text="Could not load liver model" accent="#f8d8d8" height={.028} />
      : this.props.children;
  }
}

function LiverReference() {
  const { scene } = useGLTF('/models/liver-reference.glb', false, true);

  return scene.children.map((node) => {
    if (!(node instanceof THREE.Mesh)) return null;
    const color = node.name === 'falciform_ligament' ? '#c99c79'
      : node.name === 'porta_hepatis' ? '#783641'
      : '#9c4940';

    return (
      <mesh key={node.name} geometry={node.geometry} castShadow receiveShadow>
        <meshPhysicalMaterial color={color} roughness={0.38} clearcoat={0.32} />
      </mesh>
    );
  });
}

function OrganGeometry({ organ }: { organ: OrganAssemblyId }) {
  if (organ === 'heart') {
    return (
      <group position={[0, 0, 0]}>
        <AnatomicalHeart3D visualStyle="clinical" bpm={72} showStenosis scale={0.96} />
      </group>
    );
  }

  if (organ === 'brain') {
    return (
      <group>
        <mesh position={[-0.09, 0.02, 0.01]} scale={[0.88, 0.85, 1.28]}>
          <dodecahedronGeometry args={[0.17, 3]} />
          <meshPhysicalMaterial color="#c084fc" emissive="#4c1d95" emissiveIntensity={0.25} roughness={0.32} clearcoat={0.6} />
        </mesh>
        <mesh position={[0.09, 0.02, 0.01]} scale={[0.88, 0.85, 1.28]}>
          <dodecahedronGeometry args={[0.17, 3]} />
          <meshPhysicalMaterial color="#a78bfa" emissive="#4c1d95" emissiveIntensity={0.25} roughness={0.32} clearcoat={0.6} />
        </mesh>
        <mesh position={[0, -0.13, -0.13]} scale={[1.15, 0.72, 0.85]}>
          <sphereGeometry args={[0.095, 24, 20]} />
          <meshStandardMaterial color="#38bdf8" roughness={0.35} />
        </mesh>
      </group>
    );
  }

  if (organ === 'liver') {
    return (
      <LiverModelBoundary>
        <Suspense fallback={null}>
          <LiverReference />
        </Suspense>
      </LiverModelBoundary>
    );
  }

  // Kidney
  return (
    <group>
      <mesh position={[-0.05, 0.05, 0]} scale={[0.88, 1.15, 0.75]}>
        <sphereGeometry args={[0.14, 32, 24]} />
        <meshPhysicalMaterial color="#9d3b42" roughness={0.24} clearcoat={0.8} />
      </mesh>
      <mesh position={[-0.05, -0.06, 0]} scale={[0.86, 1.1, 0.75]}>
        <sphereGeometry args={[0.135, 32, 24]} />
        <meshPhysicalMaterial color="#9d3b42" roughness={0.24} clearcoat={0.8} />
      </mesh>
      <mesh position={[0.1, 0.04, 0.01]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.022, 0.024, 0.14, 16]} />
        <meshStandardMaterial color="#ef4444" roughness={0.25} />
      </mesh>
      <mesh position={[0.1, -0.02, 0.06]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.024, 0.026, 0.14, 16]} />
        <meshStandardMaterial color="#38bdf8" roughness={0.25} />
      </mesh>
      <mesh position={[0.08, -0.14, -0.01]} rotation={[0, 0, 0.18]}>
        <cylinderGeometry args={[0.016, 0.014, 0.18, 14]} />
        <meshStandardMaterial color="#f59e0b" roughness={0.3} />
      </mesh>
    </group>
  );
}

/**
 * Module 4: Multi-Organ Anatomy Interaction Lab 3D Scene
 * Left hand rotates/zooms organ hands-free; Right hand probes & pinches landmarks.
 */
export function AnatomyLabScene3D({
  state,
  leftHand,
  rightHand,
  mode,
  onSelectStructure,
  onHoverStructure,
}: Props) {
  const groupRef = useRef<THREE.Group>(null);
  const lastRightPinchRef = useRef(false);
  const hoveredWorldRef = useRef<[number, number, number] | null>(null);

  const probeX = Math.max(-0.34, Math.min(0.34, rightHand.worldPosition.x * 0.72));
  const probeY = Math.max(-0.32, Math.min(0.34, rightHand.worldPosition.y * 0.88));
  const probeZ = Math.max(0.08, Math.min(0.32, 0.21 + rightHand.relativeDepth * 0.08));

  useFrame((r3fState, delta) => {
    if (!groupRef.current) return;

    // Left hand controls smooth 360° orbit & zoom when tracked
    if (!leftHand.isFrozen && leftHand.confidence > 0.5) {
      const targetRotY = leftHand.worldPosition.x * 5.2;
      const targetRotX = -leftHand.worldPosition.y * 2.8;
      const targetScale = 1.0 + leftHand.relativeDepth * 0.35;
      groupRef.current.rotation.y += (targetRotY - groupRef.current.rotation.y) * Math.min(1, delta * 6);
      groupRef.current.rotation.x += (targetRotX - groupRef.current.rotation.x) * Math.min(1, delta * 6);
      const s = groupRef.current.scale.x + (targetScale - groupRef.current.scale.x) * Math.min(1, delta * 5);
      groupRef.current.scale.setScalar(Math.max(0.7, Math.min(1.5, s)));
    } else {
      groupRef.current.rotation.y += delta * 0.22;
    }

    // Subtle systolic pulse for heart
    if (state.organ === 'heart') {
      const t = r3fState.clock.getElapsedTime();
      const beat = 1 + Math.exp(-Math.pow(((t * 1.15) % 1) - 0.16, 2) / 0.004) * 0.03;
      groupRef.current.position.y = 0.04 + (beat - 1) * 0.08;
    }

    // Check right-hand laser probe proximity using screen-plane XY + anterior hemisphere preference
    if (!rightHand.isFrozen && rightHand.confidence > 0.45) {
      let closestId: string | null = null;
      let closestScore = 0.085;
      let closestPt: [number, number, number] | null = null;
      const worldPt = new THREE.Vector3();

      for (const s of state.structures) {
        worldPt.set(s.position.x, s.position.y, s.position.z);
        groupRef.current.localToWorld(worldPt);
        const xyDist = Math.hypot(worldPt.x - probeX, worldPt.y - probeY);
        const frontFacing = worldPt.z >= -0.08;
        const score = frontFacing ? xyDist : xyDist + 0.09;
        if (score < closestScore) {
          closestScore = score;
          closestId = s.id;
          closestPt = [worldPt.x, worldPt.y, worldPt.z];
        }
      }

      hoveredWorldRef.current = closestPt;
      if (closestId !== state.hoveredId) {
        onHoverStructure(closestId);
      }

      const pinchingNow = rightHand.instrumentActionActive;
      if (pinchingNow && !lastRightPinchRef.current && closestId) {
        onSelectStructure(closestId);
      }
      lastRightPinchRef.current = pinchingNow;
    } else {
      hoveredWorldRef.current = null;
    }
  });

  return (
    <group>
      {/* Holographic Pedestal */}
      <mesh position={[0, -0.26, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.24, 0.26, 48]} />
        <meshBasicMaterial color="#00E5FF" transparent opacity={0.35} />
      </mesh>

      <group ref={groupRef} position={[0, 0.04, 0]}>
        <OrganGeometry organ={state.organ} />

        {/* Anatomical Landmark Pins */}
        {state.structures.map((s) => {
          const identified = state.identifiedIds.includes(s.id);
          const selected = state.selectedId === s.id;
          const hovered = state.hoveredId === s.id;
          const isQuizTarget = state.quizActive && state.quizTargetId === s.id;
          const showLabel =
            !state.quizActive ||
            identified ||
            (mode === 'guided' && hovered) ||
            (mode === 'guided' && isQuizTarget);

          return (
            <group key={s.id} position={[s.position.x, s.position.y, s.position.z]}>
              <mesh
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectStructure(s.id);
                }}
                onPointerOver={() => onHoverStructure(s.id)}
                onPointerOut={() => onHoverStructure(null)}
              >
                <sphereGeometry args={[
                  (hovered || selected ? 0.022 : 0.015) * (s.organ === 'liver' ? 0.75 : 1),
                  18, 18,
                ]} />
                <meshStandardMaterial
                  color={identified ? '#10B981' : hovered ? '#F59E0B' : s.color}
                  emissive={identified ? '#10B981' : hovered ? '#F59E0B' : s.color}
                  emissiveIntensity={hovered || selected ? 1.8 : 0.9}
                />
              </mesh>
              {showLabel && (
                <LandmarkLabel
                  text={identified ? '✓ ' + s.name : s.name}
                  accent={identified ? '#9ee3b4' : selected || hovered ? '#8ae5fb' : '#c8d5de'}
                  height={s.organ === 'liver' ? .02 : .026}
                  offset={s.id === 'liver-falciform' ? .05 : undefined}
                />
              )}
            </group>
          );
        })}
      </group>

      {/* Right Hand Virtual Probe Tip + Laser Lock Beam */}
      <mesh position={[probeX, probeY, probeZ]}>
        <sphereGeometry args={[0.012, 16, 16]} />
        <meshStandardMaterial
          color={rightHand.instrumentActionActive ? '#10B981' : '#00E5FF'}
          emissive={rightHand.instrumentActionActive ? '#10B981' : '#00E5FF'}
          emissiveIntensity={1.6}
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
