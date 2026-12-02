import { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Float, OrbitControls, Sparkles } from '@react-three/drei';
import * as THREE from 'three';

/**
 * Translucent glass/holographic beating 3D human heart inspired by premium medical visualization.
 * Features procedural cardiac chambers, arch vessels, glowing coronary vasculature,
 * holographic orbital scanner rings, and floating hand-landmark constellation points.
 */
function HolographicBeatingHeart() {
  const heartGroup = useRef<THREE.Group>(null);
  const ringA = useRef<THREE.Mesh>(null);
  const ringB = useRef<THREE.Mesh>(null);
  const forcepsRef = useRef<THREE.Group>(null);

  const { aortaGeo, svcGeo, paGeo, ladGeo, rcaGeo } = useMemo(() => {
    const aortaCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.05, 0.35, 0.02),
      new THREE.Vector3(0.18, 0.92, 0.06),
      new THREE.Vector3(-0.08, 1.18, -0.06),
      new THREE.Vector3(-0.36, 0.85, -0.22),
      new THREE.Vector3(-0.32, -0.5, -0.34),
    ]);
    const svcCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.5, 0.25, -0.05),
      new THREE.Vector3(-0.58, 0.88, -0.08),
      new THREE.Vector3(-0.62, 1.25, -0.08),
    ]);
    const paCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.14, 0.24, 0.26),
      new THREE.Vector3(0.22, 0.68, 0.32),
      new THREE.Vector3(0.68, 0.62, 0.12),
    ]);
    const ladCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.08, 0.32, 0.52),
      new THREE.Vector3(0.18, 0.02, 0.62),
      new THREE.Vector3(0.26, -0.38, 0.56),
      new THREE.Vector3(0.32, -0.78, 0.34),
    ]);
    const rcaCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.12, 0.28, 0.5),
      new THREE.Vector3(-0.42, -0.04, 0.54),
      new THREE.Vector3(-0.46, -0.45, 0.4),
      new THREE.Vector3(-0.18, -0.72, 0.24),
    ]);

    return {
      aortaGeo: new THREE.TubeGeometry(aortaCurve, 48, 0.145, 20, false),
      svcGeo: new THREE.TubeGeometry(svcCurve, 28, 0.11, 16, false),
      paGeo: new THREE.TubeGeometry(paCurve, 32, 0.12, 16, false),
      ladGeo: new THREE.TubeGeometry(ladCurve, 28, 0.026, 10, false),
      rcaGeo: new THREE.TubeGeometry(rcaCurve, 28, 0.022, 10, false),
    };
  }, []);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    // Realistic dual-phase systolic heartbeat pulse (~72 BPM)
    const cycle = (t * 1.2) % 1;
    const pulse =
      Math.exp(-Math.pow((cycle - 0.14) / 0.055, 2)) * 0.048 +
      Math.exp(-Math.pow((cycle - 0.32) / 0.07, 2)) * 0.024;
    const s = 1 + pulse;

    if (heartGroup.current) {
      heartGroup.current.scale.set(s, s, s);
      heartGroup.current.rotation.y = Math.sin(t * 0.32) * 0.38 + state.pointer.x * 0.25;
      heartGroup.current.rotation.x = Math.cos(t * 0.24) * 0.08 - state.pointer.y * 0.14;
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
      forcepsRef.current.position.x = 1.48 + Math.sin(t * 1.1) * 0.08;
      forcepsRef.current.position.y = 0.25 + Math.cos(t * 0.9) * 0.06;
      forcepsRef.current.rotation.z = 0.55 + Math.sin(t * 0.8) * 0.06;
    }
  });

  return (
    <group>
      <Float speed={1.5} rotationIntensity={0.12} floatIntensity={0.28}>
        <group ref={heartGroup} position={[0, -0.05, 0]}>
          {/* Left Ventricle (Translucent glass-teal myocardium) */}
          <mesh position={[0.16, -0.18, 0]} rotation={[0, 0, -0.22]} scale={[0.92, 1.32, 0.84]}>
            <sphereGeometry args={[0.64, 48, 36]} />
            <meshPhysicalMaterial
              color="#0ea5e9"
              emissive="#0369a1"
              emissiveIntensity={0.42}
              roughness={0.12}
              metalness={0.18}
              transmission={0.58}
              thickness={1.4}
              ior={1.38}
              clearcoat={1}
              clearcoatRoughness={0.08}
              transparent
              opacity={0.86}
            />
          </mesh>

          {/* Right Ventricle & Atrium */}
          <mesh position={[-0.36, -0.04, 0.12]} rotation={[0.1, 0.2, 0.18]} scale={[0.88, 1.14, 0.86]}>
            <sphereGeometry args={[0.52, 40, 32]} />
            <meshPhysicalMaterial
              color="#14b8a6"
              emissive="#0f766e"
              emissiveIntensity={0.38}
              roughness={0.14}
              metalness={0.15}
              transmission={0.55}
              thickness={1.2}
              ior={1.36}
              clearcoat={1}
              transparent
              opacity={0.84}
            />
          </mesh>

          {/* Inner Luminous Core Pulse */}
          <mesh position={[0.02, -0.12, 0.02]} scale={[0.58, 0.78, 0.54]}>
            <icosahedronGeometry args={[0.58, 2]} />
            <meshStandardMaterial
              color="#00E5FF"
              emissive="#00E5FF"
              emissiveIntensity={0.95}
              wireframe
              transparent
              opacity={0.26}
            />
          </mesh>

          {/* Great Vessels */}
          <mesh geometry={aortaGeo}>
            <meshPhysicalMaterial
              color="#38bdf8"
              emissive="#0284c7"
              emissiveIntensity={0.45}
              roughness={0.14}
              metalness={0.22}
              clearcoat={1}
              transparent
              opacity={0.9}
            />
          </mesh>
          <mesh geometry={svcGeo}>
            <meshPhysicalMaterial
              color="#0284c7"
              emissive="#0369a1"
              emissiveIntensity={0.35}
              roughness={0.18}
              metalness={0.2}
              clearcoat={0.9}
              transparent
              opacity={0.88}
            />
          </mesh>
          <mesh geometry={paGeo}>
            <meshPhysicalMaterial
              color="#2dd4bf"
              emissive="#0d9488"
              emissiveIntensity={0.4}
              roughness={0.16}
              metalness={0.2}
              clearcoat={0.9}
              transparent
              opacity={0.88}
            />
          </mesh>

          {/* Illuminated Coronary Vessels (LAD & RCA) */}
          <mesh geometry={ladGeo}>
            <meshStandardMaterial color="#e0f2fe" emissive="#00E5FF" emissiveIntensity={1.6} />
          </mesh>
          <mesh geometry={rcaGeo}>
            <meshStandardMaterial color="#ccfbf1" emissive="#10B981" emissiveIntensity={1.4} />
          </mesh>

          {/* Subtle Surgical Target Node Markers */}
          {[
            [0.24, -0.12, 0.62],
            [-0.4, -0.05, 0.56],
            [0.14, 0.96, 0.14],
          ].map(([x, y, z], idx) => (
            <mesh key={idx} position={[x, y, z]}>
              <sphereGeometry args={[0.04, 16, 16]} />
              <meshStandardMaterial color="#ffffff" emissive="#10B981" emissiveIntensity={2.2} />
            </mesh>
          ))}
        </group>
      </Float>

      {/* Holographic Diagnostic Rings */}
      <mesh ref={ringA} rotation={[Math.PI * 0.36, 0.2, 0]}>
        <torusGeometry args={[1.55, 0.008, 12, 96]} />
        <meshBasicMaterial color="#00E5FF" transparent opacity={0.32} />
      </mesh>
      <mesh ref={ringB} rotation={[Math.PI * 0.52, -0.35, 0]}>
        <torusGeometry args={[1.82, 0.005, 12, 96]} />
        <meshBasicMaterial color="#14B8A6" transparent opacity={0.22} />
      </mesh>

      {/* Subtle Floating Surgical Precision Instrument Graphic */}
      <group ref={forcepsRef} position={[1.48, 0.25, 0.35]} rotation={[0.2, -0.4, 0.55]}>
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
        camera={{ position: [0, 0.15, 4.15], fov: 40 }}
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      >
        <ambientLight intensity={0.45} />
        <directionalLight position={[4, 6, 5]} intensity={2.1} color="#e0f2fe" />
        <directionalLight position={[-5, -2, 3]} intensity={1.1} color="#00E5FF" />
        <pointLight position={[0, -1.5, 2.2]} intensity={1.4} color="#14B8A6" />
        <Environment preset="studio" environmentIntensity={0.45} />
        <HolographicBeatingHeart />
        <OrbitControls enableZoom={false} enablePan={false} maxPolarAngle={Math.PI * 0.68} minPolarAngle={Math.PI * 0.32} />
      </Canvas>
    </div>
  );
}
