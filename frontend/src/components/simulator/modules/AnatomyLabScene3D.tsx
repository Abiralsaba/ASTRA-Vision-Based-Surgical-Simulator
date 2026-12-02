import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import type { HandInteractionSnapshot } from '@astra/vision-engine';
import type { AnatomyLabState, OrganAssemblyId, TrainingMode } from '@astra/simulation-engine';

interface Props {
  state: AnatomyLabState;
  leftHand: HandInteractionSnapshot;
  rightHand: HandInteractionSnapshot;
  mode: TrainingMode;
  onSelectStructure: (id: string) => void;
  onHoverStructure: (id: string | null) => void;
}

function OrganGeometry({ organ }: { organ: OrganAssemblyId }) {
  const { aortaGeo, paGeo, svcGeo } = useMemo(() => {
    const aortaCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.01, 0.09, 0.0),
      new THREE.Vector3(0.05, 0.22, 0.02),
      new THREE.Vector3(-0.02, 0.27, -0.02),
      new THREE.Vector3(-0.09, 0.19, -0.05),
      new THREE.Vector3(-0.08, -0.1, -0.08),
    ]);
    const paCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.03, 0.07, 0.06),
      new THREE.Vector3(0.06, 0.16, 0.08),
      new THREE.Vector3(0.15, 0.14, 0.02),
    ]);
    const svcCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.12, 0.06, -0.02),
      new THREE.Vector3(-0.14, 0.22, -0.02),
    ]);
    return {
      aortaGeo: new THREE.TubeGeometry(aortaCurve, 32, 0.036, 16, false),
      paGeo: new THREE.TubeGeometry(paCurve, 24, 0.028, 14, false),
      svcGeo: new THREE.TubeGeometry(svcCurve, 16, 0.026, 14, false),
    };
  }, []);

  if (organ === 'heart') {
    return (
      <group>
        <mesh position={[0.06, -0.04, 0]} rotation={[0, 0, -0.22]} scale={[0.9, 1.3, 0.85]}>
          <sphereGeometry args={[0.16, 36, 28]} />
          <meshPhysicalMaterial
            color="#0ea5e9"
            emissive="#0369a1"
            emissiveIntensity={0.35}
            roughness={0.16}
            transmission={0.42}
            thickness={0.8}
            clearcoat={1}
          />
        </mesh>
        <mesh position={[-0.08, 0.0, 0.03]} scale={[0.85, 1.1, 0.82]}>
          <sphereGeometry args={[0.13, 32, 24]} />
          <meshPhysicalMaterial
            color="#14b8a6"
            emissive="#0f766e"
            emissiveIntensity={0.32}
            roughness={0.18}
            transmission={0.38}
            thickness={0.6}
            clearcoat={1}
          />
        </mesh>
        <mesh geometry={aortaGeo}>
          <meshStandardMaterial color="#f43f5e" roughness={0.25} metalness={0.15} />
        </mesh>
        <mesh geometry={paGeo}>
          <meshStandardMaterial color="#2dd4bf" roughness={0.25} metalness={0.15} />
        </mesh>
        <mesh geometry={svcGeo}>
          <meshStandardMaterial color="#38bdf8" roughness={0.25} metalness={0.15} />
        </mesh>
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
      <group>
        <mesh position={[-0.09, 0.03, 0]} rotation={[0, 0, -0.18]} scale={[1.28, 0.92, 0.82]}>
          <sphereGeometry args={[0.16, 32, 24]} />
          <meshPhysicalMaterial color="#9f3a38" roughness={0.24} clearcoat={0.75} />
        </mesh>
        <mesh position={[0.11, 0.04, 0.02]} rotation={[0, 0, 0.25]} scale={[1.1, 0.62, 0.65]}>
          <sphereGeometry args={[0.12, 28, 20]} />
          <meshPhysicalMaterial color="#b34a45" roughness={0.26} clearcoat={0.7} />
        </mesh>
        {/* Gallbladder */}
        <mesh position={[-0.05, -0.11, 0.09]} rotation={[0.4, 0, 0.2]} scale={[0.68, 1.25, 0.68]}>
          <sphereGeometry args={[0.048, 20, 16]} />
          <meshStandardMaterial color="#10b981" roughness={0.25} />
        </mesh>
      </group>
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

    // Check right-hand probe proximity against transformed landmark positions
    if (!rightHand.isFrozen) {
      const tip = new THREE.Vector3(
        rightHand.worldPosition.x,
        rightHand.worldPosition.y,
        rightHand.worldPosition.z
      );
      let closestId: string | null = null;
      let closestDist = 0.11;
      const worldPt = new THREE.Vector3();

      for (const s of state.structures) {
        worldPt.set(s.position.x, s.position.y, s.position.z);
        groupRef.current.localToWorld(worldPt);
        const d = worldPt.distanceTo(tip);
        if (d < closestDist) {
          closestDist = d;
          closestId = s.id;
        }
      }

      if (closestId !== state.hoveredId) {
        onHoverStructure(closestId);
      }

      const pinchingNow = rightHand.instrumentActionActive;
      if (pinchingNow && !lastRightPinchRef.current && closestId) {
        onSelectStructure(closestId);
      }
      lastRightPinchRef.current = pinchingNow;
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
                <sphereGeometry args={[hovered || selected ? 0.022 : 0.015, 18, 18]} />
                <meshStandardMaterial
                  color={identified ? '#10B981' : hovered ? '#F59E0B' : s.color}
                  emissive={identified ? '#10B981' : hovered ? '#F59E0B' : s.color}
                  emissiveIntensity={hovered || selected ? 1.8 : 0.9}
                />
              </mesh>
              {showLabel && (
                <Html position={[0, 0.036, 0]} center distanceFactor={1.2} style={{ pointerEvents: 'none' }}>
                  <div
                    className={`whitespace-nowrap rounded-md border px-2 py-0.5 font-mono-tech text-[9px] ${
                      identified
                        ? 'border-emerald-400/60 bg-emerald-950/90 text-emerald-200'
                        : selected || hovered
                          ? 'border-cyan-400 bg-slate-950/95 text-cyan-200'
                          : 'border-slate-700 bg-slate-950/80 text-slate-300'
                    }`}
                  >
                    {identified ? '✓ ' : ''}
                    {s.name}
                  </div>
                </Html>
              )}
            </group>
          );
        })}
      </group>

      {/* Right Hand Virtual Probe Tip */}
      <mesh position={[rightHand.worldPosition.x, rightHand.worldPosition.y, rightHand.worldPosition.z]}>
        <sphereGeometry args={[0.012, 16, 16]} />
        <meshStandardMaterial
          color={rightHand.instrumentActionActive ? '#10B981' : '#00E5FF'}
          emissive={rightHand.instrumentActionActive ? '#10B981' : '#00E5FF'}
          emissiveIntensity={1.5}
        />
      </mesh>
    </group>
  );
}
