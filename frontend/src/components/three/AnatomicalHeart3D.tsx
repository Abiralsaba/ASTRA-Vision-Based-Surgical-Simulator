import { Component, Suspense, useMemo, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

export interface AnatomicalHeartProps {
  visualStyle?: 'clinical' | 'holographic';
  xrayMode?: boolean;
  bpm?: number;
  /** Reduces systolic excursion locally (e.g. off-pump epicardial stabilizer active) */
  stabilized?: boolean;
  /** Highlights mid-LAD stenotic plaque target segment for CABG */
  showStenosis?: boolean;
  /** Displays mobilized LIMA bypass graft anastomosed to LAD */
  showLimaGraft?: boolean;
  /** 0 -> 100 coronary perfusion recovery glow along epicardial vasculature */
  perfusionPct?: number;
  /** Multiplier for systolic pumping amplitude (default 1.0; use 1.5–1.8 for hero showcase) */
  beatIntensity?: number;
  scale?: number;
}

const HUBMAP_MODEL_PATH = '/models/cardiac-hero.glb';
/** Normalizes the ~2.07-unit HuBMAP GLB into ASTRA's ~0.56-unit surgical coordinate frame */
export const HUBMAP_HEART_NORM_SCALE = 0.275;

/**
 * Generates procedural wet myocardial muscle-fiber diffuse & bump maps
 * with sub-epicardial adipose sulci and fine branching microvascular capillaries.
 */
function useMyocardialTextures() {
  return useMemo(() => {
    const size = 512;
    const cCanvas = document.createElement('canvas');
    cCanvas.width = size;
    cCanvas.height = size;
    const ctx = cCanvas.getContext('2d');

    const bCanvas = document.createElement('canvas');
    bCanvas.width = size;
    bCanvas.height = size;
    const bctx = bCanvas.getContext('2d');

    if (ctx && bctx) {
      const grad = ctx.createLinearGradient(0, 0, size, size);
      grad.addColorStop(0, '#821c27');
      grad.addColorStop(0.45, '#9d2532');
      grad.addColorStop(0.75, '#7e1a25');
      grad.addColorStop(1, '#5a121b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      bctx.fillStyle = '#808080';
      bctx.fillRect(0, 0, size, size);

      let seed = 4201;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };

      // Helical striated myocardial muscle fiber bundles
      for (let i = 0; i < 420; i++) {
        const y0 = rand() * size;
        ctx.strokeStyle =
          rand() > 0.45 ? 'rgba(182, 62, 74, 0.16)' : 'rgba(65, 10, 18, 0.22)';
        ctx.lineWidth = 1.2 + rand() * 2.1;
        ctx.beginPath();
        ctx.moveTo(0, y0);
        ctx.bezierCurveTo(size * 0.33, y0 + 26, size * 0.66, y0 - 18, size, y0 + 14);
        ctx.stroke();

        bctx.strokeStyle = rand() > 0.5 ? 'rgba(218,218,218,0.19)' : 'rgba(55,55,55,0.19)';
        bctx.lineWidth = 1.4;
        bctx.beginPath();
        bctx.moveTo(0, y0);
        bctx.bezierCurveTo(size * 0.33, y0 + 26, size * 0.66, y0 - 18, size, y0 + 14);
        bctx.stroke();
      }

      // Subtle sub-epicardial adipose streaks
      for (let f = 0; f < 10; f++) {
        const x0 = rand() * size;
        const fGrad = ctx.createLinearGradient(x0, 0, x0 + 38, size);
        fGrad.addColorStop(0, 'rgba(242, 200, 112, 0.14)');
        fGrad.addColorStop(0.5, 'rgba(232, 186, 94, 0.22)');
        fGrad.addColorStop(1, 'rgba(215, 170, 82, 0.08)');
        ctx.fillStyle = fGrad;
        ctx.fillRect(x0, 0, 18 + rand() * 22, size);
      }

      // Fine epicardial micro-capillaries
      for (let v = 0; v < 42; v++) {
        let vx = rand() * size;
        let vy = rand() * size;
        let ang = rand() * Math.PI * 2;
        ctx.strokeStyle = 'rgba(224, 48, 66, 0.34)';
        ctx.lineWidth = 0.8 + rand() * 1.1;
        ctx.beginPath();
        ctx.moveTo(vx, vy);
        for (let s = 0; s < 14; s++) {
          ang += (rand() - 0.5) * 0.7;
          vx += Math.cos(ang) * 12;
          vy += Math.sin(ang) * 12;
          ctx.lineTo(vx, vy);
        }
        ctx.stroke();
      }
    }

    const map = new THREE.CanvasTexture(cCanvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(2, 2);

    const bumpMap = new THREE.CanvasTexture(bCanvas);
    bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(2, 2);

    return { map, bumpMap };
  }, []);
}

/**
 * Generates smooth cylindrical-spherical UV coordinates on a cloned HuBMAP mesh
 * (whose original glTF stores POSITION + NORMAL without UVs) so procedural wet
 * myocardial fiber diffuse & bump textures wrap cleanly across the real heart geometry.
 */
function cloneWithSphericalUVs(srcGeo: THREE.BufferGeometry): THREE.BufferGeometry {
  const geo = srcGeo.clone();
  const pos = geo.getAttribute('position');
  if (!pos) return geo;

  geo.computeBoundingBox();
  const box = geo.boundingBox ?? new THREE.Box3();
  const center = new THREE.Vector3();
  box.getCenter(center);
  const yMin = box.min.y;
  const ySpan = Math.max(0.001, box.max.y - box.min.y);

  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) - center.x;
    const y = pos.getY(i);
    const z = pos.getZ(i) - center.z;
    const u = Math.atan2(x, z) / (Math.PI * 2) + 0.5;
    const v = (y - yMin) / ySpan;
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (!geo.getAttribute('normal')) {
    geo.computeVertexNormals();
  }
  return geo;
}

class HeartErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

/**
 * Real HuBMAP Human Reference Atlas 3D Heart renderer (Female v1.3, CC-BY-4.0)
 * featuring 43,450 medically segmented vertices across `chambers`, `vessels`, and `coronaries`.
 */
function HuBMAPHeartMesh({
  visualStyle = 'clinical',
  xrayMode = false,
  bpm = 72,
  stabilized = false,
  showStenosis = false,
  showLimaGraft = false,
  perfusionPct = 100,
  beatIntensity = 1,
  scale = 1,
}: AnatomicalHeartProps) {
  // useDraco=false, useMeshopt=true uses three-stdlib's bundled local MeshoptDecoder (zero external CDN fetches)
  const gltf = useGLTF(HUBMAP_MODEL_PATH, false, true);
  const { map, bumpMap } = useMyocardialTextures();

  const chambersGroupRef = useRef<THREE.Group>(null);
  const vesselsGroupRef = useRef<THREE.Group>(null);
  const coronaryMatRef = useRef<THREE.MeshPhysicalMaterial>(null);

  const { chambersGeo, vesselsGeo, coronariesGeo, limaGraftGeo } = useMemo(() => {
    const nodes = gltf.nodes as Record<string, THREE.Object3D>;
    const rawChambers = (nodes.chambers as THREE.Mesh | undefined)?.geometry;
    const rawVessels = (nodes.vessels as THREE.Mesh | undefined)?.geometry;
    const rawCoronaries = (nodes.coronaries as THREE.Mesh | undefined)?.geometry;

    // Mobilized LIMA bypass graft descending from left subclavian/chest wall into HuBMAP mid-LAD
    const lima = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.45, 0.95, -0.08),
        new THREE.Vector3(0.48, 0.45, 0.36),
        new THREE.Vector3(0.24, 0.05, 0.54),
        new THREE.Vector3(-0.015, -0.26, 0.575),
      ]),
      32,
      0.026,
      12,
      false
    );

    return {
      chambersGeo: rawChambers ? cloneWithSphericalUVs(rawChambers) : null,
      vesselsGeo: rawVessels ? rawVessels.clone() : null,
      coronariesGeo: rawCoronaries ? rawCoronaries.clone() : null,
      limaGraftGeo: lima,
    };
  }, [gltf.nodes]);

  // Physiologically timed dual-phase lub-dub cardiac cycle applied to real HuBMAP anatomy
  useFrame((state) => {
    if (bpm <= 0) return;
    const t = state.clock.getElapsedTime();
    const freq = bpm / 60;
    const cycle = (t * freq) % 1;
    const amp = (stabilized ? 0.18 : 1.0) * beatIntensity;

    // Lub: rapid atrial-ventricular pre-stretch + powerful QRS systolic contraction & apical twist
    const preFill = Math.exp(-Math.pow((cycle - 0.12) / 0.045, 2)) * 0.022 * amp;
    const ventSystole = Math.exp(-Math.pow((cycle - 0.25) / 0.055, 2)) * 0.068 * amp;
    // Dub: dicrotic rebound & early diastolic elastic expansion
    const dubBounce = Math.exp(-Math.pow((cycle - 0.43) / 0.065, 2)) * 0.032 * amp;
    // Post-QRS aortic Windkessel arterial pulse wave
    const aorticPulse = Math.exp(-Math.pow((cycle - 0.31) / 0.068, 2)) * 0.052 * amp;

    const expansion = preFill + dubBounce - ventSystole;

    if (chambersGroupRef.current) {
      chambersGroupRef.current.scale.set(
        1 + expansion * 0.95,
        1 + expansion * 0.58,
        1 + expansion * 0.88
      );
      chambersGroupRef.current.rotation.y = ventSystole * 0.72;
      chambersGroupRef.current.rotation.z = -ventSystole * 0.22;
    }
    if (vesselsGroupRef.current) {
      vesselsGroupRef.current.scale.set(
        1 + aorticPulse * 0.92,
        1 + aorticPulse * 0.34,
        1 + aorticPulse * 0.92
      );
    }
    if (coronaryMatRef.current) {
      const baseGlow = visualStyle === 'holographic' ? 0.58 : xrayMode ? 0.85 : 0.28 + (perfusionPct / 100) * 0.42;
      coronaryMatRef.current.emissiveIntensity = baseGlow + aorticPulse * 9.5;
    }
  });

  const isHolo = visualStyle === 'holographic';
  const translucent = isHolo || xrayMode;
  const perfusion = Math.max(0, Math.min(1, perfusionPct / 100));

  if (!chambersGeo || !vesselsGeo || !coronariesGeo) {
    return (
      <ProceduralHeartFallback
        visualStyle={visualStyle}
        xrayMode={xrayMode}
        bpm={bpm}
        stabilized={stabilized}
        scale={scale}
      />
    );
  }

  return (
    <group scale={scale * HUBMAP_HEART_NORM_SCALE}>
      {/* ==================== REAL HuBMAP CHAMBERS + LOCKED EPICARDIAL CORONARIES ==================== */}
      <group ref={chambersGroupRef}>
        <mesh args={[chambersGeo]} castShadow receiveShadow>
          {isHolo ? (
            <meshPhysicalMaterial
              color="#9bc4e8"
              emissive="#073452"
              emissiveIntensity={0.32}
              roughness={0.08}
              metalness={0.04}
              transmission={0.84}
              thickness={1.7}
              ior={1.44}
              attenuationColor="#0a3a66"
              attenuationDistance={1.35}
              clearcoat={1}
              clearcoatRoughness={0.05}
              transparent
              opacity={0.94}
            />
          ) : xrayMode ? (
            <meshPhysicalMaterial
              color="#38bdf8"
              emissive="#0369a1"
              emissiveIntensity={0.28}
              roughness={0.18}
              metalness={0.06}
              clearcoat={0.9}
              transparent
              opacity={0.24}
              depthWrite={false}
            />
          ) : (
            <meshPhysicalMaterial
              map={map}
              bumpMap={bumpMap}
              bumpScale={0.022}
              color="#ad2b38"
              roughness={0.23}
              metalness={0.03}
              clearcoat={0.9}
              clearcoatRoughness={0.14}
              sheen={0.45}
              sheenRoughness={0.45}
              sheenColor="#f43f5e"
            />
          )}
        </mesh>

        {/* Subtle Diagnostic Wireframe Overlay in X-Ray mode */}
        {xrayMode && !isHolo && (
          <mesh args={[chambersGeo]} scale={0.985}>
            <meshBasicMaterial color="#38bdf8" wireframe transparent opacity={0.08} />
          </mesh>
        )}

        {/* Internal Cardiac Valve Annuli (Aortic, Mitral, Tricuspid, Pulmonary) aligned to HuBMAP valve plane */}
        {translucent && (
          <group position={[0.04, 0.06, 0.02]}>
            {[
              { pos: [-0.04, 0.08, 0.04] as [number, number, number], r: 0.105, color: '#F43F5E' }, // Aortic
              { pos: [0.22, -0.04, -0.06] as [number, number, number], r: 0.135, color: '#10B981' }, // Mitral
              { pos: [-0.22, -0.08, 0.08] as [number, number, number], r: 0.145, color: '#38BDF8' }, // Tricuspid
              { pos: [-0.14, 0.14, 0.22] as [number, number, number], r: 0.1, color: '#A78BFA' }, // Pulmonary
            ].map((val, idx) => (
              <mesh key={idx} position={val.pos} rotation={[Math.PI * 0.45, 0.18, 0]}>
                <torusGeometry args={[val.r, 0.018, 12, 28]} />
                <meshStandardMaterial
                  color={val.color}
                  emissive={val.color}
                  emissiveIntensity={isHolo ? 0.9 : 1.6}
                  transparent={isHolo}
                  opacity={isHolo ? 0.45 : 0.95}
                />
              </mesh>
            ))}
          </group>
        )}

        {/* REAL HuBMAP 17,100-Vertex Epicardial Coronary Arterial & Venous Tree */}
        <mesh args={[coronariesGeo]} castShadow>
          {isHolo ? (
            <meshPhysicalMaterial
              ref={coronaryMatRef}
              color="#e0f2fe"
              emissive="#38bdf8"
              emissiveIntensity={0.58}
              roughness={0.14}
              metalness={0.22}
              clearcoat={1}
            />
          ) : (
            <meshPhysicalMaterial
              ref={coronaryMatRef}
              color={perfusion > 0.7 ? '#ef4444' : '#991b1b'}
              emissive={perfusion > 0.7 ? '#dc2626' : '#450a0a'}
              emissiveIntensity={xrayMode ? 0.85 : 0.28 + perfusion * 0.42}
              roughness={0.2}
              clearcoat={0.92}
            />
          )}
        </mesh>

        {/* Optional Focal Mid-LAD Atherosclerotic Stenosis Plaque on exact HuBMAP LAD surface */}
        {showStenosis && (
          <mesh position={[-0.015, -0.255, 0.568]} rotation={[0.15, 0.22, -0.18]}>
            <capsuleGeometry args={[0.042, 0.085, 10, 18]} />
            <meshStandardMaterial
              color="#eab308"
              emissive="#ca8a04"
              emissiveIntensity={0.65}
              roughness={0.32}
            />
          </mesh>
        )}

        {/* Optional Mobilized LIMA Bypass Graft Anastomosed to HuBMAP Mid-LAD */}
        {showLimaGraft && (
          <mesh geometry={limaGraftGeo}>
            <meshPhysicalMaterial
              color="#ef4444"
              emissive="#dc2626"
              emissiveIntensity={0.45 + perfusion * 0.45}
              roughness={0.2}
              clearcoat={0.9}
            />
          </mesh>
        )}
      </group>

      {/* ==================== REAL HuBMAP GREAT VESSELS (Aorta, Arch Branches, PA, SVC/IVC) ==================== */}
      <group ref={vesselsGroupRef}>
        <mesh args={[vesselsGeo]} castShadow receiveShadow>
          {isHolo ? (
            <meshPhysicalMaterial
              color="#dbeafe"
              emissive="#0c4a6e"
              emissiveIntensity={0.25}
              roughness={0.09}
              metalness={0.06}
              transmission={0.8}
              thickness={1.25}
              ior={1.4}
              attenuationColor="#1e3a5f"
              attenuationDistance={1.8}
              clearcoat={1}
              clearcoatRoughness={0.05}
              transparent
              opacity={0.9}
            />
          ) : xrayMode ? (
            <meshPhysicalMaterial
              color="#fb7185"
              emissive="#9f1239"
              emissiveIntensity={0.45}
              roughness={0.2}
              clearcoat={0.9}
              transparent
              opacity={0.78}
            />
          ) : (
            <meshPhysicalMaterial
              color="#b52a3b"
              emissive="#3f0812"
              emissiveIntensity={0.18}
              roughness={0.21}
              metalness={0.04}
              clearcoat={0.92}
              clearcoatRoughness={0.14}
              sheen={0.35}
              sheenColor="#fda4af"
            />
          )}
        </mesh>
      </group>
    </group>
  );
}

