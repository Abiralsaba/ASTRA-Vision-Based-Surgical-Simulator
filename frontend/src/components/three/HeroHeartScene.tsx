import { useCallback, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, OrbitControls, Sparkles } from '@react-three/drei';
import { Pause, Play, RotateCcw } from 'lucide-react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { AnatomicalHeart3D } from './AnatomicalHeart3D';
import { LocalStudioEnvironment } from './LocalStudioEnvironment';

type HeroHeartMode = 'glass' | 'clinical' | 'xray';

interface AssemblyProps {
  playing: boolean;
  mode: HeroHeartMode;
  onReady: () => void;
}

function HeroHeartAssembly({ playing, mode, onReady }: AssemblyProps) {
  const heartAnchor = useRef<THREE.Group>(null);
  const ringOuterRef = useRef<THREE.Mesh>(null);
  const ringInnerRef = useRef<THREE.Mesh>(null);
  const pulseHaloRef = useRef<THREE.Mesh>(null);
  const pulseHaloMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const pulseLightRef = useRef<THREE.PointLight>(null);
  const signaledRef = useRef(false);

  useFrame((state) => {
    if (!signaledRef.current) {
      signaledRef.current = true;
      onReady();
    }
    const t = state.clock.getElapsedTime();
    const bpm = playing ? 78 : 0;
    const cycle = bpm > 0 ? (t * (bpm / 60)) % 1 : 0;
    const systole = bpm > 0 ? Math.exp(-Math.pow((cycle - 0.25) / 0.06, 2)) : 0;

    if (heartAnchor.current) {
      // Smooth continuous ceremonial orbit + subtle interactive pointer parallax
      const idleSpin = playing ? Math.sin(t * 0.36) * 0.34 : 0;
      heartAnchor.current.rotation.y +=
        (idleSpin + state.pointer.x * 0.3 - heartAnchor.current.rotation.y) * 0.06;
      heartAnchor.current.rotation.x +=
        (Math.cos(t * 0.24) * 0.06 - state.pointer.y * 0.14 - heartAnchor.current.rotation.x) * 0.06;
    }

    if (ringOuterRef.current) {
      ringOuterRef.current.rotation.z = t * 0.16;
      ringOuterRef.current.rotation.x = Math.PI * 0.39 + Math.sin(t * 0.45) * 0.05;
    }

    if (ringInnerRef.current) {
      ringInnerRef.current.rotation.z = -t * 0.22;
      ringInnerRef.current.rotation.y = Math.PI * 0.24 + Math.cos(t * 0.35) * 0.06;
    }

    // Expanding systolic pulse wave halo timed to every heartbeat
    if (pulseHaloRef.current && pulseHaloMatRef.current) {
      const wave = (cycle + 0.75) % 1;
      const waveScale = 0.85 + wave * 0.95;
      pulseHaloRef.current.scale.set(waveScale, waveScale, 1);
      pulseHaloMatRef.current.opacity = playing ? Math.max(0, (1 - wave) * 0.26) : 0;
    }

    if (pulseLightRef.current) {
      pulseLightRef.current.intensity = 1.45 + systole * 2.2;
    }
  });

  const accentHex =
    mode === 'clinical' ? '#fb7185' : mode === 'xray' ? '#00E5FF' : '#7dd3fc';

  return (
    <group>
      <Float speed={playing ? 1.5 : 0} rotationIntensity={0.07} floatIntensity={0.18}>
        <group ref={heartAnchor} position={[0, -0.02, 0]}>
          {/* Commanding monumental scale so the real HuBMAP pumping heart dominates the stage */}
          <AnatomicalHeart3D
            visualStyle={mode === 'glass' ? 'holographic' : 'clinical'}
            xrayMode={mode === 'xray'}
            bpm={playing ? 78 : 0}
            beatIntensity={1.65}
            showStenosis={mode === 'clinical'}
            scale={4.85}
          />
        </group>
      </Float>

      {/* Precision Holographic Orbital Scanner Rings */}
      <mesh ref={ringOuterRef} rotation={[Math.PI * 0.39, 0.22, 0]}>
        <torusGeometry args={[1.62, 0.006, 12, 120]} />
        <meshBasicMaterial color={accentHex} transparent opacity={0.28} />
      </mesh>
      <mesh ref={ringInnerRef} rotation={[Math.PI * 0.56, -0.32, 0]}>
        <torusGeometry args={[1.88, 0.004, 12, 120]} />
        <meshBasicMaterial color="#92db67" transparent opacity={0.18} />
      </mesh>

      {/* Systolic Bio-Acoustic Pulse Wave Ring */}
      <mesh ref={pulseHaloRef} position={[0, 0, -0.35]}>
        <ringGeometry args={[1.05, 1.08, 96]} />
        <meshBasicMaterial
          ref={pulseHaloMatRef}
          color={accentHex}
          transparent
          opacity={0.22}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Heartbeat-Synchronized Volumetric Rim Light */}
      <pointLight ref={pulseLightRef} position={[0, -0.6, 2.2]} intensity={1.8} color={accentHex} />

      {/* Subtle Floating Micro-Particles */}
      <Sparkles
        count={52}
        scale={[3.8, 3.8, 2.4]}
        size={1.6}
        speed={playing ? 0.35 : 0}
        opacity={0.45}
        color={accentHex}
      />
    </group>
  );
}

