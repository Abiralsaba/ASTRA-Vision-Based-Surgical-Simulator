import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Environment } from '@react-three/drei';
import type * as THREE from 'three';
import type { OperationModuleSpec } from '@astra/simulation-engine';

function PreviewMesh({ kind }: { kind: OperationModuleSpec['previewAnatomy'] }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (ref.current) {
      ref.current.rotation.y = state.clock.getElapsedTime() * 0.45;
    }
  });

  if (kind === 'heart') {
    return (
      <group ref={ref}>
        <mesh position={[0.1, -0.05, 0]} scale={[0.88, 1.25, 0.8]}>
          <sphereGeometry args={[0.55, 32, 24]} />
          <meshPhysicalMaterial color="#0ea5e9" emissive="#0369a1" emissiveIntensity={0.35} roughness={0.18} transmission={0.45} thickness={1} clearcoat={1} />
        </mesh>
        <mesh position={[-0.28, 0.05, 0.08]} scale={[0.85, 1.05, 0.8]}>
          <sphereGeometry args={[0.42, 28, 20]} />
          <meshPhysicalMaterial color="#14b8a6" emissive="#0f766e" emissiveIntensity={0.35} roughness={0.2} clearcoat={1} />
        </mesh>
        <mesh position={[0, 0.62, 0]} rotation={[0, 0, -0.25]}>
          <torusGeometry args={[0.25, 0.08, 16, 32, Math.PI]} />
          <meshStandardMaterial color="#38bdf8" roughness={0.2} metalness={0.25} />
        </mesh>
      </group>
    );
  }

  if (kind === 'pegboard') {
    return (
      <group ref={ref} rotation={[0.35, 0, 0]}>
        <mesh position={[0, -0.15, 0]}>
          <boxGeometry args={[1.6, 0.1, 1.05]} />
          <meshStandardMaterial color="#1e293b" metalness={0.4} roughness={0.5} />
        </mesh>
        {[-0.5, -0.22, 0.22, 0.5].map((x, i) => (
          <group key={i} position={[x, 0.05, (i % 2 === 0 ? -0.22 : 0.22)]}>
            <mesh>
              <cylinderGeometry args={[0.025, 0.03, 0.34, 16]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
            </mesh>
            {x < 0 && (
              <mesh position={[0, -0.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.095, 0.028, 14, 28]} />
                <meshStandardMaterial color={i === 0 ? '#00E5FF' : '#10B981'} roughness={0.25} />
              </mesh>
            )}
          </group>
        ))}
      </group>
    );
  }

  if (kind === 'tissue-pad') {
    return (
      <group ref={ref} rotation={[0.4, 0, 0]}>
        <mesh>
          <boxGeometry args={[1.55, 0.16, 1.1]} />
          <meshStandardMaterial color="#9f4a45" roughness={0.28} metalness={0.05} />
        </mesh>
        {[-0.45, -0.15, 0.15, 0.45].map((x, i) => (
          <mesh key={i} position={[x, 0.09, Math.sin(i) * 0.16]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.055, 0.085, 24]} />
            <meshBasicMaterial color="#10B981" />
          </mesh>
        ))}
      </group>
    );
  }

  if (kind === 'brain') {
    return (
      <group ref={ref}>
        <mesh position={[-0.22, 0, 0]} scale={[0.92, 0.85, 1.25]}>
          <dodecahedronGeometry args={[0.52, 2]} />
          <meshStandardMaterial color="#c084fc" emissive="#6d28d9" emissiveIntensity={0.25} roughness={0.35} />
        </mesh>
        <mesh position={[0.22, 0, 0]} scale={[0.92, 0.85, 1.25]}>
          <dodecahedronGeometry args={[0.52, 2]} />
          <meshStandardMaterial color="#a78bfa" emissive="#5b21b6" emissiveIntensity={0.25} roughness={0.35} />
        </mesh>
      </group>
    );
  }

  // Default sterile surgical instrument tray
  return (
    <group ref={ref} rotation={[0.38, 0, 0]}>
      <mesh position={[0, -0.1, 0]}>
        <boxGeometry args={[1.65, 0.08, 1.1]} />
        <meshStandardMaterial color="#0f172a" metalness={0.7} roughness={0.3} />
      </mesh>
      {[-0.3, -0.1, 0.1, 0.3].map((z, idx) => (
        <mesh key={idx} position={[0, 0, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.022, 0.022, 1.05, 14]} />
          <meshStandardMaterial
            color={['#00E5FF', '#10B981', '#38BDF8', '#A78BFA'][idx]}
            metalness={0.85}
            roughness={0.2}
          />
        </mesh>
      ))}
    </group>
  );
}

export function ModulePreview3D({ kind }: { kind: OperationModuleSpec['previewAnatomy'] }) {
  return (
    <div className="h-64 w-full overflow-hidden rounded-2xl border border-slate-800 bg-[#040812]">
      <Canvas camera={{ position: [0, 0.7, 2.5], fov: 42 }} dpr={[1, 2]}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[4, 6, 4]} intensity={2.0} />
        <pointLight position={[-3, 2, 3]} intensity={1.1} color="#00E5FF" />
        <Environment preset="studio" environmentIntensity={0.35} />
        <PreviewMesh kind={kind} />
        <OrbitControls enableZoom={false} enablePan={false} />
      </Canvas>
    </div>
  );
}