/**
 * Lightweight instant fallback while cardiac-hero.glb decodes (~25 ms) or if offline/unavailable.
 */
function ProceduralHeartFallback({
  visualStyle = 'clinical',
  xrayMode = false,
  bpm = 72,
  stabilized = false,
  scale = 1,
}: AnatomicalHeartProps) {
  const ref = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (!ref.current || bpm <= 0) return;
    const cycle = (state.clock.getElapsedTime() * (bpm / 60)) % 1;
    const beat = Math.exp(-Math.pow((cycle - 0.26) / 0.06, 2)) * 0.04 * (stabilized ? 0.2 : 1);
    ref.current.scale.setScalar(1 - beat);
  });

  const isHolo = visualStyle === 'holographic';
  return (
    <group scale={scale}>
      <group ref={ref}>
        <mesh position={[0.04, -0.06, 0]} scale={[0.92, 1.28, 0.82]} rotation={[0, 0, -0.18]}>
          <sphereGeometry args={[0.18, 36, 28]} />
          <meshPhysicalMaterial
            color={isHolo ? '#7dd3fc' : '#a62634'}
            roughness={isHolo ? 0.12 : 0.24}
            clearcoat={0.95}
            transparent={isHolo || xrayMode}
            opacity={isHolo ? 0.72 : xrayMode ? 0.3 : 1}
          />
        </mesh>
      </group>
    </group>
  );
}

/**
 * High-detail beating 3D human heart powered by the real HuBMAP Human Reference Atlas
 * (Female v1.3 Heart + Blood Vasculature, CC-BY-4.0) with wet clinical PBR & crystal glass styles.
 */
export function AnatomicalHeart3D(props: AnatomicalHeartProps) {
  const fallback = <ProceduralHeartFallback {...props} />;
  return (
    <HeartErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <HuBMAPHeartMesh {...props} />
      </Suspense>
    </HeartErrorBoundary>
  );
}

useGLTF.preload(HUBMAP_MODEL_PATH, false, true);