export function HeroHeartScene() {
  const [playing, setPlaying] = useState(true);
  const [mode, setMode] = useState<HeroHeartMode>('glass');
  const [ready, setReady] = useState(false);
  const [webglSupported, setWebglSupported] = useState(true);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  useEffect(() => {
    try {
      const testCanvas = document.createElement('canvas');
      const ok = Boolean(
        window.WebGLRenderingContext &&
          (testCanvas.getContext('webgl2') || testCanvas.getContext('webgl'))
      );
      setWebglSupported(ok);
    } catch {
      setWebglSupported(false);
    }
  }, []);

  const handleReady = useCallback(() => {
    setReady(true);
  }, []);

  const handleReset = () => {
    controlsRef.current?.reset();
  };

  return (
    <div className="cardiac-heart">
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
            transition: 'opacity 480ms ease',
            pointerEvents: 'none',
          }}
        />
        {webglSupported && (
          <Canvas
            camera={{ position: [0, 0.05, 3.15], fov: 37 }}
            dpr={[1, 2]}
            gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
            style={{ width: '100%', height: '100%' }}
          >
            <ambientLight intensity={0.46} />
            <directionalLight position={[4, 6, 5]} intensity={2.25} color="#f0f9ff" />
            <directionalLight position={[-4.5, -2, 3.5]} intensity={1.25} color="#7dd3fc" />
            <directionalLight position={[0, 3, -4]} intensity={1.1} color="#92db67" />
            <LocalStudioEnvironment intensity={1.45} />
            <HeroHeartAssembly playing={playing} mode={mode} onReady={handleReady} />
            <OrbitControls
              ref={controlsRef}
              enableZoom={false}
              enablePan={false}
              maxPolarAngle={Math.PI * 0.74}
              minPolarAngle={Math.PI * 0.26}
            />
          </Canvas>
        )}
      </div>

      <div className="heart-controls" role="toolbar" aria-label="3D Heart controls">
        <div className="heart-mode-pills" role="group" aria-label="Heart shading mode">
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
        <button
          type="button"
          className="heart-icon-btn"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? 'Pause heartbeat animation' : 'Resume heartbeat animation'}
          title={playing ? 'Pause beat' : 'Play beat'}
        >
          {playing ? <Pause size={13} /> : <Play size={13} />}
        </button>
        <button
          type="button"
          className="heart-icon-btn"
          onClick={handleReset}
          aria-label="Reset 3D heart orientation"
          title="Reset view"
        >
          <RotateCcw size={13} />
        </button>
      </div>
    </div>
  );
}
