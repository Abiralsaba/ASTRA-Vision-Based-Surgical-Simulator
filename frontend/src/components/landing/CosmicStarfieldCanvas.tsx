import { useEffect, useRef } from 'react';
import { useAstraStore } from '../../store/useAstraStore';

interface Star {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  depth: number;
  phase: number;
  twinkleSpeed: number;
  tint: string;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  life: number;
  maxLife: number;
}

const STAR_TINTS = [
  '224, 242, 254', // starlight ice white
  '125, 211, 252', // electric sky cyan
  '186, 230, 253', // cool arctic blue
  '146, 219, 103', // subtle ASTRA bio-emerald
];

/**
 * Ambient 60 FPS Deep-Space Starfield, Constellation Lines & Shooting-Star Canvas.
 * Runs on lightweight hardware-accelerated 2D Canvas (zero extra WebGL contexts),
 * adapts cleanly to scroll parallax, pointer proximity constellation webs, and reduced-motion.
 */
export function CosmicStarfieldCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reducedMotion = useAstraStore((s) => s.reducedMotion);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      reducedMotion ||
      (typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.75);

    // Offscreen cached deep-space nebula layer — painted once per resize instead of 60x/sec
    const nebulaCanvas = document.createElement('canvas');
    const nebulaCtx = nebulaCanvas.getContext('2d');

    const paintNebulaCache = () => {
      nebulaCanvas.width = Math.max(1, Math.round(width));
      nebulaCanvas.height = Math.max(1, Math.round(height));
      if (!nebulaCtx) return;
      nebulaCtx.clearRect(0, 0, width, height);

      const nebA = nebulaCtx.createRadialGradient(
        width * 0.82,
        height * 0.24,
        10,
        width * 0.82,
        height * 0.24,
        Math.max(width, height) * 0.45
      );
      nebA.addColorStop(0, 'rgba(38, 92, 128, 0.12)');
      nebA.addColorStop(0.55, 'rgba(18, 42, 58, 0.05)');
      nebA.addColorStop(1, 'rgba(7, 11, 15, 0)');
      nebulaCtx.fillStyle = nebA;
      nebulaCtx.fillRect(0, 0, width, height);

      const nebB = nebulaCtx.createRadialGradient(
        width * 0.18,
        height * 0.78,
        10,
        width * 0.18,
        height * 0.78,
        Math.max(width, height) * 0.42
      );
      nebB.addColorStop(0, 'rgba(74, 148, 98, 0.085)');
      nebB.addColorStop(0.55, 'rgba(18, 46, 44, 0.04)');
      nebB.addColorStop(1, 'rgba(7, 11, 15, 0)');
      nebulaCtx.fillStyle = nebB;
      nebulaCtx.fillRect(0, 0, width, height);
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paintNebulaCache();
    };
    resize();

    const starCount = Math.max(64, Math.min(115, Math.floor((width * height) / 15500)));
    const stars: Star[] = Array.from({ length: starCount }, (_, i) => {
      const depth = 0.35 + ((i * 73) % 100) / 150;
      const angle = ((i * 137.5) % 360) * (Math.PI / 180);
      const speed = (5 + depth * 8.5) * (prefersReduced ? 0 : 1); // pixels per second (frame-rate independent)
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.65 + depth * 1.15,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        depth,
        phase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.55 + Math.random() * 1.15,
        tint: STAR_TINTS[i % STAR_TINTS.length],
      };
    });

    // Reusable zero-GC buffers across frames
    const coords = new Float32Array(starCount * 2);
    const bucketNear: number[] = [];
    const bucketMid: number[] = [];
    const bucketFar: number[] = [];

    const pointer = { x: -9999, y: -9999, active: false };
    const onPointerMove = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };
    const onPointerLeave = () => {
      pointer.active = false;
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave);

    let shooter: ShootingStar | null = null;
    let nextShooterAt = performance.now() + 2600;
    let raf = 0;
    let lastTime = performance.now();
    let smoothScrollY = window.__astraScrollY ?? window.scrollY;

    const render = (now: number) => {
      if (document.hidden) {
        lastTime = now;
        if (!prefersReduced) raf = requestAnimationFrame(render);
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      ctx.clearRect(0, 0, width, height);
      const t = now * 0.001;

      // Damped silky scroll parallax locked to Lenis sub-pixel scroll position
      const targetScroll = window.__astraScrollY ?? window.scrollY;
      smoothScrollY += (targetScroll - smoothScrollY) * (1 - Math.exp(-dt * 12));
      const scrollOffset = smoothScrollY * 0.14;

      // Blit pre-cached cosmic nebulae in 1 GPU call
      ctx.drawImage(nebulaCanvas, 0, 0, width, height);

      // Compute parallax-wrapped screen coordinates
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        if (!prefersReduced) {
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          if (s.x < -10) s.x = width + 10;
          else if (s.x > width + 10) s.x = -10;
          if (s.y < -10) s.y = height + 10;
          else if (s.y > height + 10) s.y = -10;
        }
        const py = ((s.y - scrollOffset * s.depth) % height + height) % height;
        coords[i * 2] = s.x;
        coords[i * 2 + 1] = py;
      }

      // Batched Constellation Star-Lines (3 stroke calls total instead of ~220!)
      const linkDist = width < 768 ? 105 : 138;
      const linkDistSq = linkDist * linkDist;
      const nearSq = linkDistSq * 0.25;
      const midSq = linkDistSq * 0.58;
      bucketNear.length = 0;
      bucketMid.length = 0;
      bucketFar.length = 0;

      for (let i = 0; i < stars.length; i++) {
        const ax = coords[i * 2];
        const ay = coords[i * 2 + 1];

        for (let j = i + 1; j < stars.length; j++) {
          const bx = coords[j * 2];
          const dx = ax - bx;
          if (dx > linkDist || dx < -linkDist) continue;
          const by = coords[j * 2 + 1];
          const dy = ay - by;
          if (dy > linkDist || dy < -linkDist) continue;
          const dSq = dx * dx + dy * dy;
          if (dSq < linkDistSq) {
            if (dSq < nearSq) bucketNear.push(ax, ay, bx, by);
            else if (dSq < midSq) bucketMid.push(ax, ay, bx, by);
            else bucketFar.push(ax, ay, bx, by);
          }
        }
      }

      ctx.lineWidth = 0.7;
      const drawBucket = (buf: number[], alpha: number) => {
        if (buf.length === 0) return;
        ctx.strokeStyle = `rgba(148, 206, 232, ${alpha})`;
        ctx.beginPath();
        for (let k = 0; k < buf.length; k += 4) {
          ctx.moveTo(buf[k], buf[k + 1]);
          ctx.lineTo(buf[k + 2], buf[k + 3]);
        }
        ctx.stroke();
      };
      drawBucket(bucketFar, 0.048);
      drawBucket(bucketMid, 0.095);
      drawBucket(bucketNear, 0.145);

      // Subtle interactive cursor constellation filaments
      if (pointer.active) {
        for (let i = 0; i < stars.length; i++) {
          const ax = coords[i * 2];
          const ay = coords[i * 2 + 1];
          const pdx = ax - pointer.x;
          if (pdx > 175 || pdx < -175) continue;
          const pdy = ay - pointer.y;
          if (pdy > 175 || pdy < -175) continue;
          const pDist = Math.hypot(pdx, pdy);
          if (pDist < 175) {
            const pAlpha = (1 - pDist / 175) * 0.28;
            ctx.strokeStyle = `rgba(146, 219, 103, ${pAlpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(ax, ay);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.stroke();
          }
        }
      }

      // Render crisp twinkling stars
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const sx = coords[i * 2];
        const sy = coords[i * 2 + 1];
        const twinkle = prefersReduced
          ? 0.72
          : 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(t * s.twinkleSpeed + s.phase));

        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${s.tint}, ${(twinkle * 0.85).toFixed(3)})`;
        ctx.fill();

        if (s.r > 1.45) {
          ctx.beginPath();
          ctx.arc(sx, sy, s.r * 2.8, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${s.tint}, ${(twinkle * 0.12).toFixed(3)})`;
          ctx.fill();
        }
      }

      // Occasional delicate diagonal shooting star (delta-time scaled for 60Hz/120Hz parity)
      if (!prefersReduced) {
        if (!shooter && now >= nextShooterAt) {
          const startX = width * (0.18 + Math.random() * 0.72);
          const startY = height * (0.05 + Math.random() * 0.35);
          shooter = {
            x: startX,
            y: startY,
            vx: -460 - Math.random() * 260,
            vy: 210 + Math.random() * 145,
            len: 95 + Math.random() * 65,
            life: 0,
            maxLife: 0.78 + Math.random() * 0.34,
          };
          nextShooterAt = now + 5200 + Math.random() * 5400;
        }

        if (shooter) {
          shooter.x += shooter.vx * dt;
          shooter.y += shooter.vy * dt;
          shooter.life += dt;

          const progress = Math.min(1, shooter.life / shooter.maxLife);
          const fade = Math.sin(progress * Math.PI);
          const speedMag = Math.hypot(shooter.vx, shooter.vy);
          const tailX = shooter.x - (shooter.vx / speedMag) * shooter.len;
          const tailY = shooter.y - (shooter.vy / speedMag) * shooter.len;

          const grad = ctx.createLinearGradient(shooter.x, shooter.y, tailX, tailY);
          grad.addColorStop(0, `rgba(224, 242, 254, ${(fade * 0.85).toFixed(3)})`);
          grad.addColorStop(0.35, `rgba(125, 211, 252, ${(fade * 0.45).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(125, 211, 252, 0)');

          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(shooter.x, shooter.y);
          ctx.lineTo(tailX, tailY);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(shooter.x, shooter.y, 1.8, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${(fade * 0.9).toFixed(3)})`;
          ctx.fill();

          if (shooter.life >= shooter.maxLife) {
            shooter = null;
          }
        }
      }

      if (!prefersReduced) {
        raf = requestAnimationFrame(render);
      }
    };

    raf = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [reducedMotion]);

  return <canvas ref={canvasRef} className="cosmic-starfield-canvas" aria-hidden="true" />;
}
