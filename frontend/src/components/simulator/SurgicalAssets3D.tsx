import { useMemo } from 'react';
import * as THREE from 'three';
import type { SurgicalInstrumentType } from '@astra/vision-engine';

/**
 * Generates original procedural vascularized wet soft-tissue diffuse & bump textures
 * on an offscreen HTMLCanvasElement (zero external copyrighted textures).
 */
export function useProceduralTissueTextures() {
  return useMemo(() => {
    const size = 512;
    const colorCanvas = document.createElement('canvas');
    colorCanvas.width = size;
    colorCanvas.height = size;
    const ctx = colorCanvas.getContext('2d');

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = size;
    bumpCanvas.height = size;
    const bctx = bumpCanvas.getContext('2d');

    if (ctx && bctx) {
      // Base organic parenchymal gradient
      const grad = ctx.createRadialGradient(size * 0.5, size * 0.45, 30, size * 0.5, size * 0.5, size * 0.65);
      grad.addColorStop(0, '#c6786b');
      grad.addColorStop(0.55, '#a8584d');
      grad.addColorStop(1, '#7c362e');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      bctx.fillStyle = '#808080';
      bctx.fillRect(0, 0, size, size);

      // Deterministic pseudo-random mottling & lobular surface relief
      let seed = 1337;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };

      for (let i = 0; i < 420; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const r = 8 + rand() * 34;
        ctx.fillStyle = rand() > 0.5 ? 'rgba(225, 165, 148, 0.08)' : 'rgba(92, 26, 24, 0.1)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();

        const bShade = rand() > 0.5 ? 'rgba(210,210,210,0.14)' : 'rgba(60,60,60,0.14)';
        bctx.fillStyle = bShade;
        bctx.beginPath();
        bctx.arc(x, y, r * 0.85, 0, Math.PI * 2);
        bctx.fill();
      }

      // Fine branching microvascular capillary filaments
      for (let v = 0; v < 26; v++) {
        let vx = rand() * size;
        let vy = rand() * size;
        let angle = rand() * Math.PI * 2;
        ctx.strokeStyle = v % 3 === 0 ? 'rgba(128, 22, 28, 0.42)' : 'rgba(155, 34, 42, 0.28)';
        ctx.lineWidth = 0.8 + rand() * 1.4;
        ctx.beginPath();
        ctx.moveTo(vx, vy);
        for (let step = 0; step < 18; step++) {
          angle += (rand() - 0.5) * 0.65;
          vx += Math.cos(angle) * 14;
          vy += Math.sin(angle) * 14;
          ctx.lineTo(vx, vy);
        }
        ctx.stroke();
      }
    }

    const map = new THREE.CanvasTexture(colorCanvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;

    const bumpMap = new THREE.CanvasTexture(bumpCanvas);
    bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

    return { map, bumpMap };
  }, []);
}

/**
 * High-craft procedural surgical instrument mesh (Forceps, Scalpel, Scissors, Needle Holder, Probe)
 * with articulated jaw openness, wrist roll, and armed-action glow ring.
 */
export function SurgicalInstrumentMesh({
  type,
  jawOpen = 0.7,
  actionActive = false,
  accentColor = '#00E5FF',
  scale = 1,
}: {
  type: SurgicalInstrumentType;
  jawOpen?: number;
  actionActive?: boolean;
  accentColor?: string;
  scale?: number;
}) {
  const halfAngle = 0.06 + jawOpen * 0.38;

  return (
    <group scale={scale}>
      {/* Brushed Titanium Shaft */}
      <mesh position={[0, 0.09, 0]}>
        <cylinderGeometry args={[0.008, 0.01, 0.18, 16]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.18} />
      </mesh>

      {/* Dark Carbon Proximal Sleeve */}
      <mesh position={[0, 0.21, 0]}>
        <cylinderGeometry args={[0.0115, 0.0115, 0.1, 16]} />
        <meshStandardMaterial color="#1e293b" metalness={0.55} roughness={0.38} />
      </mesh>

      {/* Status LED Collar Ring */}
      <mesh position={[0, 0.01, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 0.016, 18]} />
        <meshStandardMaterial
          color={actionActive ? '#10B981' : accentColor}
          emissive={actionActive ? '#10B981' : accentColor}
          emissiveIntensity={actionActive ? 1.4 : 0.45}
          metalness={0.35}
          roughness={0.25}
        />
      </mesh>

      {/* Articulated Clevis Hinge */}
      <mesh position={[0, -0.006, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.009, 0.009, 0.018, 14]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.2} />
      </mesh>

      {/* Tool-Specific Distal End Effector */}
      {type === 'scalpel' ? (
        <group position={[0, -0.03, 0]}>
          <mesh rotation={[0, 0, Math.PI]}>
            <coneGeometry args={[0.012, 0.048, 4]} />
            <meshStandardMaterial
              color="#f8fafc"
              emissive={actionActive ? '#10B981' : '#000000'}
              emissiveIntensity={actionActive ? 0.55 : 0}
              metalness={0.98}
              roughness={0.08}
            />
          </mesh>
        </group>
      ) : type === 'probe' ? (
        <group position={[0, -0.032, 0]}>
          <mesh>
            <cylinderGeometry args={[0.0025, 0.006, 0.055, 12]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.95} roughness={0.12} />
          </mesh>
          <mesh position={[0, -0.028, 0]}>
            <sphereGeometry args={[0.0065, 14, 14]} />
            <meshStandardMaterial
              color="#ffffff"
              emissive={actionActive ? '#10B981' : '#00E5FF'}
              emissiveIntensity={1.6}
            />
          </mesh>
        </group>
      ) : type === 'needle_holder' ? (
        <group position={[0, -0.012, 0]}>
          <mesh position={[-0.005, -0.018, 0]} rotation={[0, 0, -halfAngle * 0.6]}>
            <boxGeometry args={[0.006, 0.036, 0.008]} />
            <meshStandardMaterial color="#64748b" metalness={0.88} roughness={0.22} />
          </mesh>
          <mesh position={[0.005, -0.018, 0]} rotation={[0, 0, halfAngle * 0.6]}>
            <boxGeometry args={[0.006, 0.036, 0.008]} />
            <meshStandardMaterial color="#64748b" metalness={0.88} roughness={0.22} />
          </mesh>
          {/* Curved Suture Needle held in jaws */}
          <mesh position={[0.006, -0.032, 0.005]} rotation={[Math.PI * 0.15, 0.3, Math.PI * 0.6]}>
            <torusGeometry args={[0.022, 0.0018, 10, 24, Math.PI * 1.1]} />
            <meshStandardMaterial color="#f8fafc" metalness={0.98} roughness={0.08} />
          </mesh>
        </group>
      ) : (
        /* Forceps & Scissors articulated dual jaws */
        <group position={[0, -0.012, 0]}>
          <mesh position={[-0.004, -0.022, 0]} rotation={[0, 0, -halfAngle]}>
            <boxGeometry args={[type === 'scissors' ? 0.0035 : 0.0055, 0.044, 0.007]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.95} roughness={0.14} />
          </mesh>
          <mesh position={[0.004, -0.022, 0]} rotation={[0, 0, halfAngle]}>
            <boxGeometry args={[type === 'scissors' ? 0.0035 : 0.0055, 0.044, 0.007]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.95} roughness={0.14} />
          </mesh>
        </group>
      )}
    </group>
  );
}
