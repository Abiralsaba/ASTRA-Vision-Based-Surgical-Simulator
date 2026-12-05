(() => {
  const screen = document.getElementById('astra-startup');
  const canvas = document.getElementById('startup-scene');
  if (!screen || !canvas) return;

  const retry = screen.querySelector('.startup-retry');
  const statusEl = screen.querySelector('.startup-status');
  const progressFill = document.getElementById('startup-progress-fill');
  const percentEl = document.getElementById('startup-percent');
  if (retry) retry.addEventListener('click', () => location.reload());

  let targetProgress = 0.24;
  let displayProgress = 0.04;
  let finishing = false;
  let finishCallback = null;
  let reached100At = 0;

  window.__astraSetProgressTarget = (val) => {
    targetProgress = Math.max(targetProgress, Math.min(1, Number(val) || 0));
  };

  window.__astraFinishLoader = (cb) => {
    targetProgress = 1;
    finishing = true;
    finishCallback = typeof cb === 'function' ? cb : null;
    if (statusEl) statusEl.textContent = 'Operating suite ready.';
  };

  const statusSteps = [
    'Preparing sterile 3D operating suite…',
    'Calibrating micro-surgical scissors…',
    'Awakening 3D cardiac anatomy…',
  ];
  let statusIdx = 0;
  const statusTimer = window.setInterval(() => {
    if (!statusEl || finishing || screen.classList.contains('is-leaving')) return;
    statusIdx = (statusIdx + 1) % statusSteps.length;
    statusEl.textContent = statusSteps[statusIdx];
  }, 620);

  const slowStartup = window.setTimeout(() => {
    if (!screen.isConnected || screen.classList.contains('is-leaving')) return;
    if (statusEl) statusEl.textContent = 'ASTRA is taking longer than expected.';
    if (retry) retry.hidden = false;
  }, 12000);

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let width = 560;
  let height = 340;
  let frame = 0;
  let stopped = false;

  // Ambient stars & floating mini crosses
  const stars = Array.from({ length: 42 }, (_, i) => ({
    x: ((i * 83 + 17) % 100) / 100,
    y: ((i * 59 + 23) % 100) / 100,
    r: 0.7 + ((i * 37) % 14) / 10,
    phase: i * 0.7,
    isCross: i % 9 === 0,
  }));

  // Dynamic snip sparks & floating mini hearts popped on every scissor close
  const sparks = [];
  let lastSnipCycle = -1;

  function spawnSnipBurst(x, y) {
    for (let i = 0; i < 14; i++) {
      const ang = -Math.PI + (Math.PI * 2 * i) / 14 + (Math.random() - 0.5) * 0.35;
      const spd = 1.4 + Math.random() * 2.8;
      sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.9,
        life: 0,
        maxLife: 28 + Math.random() * 18,
        size: 1.8 + Math.random() * 2.4,
        kind: i % 4 === 0 ? 'heart' : i % 3 === 0 ? 'star' : 'dot',
        color: i % 2 === 0 ? '#92db67' : i % 3 === 0 ? '#38bdf8' : '#f9a8d4',
      });
    }
  }

  function drawMiniHeart(cx, cy, size, color, alpha) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(size / 10, size / 10);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 3);
    ctx.bezierCurveTo(-5, -3, -10, 2, 0, 10);
    ctx.bezierCurveTo(10, 2, 5, -3, 0, 3);
    ctx.fill();
    ctx.restore();
  }

  function drawFourPointStar(cx, cy, r, color, alpha) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const rad = i % 2 === 0 ? r : r * 0.35;
      const a = (i * Math.PI) / 4;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function roundedRect(x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function drawScissors(cx, cy, openRad, scale) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.rotate(-0.18);

    const drawBlade = (sign) => {
      ctx.save();
      ctx.rotate(sign * openRad);

      // Gleaming stainless micro-blade pointing left toward the suture ribbon
      const bladeGrad = ctx.createLinearGradient(-56, -4, 12, 6);
      bladeGrad.addColorStop(0, '#f8fafc');
      bladeGrad.addColorStop(0.55, '#cbd5e1');
      bladeGrad.addColorStop(1, '#64748b');
      ctx.fillStyle = bladeGrad;
      ctx.beginPath();
      ctx.moveTo(0, -sign * 2.5);
      ctx.quadraticCurveTo(-26, -sign * 6.5, -56, 0);
      ctx.quadraticCurveTo(-24, sign * 1.2, 0, sign * 2.2);
      ctx.closePath();
      ctx.fill();

      // Razor specular edge highlight
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-4, -sign * 1.4);
      ctx.quadraticCurveTo(-26, -sign * 4.5, -52, -sign * 0.4);
      ctx.stroke();

      // Handle shank + surgical gold-plated finger ring
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(36, sign * 9);
      ctx.stroke();

      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.ellipse(46, sign * 13, 10.5, 7.5, sign * 0.25, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    };

    drawBlade(-1);
    drawBlade(1);

    // Emerald-glowing titanium pivot screw
    ctx.beginPath();
    ctx.arc(0, 0, 4.4, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
    ctx.fillStyle = '#92db67';
    ctx.shadowColor = '#92db67';
    ctx.shadowBlur = 8;
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.restore();
  }

  function drawCuteSurgicalBot(cx, cy, t, snipPhase, scale) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    const bob = Math.sin(t * 2.9) * 5.5;
    const tilt = Math.sin(t * 1.45) * 0.045;

    // Hover shadow + glowing thruster plasma rings
    const hoverGlow = ctx.createRadialGradient(0, 74, 4, 0, 74, 48);
    hoverGlow.addColorStop(0, 'rgba(56, 189, 248, 0.42)');
    hoverGlow.addColorStop(0.55, 'rgba(146, 219, 103, 0.16)');
    hoverGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = hoverGlow;
    ctx.beginPath();
    ctx.ellipse(0, 74, 48, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Twin soft neon hover rings
    for (let r = 0; r < 2; r++) {
      const p = ((t * 1.6 + r * 0.5) % 1);
      ctx.strokeStyle = `rgba(125, 211, 252, ${(1 - p) * 0.45})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 62 + p * 18, 14 + p * 14, 3.5 + p * 3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.translate(0, bob);
    ctx.rotate(tilt);

    // ==================== CHASSIS BODY (Pearl-White Capsule) ====================
    const bodyGrad = ctx.createLinearGradient(-34, 8, 34, 58);
    bodyGrad.addColorStop(0, '#ffffff');
    bodyGrad.addColorStop(0.55, '#dbeafe');
    bodyGrad.addColorStop(1, '#94a3b8');
    ctx.fillStyle = bodyGrad;
    roundedRect(-28, 12, 56, 44, 22);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Cute glowing chest heart-monitor badge
    ctx.fillStyle = '#0c1824';
    roundedRect(-15, 24, 30, 18, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(146, 219, 103, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Tiny beating ECG pulse inside chest screen
    ctx.strokeStyle = '#92db67';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-11, 33);
    ctx.lineTo(-5, 33);
    ctx.lineTo(-2, 27);
    ctx.lineTo(2, 38);
    ctx.lineTo(5, 31);
    ctx.lineTo(11, 33);
    ctx.stroke();

    // ==================== HEAD & SURGICAL CAP ====================
    // Cute bobbing antenna with pulsing bio-heart orb
    const antWiggle = Math.sin(t * 4.5) * 3.5;
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, -58);
    ctx.quadraticCurveTo(antWiggle * 0.6, -70, antWiggle, -79);
    ctx.stroke();

    const orbPulse = 5.5 + Math.sin(t * 5.2) * 1.1;
    ctx.beginPath();
    ctx.arc(antWiggle, -82, orbPulse, 0, Math.PI * 2);
    ctx.fillStyle = '#92db67';
    ctx.shadowColor = '#92db67';
    ctx.shadowBlur = 14;
    ctx.fill();
    ctx.shadowBlur = 0;

    // Soft glowing ear-pods on left/right of head
    ctx.fillStyle = '#38bdf8';
    roundedRect(-54, -28, 10, 22, 5);
    ctx.fill();
    roundedRect(44, -28, 10, 22, 5);
    ctx.fill();

    // Rounded cute head shell
    const headGrad = ctx.createLinearGradient(-44, -56, 44, 16);
    headGrad.addColorStop(0, '#ffffff');
    headGrad.addColorStop(0.65, '#e2eef8');
    headGrad.addColorStop(1, '#9fb6c9');
    ctx.fillStyle = headGrad;
    roundedRect(-46, -54, 92, 68, 30);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Cute Surgical Scrub Cap Dome with Medical Cross ✚
    const capGrad = ctx.createLinearGradient(-34, -64, 34, -36);
    capGrad.addColorStop(0, '#34d399');
    capGrad.addColorStop(1, '#0d9488');
    ctx.fillStyle = capGrad;
    ctx.beginPath();
    ctx.arc(0, -34, 38, Math.PI * 1.1, Math.PI * 1.9);
    ctx.closePath();
    ctx.fill();

    // Crisp white medical emblem disc + emerald cross on cap
    ctx.beginPath();
    ctx.arc(0, -52, 8.5, 0, Math.PI * 2);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.fillStyle = '#10b981';
    ctx.fillRect(-1.8, -56.8, 3.6, 9.6);
    ctx.fillRect(-4.8, -53.8, 9.6, 3.6);

    // Glossy Dark Obsidian Visor Face
    const visorGrad = ctx.createLinearGradient(-34, -36, 34, 6);
    visorGrad.addColorStop(0, '#0a1624');
    visorGrad.addColorStop(1, '#12263a');
    ctx.fillStyle = visorGrad;
    roundedRect(-35, -36, 70, 40, 18);
    ctx.fill();

    // Subtle glass visor shine highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.beginPath();
    ctx.ellipse(-12, -28, 17, 5, -0.15, 0, Math.PI * 2);
    ctx.fill();

    // ==================== EXPRESSIVE BLINKING EYES & SMILE ====================
    const blinkCycle = (t * 0.42) % 1;
    const isBlinking = blinkCycle > 0.94;
    const isHappySnip = snipPhase > 0.72; // Joyful "^ ^" squint right when scissors snip!
    const eyeLookX = 4 + Math.sin(t * 2.2) * 1.5; // Glancing down-right toward scissors
    const eyeLookY = 2.5;

    ctx.strokeStyle = '#38bdf8';
    ctx.fillStyle = '#38bdf8';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 10;

    for (const ex of [-14, 14]) {
      if (isHappySnip) {
        // Adorable joyful ^ arc eyes on every snip!
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(ex + eyeLookX * 0.35, -16 + eyeLookY * 0.3, 6.2, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      } else if (isBlinking) {
        ctx.lineWidth = 2.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex - 6, -16);
        ctx.lineTo(ex + 6, -16);
        ctx.stroke();
      } else {
        // Big glowing cute eyes with tiny bright catchlights
        ctx.beginPath();
        ctx.ellipse(ex + eyeLookX * 0.35, -17 + eyeLookY * 0.3, 6.2, 7.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex + eyeLookX * 0.35 - 2, -20 + eyeLookY * 0.3, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.shadowBlur = 10;
      }
    }
    ctx.shadowBlur = 0;

    // Rosy pastel cheek blushes
    ctx.fillStyle = 'rgba(244, 114, 182, 0.36)';
    ctx.beginPath();
    ctx.ellipse(-24, -8, 5, 2.8, 0, 0, Math.PI * 2);
    ctx.ellipse(24, -8, 5, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cute tiny happy smile
    ctx.strokeStyle = '#92db67';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, -10, 5.5, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();

    // ==================== ARTICULATED MICRO-ARMS ====================
    // Left arm gently stabilizing suture line
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-28, 25);
    ctx.quadraticCurveTo(-50, 34, -46, 52);
    ctx.stroke();
    ctx.fillStyle = '#92db67';
    ctx.beginPath();
    ctx.arc(-46, 52, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Right arm articulating gently in sync with the snipping scissors
    const armLift = Math.sin(snipPhase * Math.PI) * 5;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(28, 25);
    ctx.quadraticCurveTo(54, 24 - armLift, 76, 36 - armLift * 0.5);
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(76, 36 - armLift * 0.5, 5.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function render(time) {
    if (!width || !height) return;
    ctx.clearRect(0, 0, width, height);

    const cx = width * 0.5;
    const cy = height * 0.46;
    const s = Math.min(width / 460, height / 285);

    // 1. Twinkling cosmic stars & tiny floating medical crosses
    for (const st of stars) {
      const sx = st.x * width;
      const sy = st.y * height;
      const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 2.1 + st.phase));
      if (st.isCross) {
        ctx.strokeStyle = `rgba(146, 219, 103, ${(tw * 0.42).toFixed(2)})`;
        ctx.lineWidth = 1.4;
        const cr = 3.6 * s;
        ctx.beginPath();
        ctx.moveTo(sx - cr, sy);
        ctx.lineTo(sx + cr, sy);
        ctx.moveTo(sx, sy - cr);
        ctx.lineTo(sx, sy + cr);
        ctx.stroke();
      } else {
        ctx.fillStyle = `rgba(186, 230, 253, ${(tw * 0.65).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, st.r * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. Soft surgical halo behind Dr. Astra-Bot
    const halo = ctx.createRadialGradient(cx, cy - 8 * s, 12 * s, cx, cy, 138 * s);
    halo.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
    halo.addColorStop(0.55, 'rgba(146, 219, 103, 0.08)');
    halo.addColorStop(1, 'rgba(10, 17, 22, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, 138 * s, 0, Math.PI * 2);
    ctx.fill();

    // 3. Snip cycle timing (~1.15s per cute open -> SNIP!)
    const cycleFloat = time * 0.92;
    const cycleIdx = Math.floor(cycleFloat);
    const phase = cycleFloat - cycleIdx; // 0..1

    // Smooth scissor aperture: opens calmly (0..0.68), snaps cleanly shut at 0.78!
    let openNorm;
    if (phase < 0.65) {
      openNorm = 0.22 + 0.78 * Math.sin((phase / 0.65) * (Math.PI / 2));
    } else if (phase < 0.8) {
      const p = (phase - 0.65) / 0.15;
      openNorm = 1 - p * p * 0.96;
    } else {
      const p = (phase - 0.8) / 0.2;
      openNorm = 0.04 + p * 0.18;
    }

    const scissorX = cx + 68 * s;
    const scissorY = cy + 38 * s;
    const snipPointX = scissorX - 34 * s;
    const snipPointY = scissorY + 6 * s;

    if (!reduced && phase >= 0.76 && cycleIdx !== lastSnipCycle) {
      lastSnipCycle = cycleIdx;
      spawnSnipBurst(snipPointX, snipPointY);
    }

    // 4. Glowing Surgical Suture Ribbon / Pulse Thread stretched across bottom stage
    const ribY = snipPointY + 2 * s;
    const ribLeft = cx - 148 * s;
    const ribRight = cx + 148 * s;
    const ecgWaveX = ribLeft + ((time * 170 * s) % (ribRight - ribLeft));

    // Left (secured & freshly snipped glowing emerald-cyan suture line)
    const gradL = ctx.createLinearGradient(ribLeft, ribY, snipPointX, ribY);
    gradL.addColorStop(0, 'rgba(56, 189, 248, 0.05)');
    gradL.addColorStop(0.45, 'rgba(56, 189, 248, 0.85)');
    gradL.addColorStop(1, '#92db67');
    ctx.strokeStyle = gradL;
    ctx.lineWidth = 3 * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let x = ribLeft; x <= snipPointX; x += 3) {
      const distWave = (x - ecgWaveX) / (18 * s);
      const ecgBump =
        Math.exp(-Math.pow(distWave, 2)) * -12 * s +
        Math.exp(-Math.pow(distWave - 0.6, 2)) * 5 * s;
      const sway = Math.sin(x * 0.035 + time * 3.2) * 2.2 * s;
      const y = ribY + sway + ecgBump;
      if (x === ribLeft) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Right side of ribbon gently parting right after the scissor snip!
    const partGap = phase >= 0.76 ? Math.min(1, (phase - 0.76) / 0.22) * 18 * s : 0;
    const gradR = ctx.createLinearGradient(snipPointX + partGap, ribY, ribRight, ribY);
    gradR.addColorStop(0, '#f9a8d4');
    gradR.addColorStop(0.6, 'rgba(56, 189, 248, 0.55)');
    gradR.addColorStop(1, 'rgba(56, 189, 248, 0.04)');
    ctx.strokeStyle = gradR;
    ctx.lineWidth = 2.6 * s;
    ctx.setLineDash([6 * s, 5 * s]);
    ctx.beginPath();
    ctx.moveTo(snipPointX + partGap, ribY + partGap * 0.18);
    ctx.quadraticCurveTo(
      (snipPointX + ribRight) * 0.5,
      ribY + Math.sin(time * 3) * 4 * s + partGap * 0.3,
      ribRight,
      ribY
    );
    ctx.stroke();
    ctx.setLineDash([]);

    // Glowing precision cut marker ring at the snip site
    ctx.strokeStyle = 'rgba(146, 219, 103, 0.65)';
    ctx.lineWidth = 1.4 * s;
    ctx.beginPath();
    ctx.arc(snipPointX, ribY, (6 + Math.sin(time * 6) * 1.5) * s, 0, Math.PI * 2);
    ctx.stroke();

    // 5. Draw Adorable Dr. Astra-Bot
    drawCuteSurgicalBot(cx - 24 * s, cy - 10 * s, time, phase, s);

    // 6. Draw Gleaming Surgical Micro-Scissors held by Dr. Astra-Bot's right micro-arm
    const openAngle = 0.05 + openNorm * 0.34;
    drawScissors(scissorX, scissorY + Math.sin(time * 2.9) * 3.5 * s, openAngle, s * 1.08);

    // 7. Update & Paint Luminous Snip Starlight & Floating Mini Hearts
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.life += 1;
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.kind === 'heart' ? -0.025 : 0.045; // Hearts float up gently!
      const alpha = Math.max(0, 1 - p.life / p.maxLife);

      if (p.kind === 'heart') {
        drawMiniHeart(p.x, p.y, p.size * 2.1 * s, p.color, alpha);
      } else if (p.kind === 'star') {
        drawFourPointStar(p.x, p.y, p.size * 2.1 * s, p.color, alpha);
      } else {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      if (p.life >= p.maxLife) sparks.splice(i, 1);
    }
  }

  function stop() {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(frame);
    clearInterval(statusTimer);
    clearTimeout(slowStartup);
    observer.disconnect();
    resizeObserver.disconnect();
  }

  // Keep animation alive smoothly through the silk curtain lift; only stop when removed from DOM
  const observer = new MutationObserver(() => {
    if (!screen.isConnected) stop();
  });
  if (screen.parentElement) observer.observe(screen.parentElement, { childList: true });

  const resizeObserver = new ResizeObserver(() => {
    const bounds = canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    width = Math.max(260, bounds.width);
    height = Math.max(180, bounds.height);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (reduced) render(0.45);
  });
  resizeObserver.observe(canvas);

  if (reduced) {
    if (progressFill) progressFill.style.transform = 'scaleX(1)';
    if (percentEl) percentEl.textContent = '100%';
    render(0.45);
    return;
  }

  const started = performance.now();
  let lastNow = started;
  function tick(now) {
    if (stopped) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;

    // Gentle organic crawl toward 0.92 while waiting on assets, then crisp glide to 1.00 when ready
    if (!finishing && targetProgress < 0.92) {
      targetProgress = Math.min(0.92, targetProgress + dt * 0.28);
    }
    const rate = finishing ? 15.5 : 6.2;
    displayProgress += (targetProgress - displayProgress) * (1 - Math.exp(-dt * rate));
    if (finishing && displayProgress > 0.992) {
      displayProgress = 1;
    }

    if (progressFill) {
      progressFill.style.transform = `scaleX(${Math.max(0.04, displayProgress).toFixed(4)})`;
    }
    if (percentEl) {
      const pct = Math.min(100, Math.round(displayProgress * 100));
      percentEl.textContent = `${pct < 10 ? '0' : ''}${pct}%`;
    }

    if (finishing && displayProgress >= 1) {
      if (!reached100At) reached100At = now;
      if (finishCallback && now - reached100At >= 80) {
        const cb = finishCallback;
        finishCallback = null;
        cb();
      }
    }

    render((now - started) / 1000);
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
})();
