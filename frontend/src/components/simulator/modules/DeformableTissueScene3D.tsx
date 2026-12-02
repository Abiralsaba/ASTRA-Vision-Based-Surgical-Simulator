import { useEffect, useMemo, useRef } from 'react';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import type { HandInteractionSnapshot } from '@astra/vision-engine';
import type { DeformableTissueModuleState, TrainingMode } from '@astra/simulation-engine';
import { SurgicalInstrumentMesh } from '../SurgicalAssets3D';

interface Props {
  state: DeformableTissueModuleState;
  leftHand: HandInteractionSnapshot;
  rightHand: HandInteractionSnapshot;
  mode: TrainingMode;
}

/**
 * Module 5: Deformable Soft-Tissue Interaction 3D Scene
 * Renders real-time XPBD (or optional SofaPython3 WebSocket FEM) vertex buffers
 * with dynamic per-vertex displacement/strain heatmap coloring and deep target exposure markers.
 */
export function DeformableTissueScene3D({ state, leftHand, rightHand, mode }: Props) {
  const geomRef = useRef<THREE.BufferGeometry>(null);

  const { initialPos, initialColors, indices } = useMemo(() => {
    const pos = new Float32Array(state.mesh.positions);
    const cols = new Float32Array(pos.length);
    for (let i = 0; i < pos.length; i += 3) {
      cols[i] = 0.78;
      cols[i + 1] = 0.42;
      cols[i + 2] = 0.4;
    }
    return {
      initialPos: pos,
      initialColors: cols,
      indices: new Uint32Array(state.mesh.indices),
    };
  }, [state.mesh.indices]);

  // Synchronize live XPBD/SOFA vertex positions & strain colors on every frame
  useEffect(() => {
    const geom = geomRef.current;
    if (!geom) return;
    const posAttr = geom.getAttribute('position') as THREE.BufferAttribute | undefined;
    const colAttr = geom.getAttribute('color') as THREE.BufferAttribute | undefined;
    if (!posAttr || !colAttr) return;

    const src = state.mesh.positions;
    const rest = state.mesh.restPositions;
    const dst = posAttr.array as Float32Array;
    const colors = colAttr.array as Float32Array;

    for (let i = 0; i < src.length; i += 3) {
      dst[i] = src[i];
      dst[i + 1] = src[i + 1];
      dst[i + 2] = src[i + 2];

      const disp = Math.hypot(src[i] - rest[i], src[i + 1] - rest[i + 1], src[i + 2] - rest[i + 2]);
      const t = Math.min(1, disp / 0.14);
      // Organic parenchymal rose -> amber caution -> crimson high tension
      colors[i] = 0.78 + t * 0.22;
      colors[i + 1] = Math.max(0.14, 0.45 - t * 0.22);
      colors[i + 2] = Math.max(0.14, 0.42 - t * 0.28);
    }

    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    geom.computeVertexNormals();
  }, [state.mesh.positions, state.mesh.restPositions, state.peakStrainPct]);

  return (
    <group>
      {/* Anatomical Bed Baseplate */}
      <mesh position={[0, -0.09, 0]} receiveShadow>
        <boxGeometry args={[0.74, 0.03, 0.58]} />
        <meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.4} />
      </mesh>

      {/* Deep Sub-Tissue Retraction Target Markers */}
      {state.targets.map((tgt) => (
        <group key={tgt.id} position={[tgt.position.x, tgt.position.y, tgt.position.z]}>
          <mesh>
            <sphereGeometry args={[0.022, 20, 20]} />
            <meshStandardMaterial
              color={tgt.completed ? '#10B981' : '#00E5FF'}
              emissive={tgt.completed ? '#10B981' : '#00E5FF'}
              emissiveIntensity={tgt.completed ? 1.5 : 1.1}
            />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
            <ringGeometry args={[0.028, 0.036, 28]} />
            <meshBasicMaterial
              color={tgt.completed ? '#10B981' : '#F59E0B'}
              transparent
              opacity={0.85}
            />
          </mesh>
          {mode !== 'examination' && (
            <Html position={[0, 0.045, 0]} center distanceFactor={1.3} style={{ pointerEvents: 'none' }}>
              <div className="whitespace-nowrap rounded border border-slate-700 bg-slate-950/90 px-2 py-0.5 font-mono-tech text-[9px] text-slate-200">
                {tgt.completed
                  ? `✓ ${tgt.label}`
                  : `${tgt.label} (${Math.round(tgt.exposedProgress * 100)}%)`}
              </div>
            </Html>
          )}
        </group>
      ))}

      {/* Real-Time Deformable XPBD / SOFA Soft-Tissue Membrane */}
      <mesh castShadow receiveShadow>
        <bufferGeometry ref={geomRef}>
          <bufferAttribute attach="attributes-position" args={[initialPos, 3]} />
          <bufferAttribute attach="attributes-color" args={[initialColors, 3]} />
          <bufferAttribute attach="index" args={[indices, 1]} />
        </bufferGeometry>
        <meshPhysicalMaterial
          vertexColors
          roughness={0.28}
          metalness={0.04}
          clearcoat={0.65}
          clearcoatRoughness={0.2}
          transparent
          opacity={0.88}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Subtle Structural Mesh Wireframe Overlay for Scientific Visualization */}
      <mesh position={[0, 0.001, 0]}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[state.mesh.positions, 3]} />
          <bufferAttribute attach="index" args={[indices, 1]} />
        </bufferGeometry>
        <meshBasicMaterial color="#ffffff" wireframe transparent opacity={0.12} />
      </mesh>

      {/* Left & Right Micro-Atraumatic Retraction Forceps */}
      {[leftHand, rightHand].map((hand) => (
        <group
          key={hand.side}
          position={[hand.worldPosition.x, hand.worldPosition.y + 0.045, hand.worldPosition.z]}
          rotation={[0.2, 0, hand.side === 'left' ? 0.3 : -0.3]}
        >
          <SurgicalInstrumentMesh
            type="forceps"
            jawOpen={hand.jawOpen}
            actionActive={hand.instrumentActionActive}
            accentColor={hand.isFrozen ? '#EF4444' : hand.side === 'left' ? '#00E5FF' : '#14B8A6'}
            scale={0.95}
          />
        </group>
      ))}
    </group>
  );
}
