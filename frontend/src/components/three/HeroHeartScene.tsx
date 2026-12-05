import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Float, OrbitControls, Sparkles } from '@react-three/drei';
import type * as THREE from 'three';
import { AnatomicalHeart3D } from './AnatomicalHeart3D';

function HeroHeartAssembly() {
  const heartAnchor = useRef<THREE.Group>(null);
  const ringA = useRef<THREE.Mesh>(null);
  const ringB = useRef<THREE.Mesh>(null);
  const forcepsRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (heartAnchor.current) {
      heartAnchor.current.rotation.y = Math.sin(t * 0.35) * 0.42 + state.pointer.x * 0.28;
      heartAnchor.current.rotation.x = Math.cos(t * 0.22) * 0.08 - state.pointer.y * 0.14;
    }
    if (ringA.current) {
      ringA.current.rotation.z = t * 0.18;
      ringA.current.rotation.x = Math.PI * 0.36 + Math.sin(t * 0.4) * 0.06;
    }
    if (ringB.current) {
      ringB.current.rotation.z = -t * 0.12;
      ringB.current.rotation.y = Math.PI * 0.22;
    }
    if (forcepsRef.current) {
      forcepsRef.current.position.x = 1.52 + Math.sin(t * 1.1) * 0.08;
      forcepsRef.current.position.y = 0.22 + Math.cos(t * 0.9) * 0.06;
      forcepsRef.current.rotation.z = 0.55 + Math.sin(t * 0.8) * 0.06;
    }
  });

  return (
    <group>
      <Float speed={1.4} rotationIntensity={0.1} floatIntensity={0.22}>
        <group ref={heartAnchor} position={[0, -0.22, 0]}>
          <AnatomicalHeart3D visualStyle="holographic" bpm={72} scale={3.45} />
        </group>
      </Float>

      {/* Holographic Diagnostic Rings */}
      <mesh ref={ringA} rotation={[Math.PI * 0.36, 0.2, 0]}>
        <torusGeometry args={[1.6, 0.008, 12, 96]} />
        <meshBasicMaterial color="#00E5FF" transparent opacity={0.32} />
      </mesh>
      <mesh ref={ringB} rotation={[Math.PI * 0.52, -0.35, 0]}>
        <torusGeometry args={[1.88, 0.005, 12, 96]} />
        <meshBasicMaterial color="#14B8A6" transparent opacity={0.22} />
      </mesh>

      {/* Subtle Floating Surgical Precision Instrument Graphic */}
      <group ref={forcepsRef} position={[1.52, 0.22, 0.35]} rotation={[0.2, -0.4, 0.55]}>
        <mesh>
          <cylinderGeometry args={[0.025, 0.028, 1.3, 16]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.18} />
        </mesh>
        <mesh position={[-0.028, -0.72, 0]} rotation={[0, 0, -0.18]}>
          <boxGeometry args={[0.018, 0.22, 0.02]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.95} roughness={0.12} />
        </mesh>
        <mesh position={[0.028, -0.72, 0]} rotation={[0, 0, 0.18]}>
          <boxGeometry args={[0.018, 0.22, 0.02]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.95} roughness={0.12} />
        </mesh>
        <mesh position={[0, -0.58, 0]}>
          <cylinderGeometry args={[0.036, 0.036, 0.06, 16]} />
          <meshStandardMaterial color="#00E5FF" emissive="#00E5FF" emissiveIntensity={0.6} />
        </mesh>
      </group>

      <Sparkles count={45} scale={4.2} size={1.8} speed={0.3} opacity={0.45} color="#00E5FF" />
    </group>
  );
}

export function HeroHeartScene() {
  return (
    <div className="h-full w-full">
      <Canvas
        camera={{ position: [0, 0.15, 4.35], fov: 40 }}
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      >
        <ambientLight intensity={0.48} />
        <directionalLight position={[4, 6, 5]} intensity={2.2} color="#e0f2fe" />
        <directionalLight position={[-5, -2, 3]} intensity={1.15} color="#00E5FF" />
        <pointLight position={[0, -1.5, 2.2]} intensity={1.45} color="#14B8A6" />
        <Environment preset="studio" environmentIntensity={0.45} />
        <HeroHeartAssembly />
        <OrbitControls
          enableZoom={false}
          enablePan={false}
          maxPolarAngle={Math.PI * 0.68}
          minPolarAngle={Math.PI * 0.32}
        />
      </Canvas>
    </div>
  );
}
