import { useCallback, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, OrbitControls } from '@react-three/drei';
import { Pause, Play, RotateCcw } from 'lucide-react';
import type * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { AnatomicalHeart3D } from './AnatomicalHeart3D';
import { LocalStudioEnvironment } from './LocalStudioEnvironment';

interface AssemblyProps {
  playing: boolean;
  onReady: () => void;
}

function HeroHeartAssembly({ playing, onReady }: AssemblyProps) {
  const heartAnchor = useRef<THREE.Group>(null);
  const signaledRef = useRef(false);

  useFrame((state) => {
    if (!signaledRef.current) {
      signaledRef.current = true;
      onReady();
    }
    const t = state.clock.getElapsedTime();
    if (heartAnchor.current) {
      const idleSpin = playing ? Math.sin(t * 0.3) * 0.28 : 0;
      heartAnchor.current.rotation.y = idleSpin + state.pointer.x * 0.22;
      heartAnchor.current.rotation.x = Math.cos(t * 0.22) * 0.05 - state.pointer.y * 0.1;
    }
  });

  return (
    <Float speed={playing ? 1.2 : 0} rotationIntensity={0.06} floatIntensity={0.14}>
      <group ref={heartAnchor} position={[0, -0.05, 0]}>
        <AnatomicalHeart3D visualStyle="holographic" bpm={playing ? 80 : 0} scale={3.65} />
      </group>
    </Float>
  );
}

export function HeroHeartScene() {
  const [playing, setPlaying] = useState(true);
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
        aria-label="Interactive 3D anatomical glass heart — drag to rotate"
      >
        <img
          src="/images/glass-heart.webp"
          alt="Anatomical glass human heart"
          className="heart-poster"
          style={{
            opacity: webglSupported && ready ? 0 : 1,
            transition: 'opacity 420ms ease',
            pointerEvents: 'none',
          }}
        />
        {webglSupported && (
          <Canvas
            camera={{ position: [0, 0.08, 3.65], fov: 36 }}
            dpr={[1, 2]}
            gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
            style={{ width: '100%', height: '100%' }}
          >
            <ambientLight intensity={0.42} />
            <directionalLight position={[4, 6, 5]} intensity={2.1} color="#f0f9ff" />
            <directionalLight position={[-4, -2, 3]} intensity={1.1} color="#7dd3fc" />
            <pointLight position={[0, -1.8, 2.2]} intensity={1.25} color="#38bdf8" />
            <LocalStudioEnvironment intensity={1.35} />
            <HeroHeartAssembly playing={playing} onReady={handleReady} />
            <OrbitControls
              ref={controlsRef}
              enableZoom={false}
              enablePan={false}
              maxPolarAngle={Math.PI * 0.72}
              minPolarAngle={Math.PI * 0.28}
            />
          </Canvas>
        )}
      </div>

      <div className="heart-controls">
        <span>3D Heart · Drag to orbit</span>
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? 'Pause heartbeat animation' : 'Resume heartbeat animation'}
          title={playing ? 'Pause beat' : 'Play beat'}
        >
          {playing ? <Pause size={13} /> : <Play size={13} />}
        </button>
        <button
          type="button"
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
