import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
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
  /** 0 -> 1 coronary perfusion recovery glow along distal LAD */
  perfusionPct?: number;
  scale?: number;
}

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
      grad.addColorStop(0, '#7f1d28');
      grad.addColorStop(0.45, '#992632');
      grad.addColorStop(0.75, '#7c1a24');
      grad.addColorStop(1, '#58121a');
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
          rand() > 0.45 ? 'rgba(175, 58, 68, 0.16)' : 'rgba(65, 10, 18, 0.22)';
        ctx.lineWidth = 1.2 + rand() * 2.2;
        ctx.beginPath();
        ctx.moveTo(0, y0);
        ctx.bezierCurveTo(size * 0.33, y0 + 26, size * 0.66, y0 - 18, size, y0 + 14);
        ctx.stroke();

        bctx.strokeStyle = rand() > 0.5 ? 'rgba(215,215,215,0.18)' : 'rgba(55,55,55,0.18)';
        bctx.lineWidth = 1.4;
        bctx.beginPath();
        bctx.moveTo(0, y0);
        bctx.bezierCurveTo(size * 0.33, y0 + 26, size * 0.66, y0 - 18, size, y0 + 14);
        bctx.stroke();
      }

      // Sub-epicardial adipose tissue band along interventricular sulcus
      const fatGrad = ctx.createLinearGradient(size * 0.44, 0, size * 0.58, size);
      fatGrad.addColorStop(0, 'rgba(245, 206, 118, 0.28)');
      fatGrad.addColorStop(0.5, 'rgba(235, 190, 96, 0.36)');
      fatGrad.addColorStop(1, 'rgba(218, 175, 88, 0.14)');
      ctx.fillStyle = fatGrad;
      ctx.fillRect(size * 0.47, 0, size * 0.09, size);

      // Fine epicardial micro-capillaries
      for (let v = 0; v < 36; v++) {
        let vx = rand() * size;
        let vy = rand() * size;
        let ang = rand() * Math.PI * 2;
        ctx.strokeStyle = 'rgba(220, 45, 62, 0.35)';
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

    const bumpMap = new THREE.CanvasTexture(bCanvas);
    bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

    return { map, bumpMap };
  }, []);
}

/**
 * Sculpts an anatomically proportioned conical human ventricular mass with:
 * - Tilted left-anterior-inferior cardiac apex
 * - Distinct anterior & posterior interventricular grooves (sulci)
 * - Anterior right-ventricular bulge and thicker posterolateral left ventricle
 */
function buildSculptedVentriclesGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.185, 64, 48);
  const pos = geo.getAttribute('position');
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const nx = v.x / 0.185;
    const ny = v.y / 0.185;
    const nz = v.z / 0.185;

    // Taper smoothly toward inferior cardiac apex while broadening the superior base
    const apexTaper = ny < 0 ? 1 - Math.pow(-ny, 1.35) * 0.54 : 1 - ny * 0.12;
    let x = v.x * apexTaper * 1.02;
    let y = v.y * 1.32;
    let z = v.z * apexTaper * 0.88;

    // Tilt apex cleanly toward anatomical left (+X on viewer right), anterior (+Z), inferior (-Y)
    if (ny < 0.25) {
      const shift = Math.pow(Math.max(0, 0.25 - ny), 1.25);
      x += shift * 0.068;
      z += shift * 0.022;
    }

    // Anterior right-ventricular anterior convexity (patient right = -X)
    if (nx < 0.05 && nz > 0) {
      const rvFactor = Math.exp(-Math.pow((nx + 0.42) / 0.45, 2)) * Math.max(0, nz);
      z += rvFactor * 0.024;
    }

    // Carve distinct anterior interventricular sulcus where LAD descends
    const sulcusLineX = 0.015 + Math.max(0, -ny) * 0.062;
    const distFromSulcus = Math.abs(x - sulcusLineX);
    if (nz > 0.15 && ny < 0.55) {
      const groove = Math.exp(-Math.pow(distFromSulcus / 0.024, 2)) * Math.max(0, nz);
      z -= groove * 0.016;
    }

    // Flatten diaphragmatic (inferior-posterior) surface subtly
    if (ny < -0.35 && nz < -0.1) {
      z += (-nz) * 0.018;
    }

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * High-detail anatomically structured beating 3D human heart component.
 * Features sculpted ventricles, left & right atria + auricles, aortic arch with 3 branches,
 * bifurcating pulmonary trunk, SVC/IVC, pulmonary veins, full coronary arterial/venous tree,
 * internal valve annuli (X-ray mode), and dual-phase cardiac cycle motion.
 */
