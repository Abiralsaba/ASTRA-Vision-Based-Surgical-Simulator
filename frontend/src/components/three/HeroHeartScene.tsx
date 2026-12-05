import { useCallback, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, OrbitControls, Sparkles, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { AnatomicalHeart3D } from './AnatomicalHeart3D';
import { LocalStudioEnvironment } from './LocalStudioEnvironment';
import { useViewportVisibility } from '../../hooks/useViewportVisibility';

// Begin decoding the HuBMAP cardiac GLB immediately on module evaluation (parallel with startup curtain)
useGLTF.preload('/models/cardiac-hero.glb');

type HeroHeartMode = 'glass' | 'clinical' | 'xray';

interface AssemblyProps {
  mode: HeroHeartMode;
  onReady: () => void;
}

function HeroHeartAssembly({ mode, onReady }: AssemblyProps) {
  const heartAnchor = useRef<THREE.Group>(null);
  const ringOuterRef = useRef<THREE.Mesh>(null);
  const ringInnerRef = useRef<THREE.Mesh>(null);
  const pulseHaloRef = useRef<THREE.Mesh>(null);
  const pulseHaloMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const pulseLightRef = useRef<THREE.PointLight>(null);
  const renderedFramesRef = useRef(0);
  const signaledRef = useRef(false);

  useFrame((state, delta) => {
    const dt = Math.min(0.05, delta);
    if (!signaledRef.current) {
      renderedFramesRef.current += 1;
      // Wait for 2 real GPU frames so shaders & IBL studio environment finish compiling behind the curtain
      if (renderedFramesRef.current >= 2) {
        signaledRef.current = true;
        onReady();
      }
    }
    const t = state.clock.getElapsedTime();
    const cycle = (t * (76 / 60)) % 1;
    const systole = Math.exp(-Math.pow((cycle - 0.25) / 0.06, 2));

    if (heartAnchor.current) {
      const idleSpin = Math.sin(t * 0.32) * 0.28;
      const damp = 1 - Math.exp(-dt * 4.2);
      heartAnchor.current.rotation.y +=
        (idleSpin + state.pointer.x * 0.24 - heartAnchor.current.rotation.y) * damp;
      heartAnchor.current.rotation.x +=
        (Math.cos(t * 0.22) * 0.05 - state.pointer.y * 0.11 - heartAnchor.current.rotation.x) * damp;
    }

    if (ringOuterRef.current) {
      ringOuterRef.current.rotation.z = t * 0.14;
      ringOuterRef.current.rotation.x = Math.PI * 0.4 + Math.sin(t * 0.4) * 0.04;
    }

    if (ringInnerRef.current) {
      ringInnerRef.current.rotation.z = -t * 0.18;
      ringInnerRef.current.rotation.y = Math.PI * 0.24 + Math.cos(t * 0.32) * 0.05;
    }

    if (pulseHaloRef.current && pulseHaloMatRef.current) {
      const wave = (cycle + 0.75) % 1;
      const waveScale = 0.78 + wave * 0.62;
      pulseHaloRef.current.scale.set(waveScale, waveScale, 1);
      pulseHaloMatRef.current.opacity = Math.max(0, (1 - wave) * 0.18);
    }

    if (pulseLightRef.current) {
      pulseLightRef.current.intensity = 1.35 + systole * 1.4;
    }
  });

  const accentHex =
    mode === 'clinical' ? '#fb7185' : mode === 'xray' ? '#00E5FF' : '#7dd3fc';

  return (
    <group>
      <Float speed={1.25} rotationIntensity={0.05} floatIntensity={0.12}>
        <group ref={heartAnchor} position={[0, -0.02, 0]}>
          {/* Balanced editorial proportion with clean breathing room around aortic arch & apex */}
          <AnatomicalHeart3D
            visualStyle={mode === 'glass' ? 'holographic' : 'clinical'}
            xrayMode={mode === 'xray'}
            bpm={76}
            beatIntensity={1.22}
            showStenosis={mode === 'clinical'}
            scale={3.75}
          />
        </group>
      </Float>

      {/* Subtle Precision Orbital Diagnostic Rings */}
      <mesh ref={ringOuterRef} rotation={[Math.PI * 0.4, 0.22, 0]}>
        <torusGeometry args={[1.32, 0.0045, 12, 120]} />
        <meshBasicMaterial color={accentHex} transparent opacity={0.2} />
      </mesh>
      <mesh ref={ringInnerRef} rotation={[Math.PI * 0.56, -0.32, 0]}>
        <torusGeometry args={[1.52, 0.003, 12, 120]} />
        <meshBasicMaterial color="#92db67" transparent opacity={0.12} />
      </mesh>

      {/* Subtle Systolic Pulse Ring */}
      <mesh ref={pulseHaloRef} position={[0, 0, -0.35]}>
        <ringGeometry args={[0.88, 0.905, 96]} />
        <meshBasicMaterial
          ref={pulseHaloMatRef}
          color={accentHex}
          transparent
          opacity={0.16}
          side={THREE.DoubleSide}
        />
      </mesh>

      <pointLight ref={pulseLightRef} position={[0, -0.5, 2.2]} intensity={1.45} color={accentHex} />

      <Sparkles
        count={36}
        scale={[3.1, 3.1, 2.0]}
        size={1.4}
        speed={0.28}
        opacity={0.35}
        color={accentHex}
      />
    </group>
  );
}

export function HeroHeartScene() {
  const [mode, setMode] = useState<HeroHeartMode>('glass');
  const [ready, setReady] = useState(false);
  const [webglSupported, setWebglSupported] = useState(true);
  const { ref: visibilityRef, isVisible } = useViewportVisibility<HTMLDivElement>({
    eager: true,
    activeMargin: '220px 0px',
  });

  useEffect(() => {
    try {
      const testCanvas = document.createElement('canvas');
      const ok = Boolean(
        window.WebGLRenderingContext &&
          (testCanvas.getContext('webgl2') || testCanvas.getContext('webgl'))
      );
      setWebglSupported(ok);
      if (!ok) {
        window.__astraHeroReady = true;
        window.dispatchEvent(new CustomEvent('astra:hero-ready'));
      }
    } catch {
      setWebglSupported(false);
      window.__astraHeroReady = true;
      window.dispatchEvent(new CustomEvent('astra:hero-ready'));
    }
  }, []);

  const handleReady = useCallback(() => {
    setReady(true);
    window.__astraHeroReady = true;
    window.__astraSetProgressTarget?.(0.98);
    window.dispatchEvent(new CustomEvent('astra:hero-ready'));
  }, []);

  return (
    <div ref={visibilityRef} className="cardiac-heart">
      <div
        className="heart-surface"
        tabIndex={0}
        aria-label="Interactive 3D anatomical pumping heart — drag to rotate"
      >
        <img
          src="/images/glass-heart.webp"
          alt="Anatomical glass human heart"
          className="heart-poster"
          style={{
            opacity: webglSupported && ready ? 0 : 1,
            transition: 'opacity 640ms cubic-bezier(0.16, 1, 0.3, 1)',
            pointerEvents: 'none',
          }}
        />
        {webglSupported && (
          <Canvas
            frameloop={isVisible ? 'always' : 'never'}
            camera={{ position: [0, 0.06, 3.65], fov: 36 }}
            dpr={[1, 1.75]}
            gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
            style={{ width: '100%', height: '100%' }}
          >
            <ambientLight intensity={0.46} />
            <directionalLight position={[4, 6, 5]} intensity={2.2} color="#f0f9ff" />
            <directionalLight position={[-4.5, -2, 3.5]} intensity={1.2} color="#7dd3fc" />
            <directionalLight position={[0, 3, -4]} intensity={1.0} color="#92db67" />
            <LocalStudioEnvironment intensity={1.4} />
            <HeroHeartAssembly mode={mode} onReady={handleReady} />
            <OrbitControls
              enableZoom={false}
              enablePan={false}
              enableDamping
              dampingFactor={0.07}
              maxPolarAngle={Math.PI * 0.72}
              minPolarAngle={Math.PI * 0.28}
            />
          </Canvas>
        )}
      </div>

      <div className="heart-controls" role="group" aria-label="Heart shading mode">
        <div className="heart-mode-pills">
          {(
            [
              ['glass', 'Crystal'],
              ['clinical', 'Clinical'],
              ['xray', 'X-Ray'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`heart-mode-pill ${mode === id ? 'is-active' : ''}`}
              onClick={() => setMode(id)}
              aria-pressed={mode === id}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
