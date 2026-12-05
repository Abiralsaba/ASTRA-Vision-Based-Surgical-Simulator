import { useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, OrbitControls } from '@react-three/drei';
import type * as THREE from 'three';
import { AnatomicalHeart3D } from '../three/AnatomicalHeart3D';
import { LocalStudioEnvironment } from '../three/LocalStudioEnvironment';
import { useViewportVisibility } from '../../hooks/useViewportVisibility';

interface Hotspot {
  id: string;
  label: string;
  short: string;
  position: [number, number, number];
  targetYaw: number;
  targetPitch: number;
  color: string;
  note: string;
}

const CARDIAC_HOTSPOTS: Hotspot[] = [
  {
    id: 'lad',
    label: 'Left Anterior Descending (LAD)',
    short: 'LAD Artery',
    position: [-0.015, -0.25, 0.59],
    targetYaw: 0.08,
    targetPitch: 0.06,
    color: '#ef4444',
    note: 'Primary bypass target in off-pump LIMA-to-LAD coronary artery bypass grafting.',
  },
  {
    id: 'aorta',
    label: 'Ascending Aorta & Arch',
    short: 'Aortic Arch',
    position: [-0.04, 0.9, -0.12],
    targetYaw: 0.25,
    targetPitch: -0.22,
    color: '#fb7185',
    note: 'Systemic outflow trunk and supra-aortic arch giving rise to brachiocephalic, carotid, and subclavian vessels.',
  },
  {
    id: 'pa',
    label: 'Pulmonary Trunk',
    short: 'Pulmonary',
    position: [-0.14, 0.21, 0.39],
    targetYaw: -0.22,
    targetPitch: -0.05,
    color: '#38bdf8',
    note: 'Arises anteriorly from the right ventricular outflow tract, crossing obliquely over the aortic root.',
  },
  {
    id: 'svc',
    label: 'Superior Vena Cava',
    short: 'SVC',
    position: [-0.64, 0.85, 0.09],
    targetYaw: -0.62,
    targetPitch: -0.12,
    color: '#60a5fa',
    note: 'Returns upper-body venous blood to the right atrium; critical cannulation landmark adjacent to the SA node.',
  },
  {
    id: 'apex',
    label: 'Left Ventricular Apex',
    short: 'LV Apex',
    position: [0.62, -0.99, 0.19],
    targetYaw: 0.55,
    targetPitch: 0.22,
    color: '#92db67',
    note: 'Thick muscular ventricular convergence supplying systemic pressure and distal LAD coronary runoff.',
  },
];

function ShowcaseHeartRig({
  activeHotspot,
  visualMode,
  bpm,
  onSelectHotspot,
}: {
  activeHotspot: Hotspot;
  visualMode: 'clinical' | 'xray' | 'glass';
  bpm: number;
  onSelectHotspot: (h: Hotspot) => void;
}) {
  const rigRef = useRef<THREE.Group>(null);
  const beaconRef = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    const dt = Math.min(0.05, delta);
    const t = state.clock.getElapsedTime();
    if (rigRef.current) {
      const targetY = activeHotspot.targetYaw + Math.sin(t * 0.45) * 0.12;
      const targetX = activeHotspot.targetPitch + Math.cos(t * 0.32) * 0.04;
      const damp = 1 - Math.exp(-dt * 4.2);
      rigRef.current.rotation.y += (targetY - rigRef.current.rotation.y) * damp;
      rigRef.current.rotation.x += (targetX - rigRef.current.rotation.x) * damp;
    }
    if (beaconRef.current) {
      const pulse = 1 + Math.sin(t * 5.4) * 0.25;
      beaconRef.current.scale.setScalar(pulse);
    }
  });

  // Matches AnatomicalHeart3D internal normalization (scale * 0.275)
  const heartScale = 3.35;
  const norm = heartScale * 0.275;

  return (
    <group>
      <Float speed={1.15} rotationIntensity={0.04} floatIntensity={0.1}>
        <group ref={rigRef} position={[0, -0.02, 0]}>
          <AnatomicalHeart3D
            visualStyle={visualMode === 'glass' ? 'holographic' : 'clinical'}
            xrayMode={visualMode === 'xray'}
            bpm={bpm}
            beatIntensity={1.18}
            showStenosis={visualMode !== 'glass'}
            showLimaGraft={activeHotspot.id === 'lad' && visualMode === 'clinical'}
            scale={heartScale}
          />

          {/* Interactive 3D Landmark Beacons pinned directly to decoded HuBMAP coordinates */}
          {CARDIAC_HOTSPOTS.map((hs) => {
            const isSelected = hs.id === activeHotspot.id;
            const pos: [number, number, number] = [
              hs.position[0] * norm,
              hs.position[1] * norm,
              hs.position[2] * norm,
            ];
            return (
              <group key={hs.id} position={pos}>
                <mesh
                  ref={isSelected ? beaconRef : undefined}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectHotspot(hs);
                  }}
                >
                  <sphereGeometry args={[isSelected ? 0.055 : 0.036, 18, 18]} />
                  <meshStandardMaterial
                    color={isSelected ? '#ffffff' : hs.color}
                    emissive={hs.color}
                    emissiveIntensity={isSelected ? 2.4 : 1.1}
                  />
                </mesh>
              </group>
            );
          })}
        </group>
      </Float>

      {/* Subtle Diagnostic Pedestal Ring */}
      <mesh position={[0, -1.28, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.92, 0.96, 72]} />
        <meshBasicMaterial color="#92db67" transparent opacity={0.26} />
      </mesh>
    </group>
  );
}