export function AnatomicalHeart3D({
  visualStyle = 'clinical',
  xrayMode = false,
  bpm = 72,
  stabilized = false,
  showStenosis = false,
  showLimaGraft = false,
  perfusionPct = 100,
  scale = 1,
}: AnatomicalHeartProps) {
  const ventriclesRef = useRef<THREE.Group>(null);
  const atriaRef = useRef<THREE.Group>(null);
  const aortaRef = useRef<THREE.Mesh>(null);
  const { map, bumpMap } = useMyocardialTextures();

  const geometries = useMemo(() => {
    const ventricles = buildSculptedVentriclesGeometry();

    // 1. Ascending Aorta -> Aortic Arch -> Descending Thoracic Aorta
    const aorta = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.012, 0.11, 0.015),
        new THREE.Vector3(0.028, 0.215, 0.025),
        new THREE.Vector3(0.055, 0.295, 0.005),
        new THREE.Vector3(0.01, 0.345, -0.025),
        new THREE.Vector3(-0.045, 0.315, -0.065),
        new THREE.Vector3(-0.042, 0.14, -0.105),
        new THREE.Vector3(-0.032, -0.14, -0.105),
      ]),
      56,
      0.038,
      20,
      false
    );

    // 3 Supra-aortic Arch Branches (Brachiocephalic, Left Common Carotid, Left Subclavian)
    const brachiocephalic = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.022, 0.328, -0.015),
        new THREE.Vector3(-0.052, 0.395, -0.008),
        new THREE.Vector3(-0.068, 0.445, -0.004),
      ]),
      18,
      0.016,
      12,
      false
    );
    const leftCarotid = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.012, 0.342, -0.024),
        new THREE.Vector3(0.018, 0.415, -0.022),
        new THREE.Vector3(0.022, 0.46, -0.02),
      ]),
      18,
      0.0125,
      12,
      false
    );
    const leftSubclavian = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.045, 0.326, -0.045),
        new THREE.Vector3(0.078, 0.39, -0.05),
        new THREE.Vector3(0.095, 0.44, -0.055),
      ]),
      18,
      0.013,
      12,
      false
    );

    // 2. Pulmonary Trunk bifurcating into Left & Right Pulmonary Arteries
    const pulmonaryTrunk = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.045, 0.085, 0.088),
        new THREE.Vector3(0.005, 0.185, 0.095),
        new THREE.Vector3(0.068, 0.235, 0.052),
      ]),
      32,
      0.033,
      18,
      false
    );
    const leftPA = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.062, 0.232, 0.052),
        new THREE.Vector3(0.145, 0.235, 0.015),
        new THREE.Vector3(0.215, 0.215, -0.015),
      ]),
      22,
      0.024,
      14,
      false
    );
    const rightPA = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.055, 0.228, 0.045),
        new THREE.Vector3(-0.045, 0.225, -0.025),
        new THREE.Vector3(-0.175, 0.215, -0.032),
      ]),
      24,
      0.023,
      14,
      false
    );

    // 3. Superior & Inferior Vena Cava
    const svc = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.115, 0.11, -0.012),
        new THREE.Vector3(-0.125, 0.245, -0.018),
        new THREE.Vector3(-0.135, 0.375, -0.02),
      ]),
      24,
      0.03,
      16,
      false
    );
    const ivc = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.11, -0.04, -0.065),
        new THREE.Vector3(-0.118, -0.175, -0.08),
        new THREE.Vector3(-0.12, -0.255, -0.085),
      ]),
      18,
      0.031,
      16,
      false
    );

    // 4. Epicardial Coronary Arterial Tree hugging the sculpted anterior myocardium
    const lad = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.018, 0.125, 0.128),
        new THREE.Vector3(0.026, 0.055, 0.162),
        new THREE.Vector3(0.045, -0.025, 0.165),
        new THREE.Vector3(0.068, -0.115, 0.145),
        new THREE.Vector3(0.085, -0.195, 0.095),
      ]),
      36,
      0.0085,
      12,
      false
    );
    const ladDiag1 = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.032, 0.025, 0.164),
        new THREE.Vector3(0.095, -0.015, 0.155),
        new THREE.Vector3(0.148, -0.075, 0.112),
      ]),
      20,
      0.0055,
      10,
      false
    );
    const ladDiag2 = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.055, -0.065, 0.158),
        new THREE.Vector3(0.115, -0.105, 0.128),
        new THREE.Vector3(0.145, -0.15, 0.085),
      ]),
      18,
      0.0045,
      10,
      false
    );
    const lcx = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.022, 0.122, 0.122),
        new THREE.Vector3(0.112, 0.095, 0.115),
        new THREE.Vector3(0.175, 0.045, 0.045),
        new THREE.Vector3(0.162, -0.025, -0.065),
      ]),
      28,
      0.0072,
      10,
      false
    );
    const rca = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.02, 0.115, 0.132),
        new THREE.Vector3(-0.105, 0.065, 0.142),
        new THREE.Vector3(-0.152, -0.018, 0.108),
        new THREE.Vector3(-0.132, -0.11, 0.048),
        new THREE.Vector3(-0.055, -0.165, -0.042),
      ]),
      32,
      0.0078,
      12,
      false
    );
    const greatCardiacVein = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.074, -0.17, 0.105),
        new THREE.Vector3(0.058, -0.08, 0.152),
        new THREE.Vector3(0.042, 0.015, 0.166),
        new THREE.Vector3(0.095, 0.088, 0.125),
        new THREE.Vector3(0.155, 0.058, 0.032),
      ]),
      32,
      0.006,
      10,
      false
    );

    // Optional LIMA (Left Internal Mammary Artery) Bypass Graft to mid-LAD
    const limaGraft = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.082, 0.36, -0.035),
        new THREE.Vector3(0.145, 0.24, 0.095),
        new THREE.Vector3(0.125, 0.11, 0.175),
        new THREE.Vector3(0.068, -0.01, 0.18),
        new THREE.Vector3(0.048, -0.038, 0.168),
      ]),
      32,
      0.0072,
      12,
      false
    );

    return {
      ventricles,
      aorta,
      brachiocephalic,
      leftCarotid,
      leftSubclavian,
      pulmonaryTrunk,
      leftPA,
      rightPA,
      svc,
      ivc,
      lad,
      ladDiag1,
      ladDiag2,
      lcx,
      rca,
      greatCardiacVein,
      limaGraft,
    };
  }, []);

  // Physiologically timed dual-phase cardiac cycle
  useFrame((state) => {
    if (bpm <= 0) return;
    const t = state.clock.getElapsedTime();
    const freq = bpm / 60;
    const cycle = (t * freq) % 1;

    const amp = stabilized ? 0.22 : 1.0;

    // P-wave: Atrial systole (~0.08-0.18)
    const atrialPulse = Math.exp(-Math.pow((cycle - 0.12) / 0.045, 2)) * 0.048 * amp;
    // QRS complex: Ventricular systolic squeeze (~0.22-0.38) + subtle apical twist
    const ventSystole = Math.exp(-Math.pow((cycle - 0.28) / 0.062, 2)) * 0.052 * amp;
    // Dicrotic notch / aortic root elastic expansion (~0.32-0.46)
    const aorticPulse = Math.exp(-Math.pow((cycle - 0.34) / 0.075, 2)) * 0.038 * amp;

    if (ventriclesRef.current) {
      ventriclesRef.current.scale.set(
        1 - ventSystole * 0.85,
        1 - ventSystole * 0.45,
        1 - ventSystole * 0.72
      );
      ventriclesRef.current.rotation.y = ventSystole * 0.75;
    }
    if (atriaRef.current) {
      atriaRef.current.scale.setScalar(1 - atrialPulse);
    }
    if (aortaRef.current) {
      aortaRef.current.scale.set(1 + aorticPulse, 1, 1 + aorticPulse);
    }
  });

  const isHolo = visualStyle === 'holographic';
  const translucent = isHolo || xrayMode;
  const perfusionFactor = Math.max(0, Math.min(1, perfusionPct / 100));

  const arteryColor = isHolo ? '#38bdf8' : '#b91c1c';
  const veinColor = isHolo ? '#0284c7' : '#2563eb';
  const paColor = isHolo ? '#2dd4bf' : '#4f46e5';
  const coronaryColor = isHolo
    ? '#00E5FF'
    : perfusionFactor > 0.7
      ? '#ef4444'
      : '#b91c1c';

  return (
    <group scale={scale}>
      {/* ==================== SCULPTED VENTRICLES + CORONARY TREE ==================== */}
      <group ref={ventriclesRef}>
        <mesh geometry={geometries.ventricles} castShadow receiveShadow>
          {isHolo ? (
            <meshPhysicalMaterial
              color="#0ea5e9"
              emissive="#0369a1"
              emissiveIntensity={0.44}
              roughness={0.12}
              metalness={0.18}
              transmission={0.58}
              thickness={1.1}
              ior={1.38}
              clearcoat={1}
              transparent
              opacity={0.84}
            />
          ) : (
            <meshPhysicalMaterial
              map={map}
              bumpMap={bumpMap}
              bumpScale={0.008}
              color="#b5333f"
              roughness={0.24}
              metalness={0.04}
              clearcoat={0.86}
              clearcoatRoughness={0.16}
              transparent={translucent}
              opacity={xrayMode ? 0.36 : 1}
            />
          )}
        </mesh>

        {/* Holographic Inner Structural Wireframe (Hero or X-Ray mode) */}
        {translucent && (
          <mesh geometry={geometries.ventricles} scale={0.96}>
            <meshBasicMaterial
              color={isHolo ? '#00E5FF' : '#38bdf8'}
              wireframe
              transparent
              opacity={isHolo ? 0.14 : 0.1}
            />
          </mesh>
        )}

        {/* Internal Cardiac Valve Annuli (Aortic, Mitral, Tricuspid, Pulmonary — Visible in X-Ray / Holo) */}
        {translucent && (
          <group position={[0, 0.085, 0.01]}>
            {[
              { pos: [0.015, 0.015, 0.015] as [number, number, number], r: 0.026, color: '#F43F5E' }, // Aortic
              { pos: [0.062, -0.015, -0.018] as [number, number, number], r: 0.032, color: '#10B981' }, // Mitral
              { pos: [-0.055, -0.018, 0.02] as [number, number, number], r: 0.034, color: '#38BDF8' }, // Tricuspid
              { pos: [-0.025, 0.032, 0.055] as [number, number, number], r: 0.025, color: '#A78BFA' }, // Pulmonary
            ].map((val, idx) => (
              <mesh key={idx} position={val.pos} rotation={[Math.PI * 0.45, 0.15, 0]}>
                <torusGeometry args={[val.r, 0.0045, 10, 24]} />
                <meshStandardMaterial
                  color={val.color}
                  emissive={val.color}
                  emissiveIntensity={1.5}
                />
              </mesh>
            ))}
          </group>
        )}

        {/* Epicardial Coronary Arterial Tree */}
        <mesh geometry={geometries.lad}>
          <meshStandardMaterial
            color={coronaryColor}
            emissive={isHolo ? '#00E5FF' : perfusionFactor > 0.7 ? '#dc2626' : '#450a0a'}
            emissiveIntensity={isHolo ? 1.5 : 0.35 + perfusionFactor * 0.4}
            roughness={0.22}
          />
        </mesh>
        <mesh geometry={geometries.ladDiag1}>
          <meshStandardMaterial
            color={coronaryColor}
            emissive={isHolo ? '#00E5FF' : '#991b1b'}
            emissiveIntensity={isHolo ? 1.2 : 0.3}
            roughness={0.25}
          />
        </mesh>
        <mesh geometry={geometries.ladDiag2}>
          <meshStandardMaterial
            color={coronaryColor}
            emissive={isHolo ? '#00E5FF' : '#991b1b'}
            emissiveIntensity={isHolo ? 1.1 : 0.25}
            roughness={0.25}
          />
        </mesh>
        <mesh geometry={geometries.lcx}>
          <meshStandardMaterial
            color={coronaryColor}
            emissive={isHolo ? '#14B8A6' : '#991b1b'}
            emissiveIntensity={isHolo ? 1.2 : 0.3}
            roughness={0.24}
          />
        </mesh>
        <mesh geometry={geometries.rca}>
          <meshStandardMaterial
            color={isHolo ? '#10B981' : '#dc2626'}
            emissive={isHolo ? '#10B981' : '#991b1b'}
            emissiveIntensity={isHolo ? 1.3 : 0.3}
            roughness={0.24}
          />
        </mesh>

        {/* Great Cardiac Vein */}
        <mesh geometry={geometries.greatCardiacVein}>
          <meshStandardMaterial
            color={isHolo ? '#38BDF8' : '#1d4ed8'}
            emissive={isHolo ? '#0284c7' : '#1e3a8a'}
            emissiveIntensity={isHolo ? 0.9 : 0.2}
            roughness={0.28}
          />
        </mesh>

        {/* Optional Focal Atherosclerotic Stenosis Plaque on Mid-LAD */}
        {showStenosis && (
          <mesh position={[0.036, 0.015, 0.165]} rotation={[0.1, 0.2, -0.25]}>
            <capsuleGeometry args={[0.0115, 0.022, 8, 16]} />
            <meshStandardMaterial
              color="#eab308"
              emissive="#ca8a04"
              emissiveIntensity={0.6}
              roughness={0.35}
            />
          </mesh>
        )}

        {/* Optional Mobilized LIMA Graft Anastomosed to Mid-LAD */}
        {showLimaGraft && (
          <mesh geometry={geometries.limaGraft}>
            <meshPhysicalMaterial
              color="#ef4444"
              emissive="#dc2626"
              emissiveIntensity={0.45 + perfusionFactor * 0.45}
              roughness={0.2}
              clearcoat={0.85}
            />
          </mesh>
        )}
      </group>

      {/* ==================== RIGHT & LEFT ATRIA + AURICLES ==================== */}
      <group ref={atriaRef}>
        {/* Right Atrium & Pectinate Auricle */}
        <mesh position={[-0.115, 0.088, 0.02]} scale={[0.92, 0.98, 0.92]}>
          <sphereGeometry args={[0.095, 32, 24]} />
          <meshPhysicalMaterial
            color={isHolo ? '#14b8a6' : '#881b2c'}
            emissive={isHolo ? '#0f766e' : '#3b0712'}
            emissiveIntensity={isHolo ? 0.38 : 0.15}
            roughness={0.22}
            clearcoat={0.85}
            transparent={translucent}
            opacity={isHolo ? 0.82 : xrayMode ? 0.38 : 1}
          />
        </mesh>
        {/* Right Auricular Appendage overlapping aortic root */}
        <mesh position={[-0.068, 0.132, 0.095]} rotation={[0.2, 0.4, -0.45]} scale={[1.35, 0.65, 0.72]}>
          <sphereGeometry args={[0.044, 20, 16]} />
          <meshPhysicalMaterial
            color={isHolo ? '#2dd4bf' : '#9f1239'}
            roughness={0.24}
            clearcoat={0.85}
            transparent={translucent}
            opacity={isHolo ? 0.8 : xrayMode ? 0.4 : 1}
          />
        </mesh>

        {/* Left Atrium (Posterior-Superior) & Left Auricle */}
        <mesh position={[0.075, 0.125, -0.055]} scale={[1.1, 0.88, 0.88]}>
          <sphereGeometry args={[0.088, 28, 22]} />
          <meshPhysicalMaterial
            color={isHolo ? '#0284c7' : '#991b2e'}
            emissive={isHolo ? '#0369a1' : '#3b0712'}
            emissiveIntensity={isHolo ? 0.35 : 0.15}
            roughness={0.22}
            clearcoat={0.85}
            transparent={translucent}
            opacity={isHolo ? 0.82 : xrayMode ? 0.38 : 1}
          />
        </mesh>
        <mesh position={[0.128, 0.128, 0.042]} rotation={[0.1, -0.3, 0.35]} scale={[1.2, 0.62, 0.68]}>
          <sphereGeometry args={[0.038, 18, 14]} />
          <meshPhysicalMaterial
            color={isHolo ? '#38bdf8' : '#a82235'}
            roughness={0.25}
            clearcoat={0.85}
            transparent={translucent}
            opacity={isHolo ? 0.8 : xrayMode ? 0.4 : 1}
          />
        </mesh>
      </group>

      {/* ==================== GREAT VESSELS ==================== */}
      <group>
        {/* Aorta + 3 Supra-Aortic Arch Branches */}
        <mesh ref={aortaRef} geometry={geometries.aorta} castShadow>
          <meshPhysicalMaterial
            color={arteryColor}
            emissive={isHolo ? '#0284c7' : '#450a0a'}
            emissiveIntensity={isHolo ? 0.45 : 0.2}
            roughness={0.18}
            clearcoat={0.9}
            transparent={isHolo}
            opacity={isHolo ? 0.9 : 1}
          />
        </mesh>
        {[geometries.brachiocephalic, geometries.leftCarotid, geometries.leftSubclavian].map((g, i) => (
          <mesh key={i} geometry={g}>
            <meshPhysicalMaterial
              color={arteryColor}
              emissive={isHolo ? '#0284c7' : '#450a0a'}
              emissiveIntensity={isHolo ? 0.4 : 0.18}
              roughness={0.2}
              clearcoat={0.9}
              transparent={isHolo}
              opacity={isHolo ? 0.88 : 1}
            />
          </mesh>
        ))}

        {/* Pulmonary Trunk + Left & Right Pulmonary Arteries */}
        {[geometries.pulmonaryTrunk, geometries.leftPA, geometries.rightPA].map((g, i) => (
          <mesh key={i} geometry={g}>
            <meshPhysicalMaterial
              color={paColor}
              emissive={isHolo ? '#0d9488' : '#1e1b4b'}
              emissiveIntensity={isHolo ? 0.4 : 0.22}
              roughness={0.22}
              clearcoat={0.85}
              transparent={isHolo}
              opacity={isHolo ? 0.86 : 1}
            />
          </mesh>
        ))}

        {/* Superior & Inferior Vena Cava */}
        {[geometries.svc, geometries.ivc].map((g, i) => (
          <mesh key={i} geometry={g}>
            <meshPhysicalMaterial
              color={veinColor}
              emissive={isHolo ? '#0369a1' : '#172554'}
              emissiveIntensity={isHolo ? 0.38 : 0.2}
              roughness={0.22}
              clearcoat={0.82}
              transparent={isHolo}
              opacity={isHolo ? 0.86 : 1}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}