/**
 * Interactive 3D HuBMAP Cardiac Explorer embedded directly inside the Landing Page #anatomy section.
 */
export function AnatomyShowcase3D() {
  const [selected, setSelected] = useState<Hotspot>(CARDIAC_HOTSPOTS[0]);
  const [visualMode, setVisualMode] = useState<'clinical' | 'xray' | 'glass'>('clinical');
  const [bpm, setBpm] = useState(74);
  const { ref: visibilityRef, hasApproached, isVisible } = useViewportVisibility<HTMLDivElement>({
    eager: false,
    mountMargin: '550px 0px',
    activeMargin: '220px 0px',
  });

  return (
    <div ref={visibilityRef} className="anatomy-3d-shell">
      <div className="anatomy-3d-stage">
        <div className="anatomy-3d-top-controls">
          <div className="anatomy-pill-group" role="group" aria-label="Anatomy shading mode">
            {(
              [
                ['clinical', 'Clinical Tissue'],
                ['xray', 'X-Ray Valves'],
                ['glass', 'Crystal'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={visualMode === id ? 'is-active' : ''}
                onClick={() => setVisualMode(id)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="anatomy-pill-group" role="group" aria-label="Heartbeat rhythm">
            {[
              { val: 74, label: '74 BPM' },
              { val: 108, label: '108 BPM' },
              { val: 0, label: 'Arrest' },
            ].map((p) => (
              <button
                key={p.val}
                type="button"
                className={bpm === p.val ? 'is-active' : ''}
                onClick={() => setBpm(p.val)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {hasApproached && (
          <Canvas
            frameloop={isVisible ? 'always' : 'never'}
            camera={{ position: [0, 0.08, 3.55], fov: 36 }}
            dpr={[1, 1.75]}
            gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          >
            <ambientLight intensity={0.5} />
            <directionalLight position={[4, 6, 5]} intensity={2.2} color="#fff7f7" />
            <directionalLight position={[-4, 1, 3]} intensity={1.0} color="#7dd3fc" />
            <pointLight position={[0, -1.5, 2.5]} intensity={1.1} color="#fb7185" />
            <LocalStudioEnvironment intensity={0.95} />
            <ShowcaseHeartRig
              activeHotspot={selected}
              visualMode={visualMode}
              bpm={bpm}
              onSelectHotspot={setSelected}
            />
            <OrbitControls
              enableZoom={false}
              enablePan={false}
              enableDamping
              dampingFactor={0.07}
              maxPolarAngle={Math.PI * 0.75}
              minPolarAngle={Math.PI * 0.25}
            />
          </Canvas>
        )}

        <div className="anatomy-pin-tag anatomy-pin-hud" aria-live="polite">
          <span style={{ background: selected.color }} />
          {selected.short}
        </div>

        {/* Bottom Interactive Vessel Selector Bar */}
        <div className="anatomy-hotspot-bar" role="tablist" aria-label="Cardiac landmarks">
          {CARDIAC_HOTSPOTS.map((hs) => (
            <button
              key={hs.id}
              type="button"
              role="tab"
              aria-selected={selected.id === hs.id}
              className={`anatomy-hotspot-btn ${selected.id === hs.id ? 'is-active' : ''}`}
              onClick={() => setSelected(hs)}
            >
              <i style={{ background: hs.color }} />
              {hs.short}
            </button>
          ))}
        </div>
      </div>

      {/* Live Clinical Note Strip */}
      <div className="anatomy-live-note">
        <div>
          <strong>{selected.label}</strong>
          <p>{selected.note}</p>
        </div>
        <span className="anatomy-meta-badge">HuBMAP Atlas · 43.4k Vertices</span>
      </div>
    </div>
  );
}
