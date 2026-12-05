import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useScroll, useTransform } from 'framer-motion';
import { Activity, ArrowUpRight, ChartNoAxesColumn, Sparkles } from 'lucide-react';
import { useAstraStore } from '../../store/useAstraStore';
import { HeroHeartScene } from '../three/HeroHeartScene';
import './landing-hero.css';

const heartImage = '/images/glass-heart.webp';
const BASE_BARS = [34, 57, 79, 39, 63, 92, 45, 74, 53, 86, 37, 58, 76, 43, 66];
const LUXURY_EASE = [0.16, 1, 0.3, 1] as const;

/**
 * Live 60 FPS Lead II ECG phosphor oscilloscope rendered inside the Hero Heart Rate HUD card.
 */
function HeroLiveEcgTrace({ bpm = 78 }: { bpm?: number }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let visible = true;
    const w = canvas.width;
    const h = canvas.height;
    const midY = h * 0.58;

    const ecgSample = (phase: number) => {
      const p = Math.exp(-Math.pow((phase - 0.14) / 0.032, 2)) * 0.18;
      const q = -Math.exp(-Math.pow((phase - 0.22) / 0.011, 2)) * 0.16;
      const r = Math.exp(-Math.pow((phase - 0.25) / 0.014, 2)) * 0.96;
      const s = -Math.exp(-Math.pow((phase - 0.285) / 0.013, 2)) * 0.28;
      const t = Math.exp(-Math.pow((phase - 0.44) / 0.055, 2)) * 0.28;
      return p + q + r + s + t;
    };

    const draw = (now: number) => {
      if (!visible) return;
      raf = requestAnimationFrame(draw);
      ctx.clearRect(0, 0, w, h);

      const speed = (bpm / 60) * 0.55;
      const scroll = (now / 1000) * speed;

      ctx.strokeStyle = 'rgba(235, 248, 255, 0.92)';
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();

      let tipY = midY;
      for (let x = 0; x <= w - 8; x += 2) {
        const phase = ((x / w) * 1.45 - scroll + 1000) % 1;
        const val = ecgSample(phase);
        const y = midY - val * (h * 0.46);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        tipY = y;
      }
      ctx.stroke();

      // Glowing systolic phosphor dot at leading edge
      ctx.beginPath();
      ctx.arc(w - 6, tipY, 3.6, 0, Math.PI * 2);
      ctx.fillStyle = '#92db67';
      ctx.shadowColor = '#92db67';
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.shadowBlur = 0;
    };

    const obs = new IntersectionObserver(
      (entries) => {
        const next = Boolean(entries[0]?.isIntersecting);
        if (next && !visible) {
          visible = true;
          raf = requestAnimationFrame(draw);
        } else if (!next && visible) {
          visible = false;
          cancelAnimationFrame(raf);
        }
      },
      { threshold: 0.01 }
    );
    obs.observe(canvas);

    raf = requestAnimationFrame(draw);
    return () => {
      visible = false;
      obs.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [bpm]);

  return <canvas ref={canvasRef} width={140} height={38} className="cardiac-ecg-canvas" aria-hidden="true" />;
}

export function LandingHero() {
  const user = useAstraStore((state) => state.user);
  const stageRef = useRef<HTMLElement | null>(null);
  const [liveBpm, setLiveBpm] = useState(78);
  const [revealed, setRevealed] = useState(() => Boolean(typeof window !== 'undefined' && window.__astraRevealed));

  // Subtle Bugatti-grade depth parallax as you glide down from the Hero
  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ['start start', 'end start'],
  });
  const titleY = useTransform(scrollYProgress, [0, 1], ['0%', '14%']);
  const titleOpacity = useTransform(scrollYProgress, [0, 0.85], [1, 0.25]);

  useEffect(() => {
    if (revealed) return;
    const onReveal = () => setRevealed(true);
    window.addEventListener('astra:revealed', onReveal, { once: true });
    // Fallback if mounted after startup already completed
    if (window.__astraRevealed || !document.getElementById('astra-startup')) {
      setRevealed(true);
    }
    return () => window.removeEventListener('astra:revealed', onReveal);
  }, [revealed]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setLiveBpm((prev) => (prev === 78 ? 79 : prev === 79 ? 80 : 78));
    }, 2400);
    return () => window.clearInterval(id);
  }, []);

  const revealState = revealed ? 'visible' : 'hidden';

  return (
    <section ref={stageRef} className="cardiac-stage" aria-labelledby="cardiac-title">
      <motion.div
        className="cardiac-hero"
        initial={{ scale: 1.032 }}
        animate={{ scale: revealed ? 1 : 1.032 }}
        transition={{ duration: 1.25, ease: LUXURY_EASE }}
      >
        <div className="cardiac-ambient-orb cardiac-orb-a" aria-hidden="true" />
        <div className="cardiac-ambient-orb cardiac-orb-b" aria-hidden="true" />

        <motion.header
          className="cardiac-header"
          initial={{ opacity: 0, y: -12 }}
          animate={revealed ? { opacity: 1, y: 0 } : { opacity: 0, y: -12 }}
          transition={{ duration: 0.9, delay: 0.08, ease: LUXURY_EASE }}
        >
          <Link className="cardiac-brand" to="/" aria-label="ASTRA Surgical Simulator home">
            <span className="cardiac-mark" aria-hidden="true">✚</span>
            ASTRA SURGICAL
          </Link>
          <nav aria-label="Main navigation">
            <Link to="/library">Library</Link>
            <a href="#anatomy">3D Anatomy</a>
            <a href="#training-demo">Vision Tech</a>
            <Link to={user ? '/dashboard' : '/auth'}>{user ? 'Dashboard' : 'Sign in'}</Link>
          </nav>
        </motion.header>

        <motion.div
          className="cardiac-intro"
          variants={{
            hidden: { opacity: 0, y: 20 },
            visible: { opacity: 1, y: 0, transition: { duration: 0.95, delay: 0.14, ease: LUXURY_EASE } },
          }}
          initial="hidden"
          animate={revealState}
        >
          <span className="cardiac-eyebrow">
            <Sparkles size={11} aria-hidden="true" /> Real-Time Webcam Surgery · 60 FPS WebGL
          </span>
          <p>Hands-on surgical training through interactive 3D anatomy and touchless bare-hand simulation.</p>
          <a href="#training-demo">See hand tracking live <ArrowUpRight aria-hidden="true" size={12} /></a>
        </motion.div>

        <motion.h1
          id="cardiac-title"
          className="cardiac-title"
          style={{ y: titleY, opacity: titleOpacity }}
          variants={{
            hidden: { opacity: 0, y: 36 },
            visible: { opacity: 1, y: 0, transition: { duration: 1.05, delay: 0.18, ease: LUXURY_EASE } },
          }}
          initial="hidden"
          animate={revealState}
        >
          <span>Stronger</span>{' '}
          <span>Hearts –</span>{' '}
          <span>Longer Lives</span>
        </motion.h1>

        {/* Monumental Interactive 3D HuBMAP Pumping Heart */}
        <HeroHeartScene />

        {/* Animated Hemodynamic Blood Perfusion Card */}
        <motion.div
          className="cardiac-panel cardiac-status"
          aria-hidden="true"
          variants={{
            hidden: { opacity: 0, x: -28 },
            visible: { opacity: 1, x: 0, transition: { duration: 1.0, delay: 0.28, ease: LUXURY_EASE } },
          }}
          initial="hidden"
          animate={revealState}
        >
          <span className="cardiac-label"><ChartNoAxesColumn /> Perfusion Index</span>
          <small>LAD Flow · 96%</small>
          <div className="cardiac-bars">
            {BASE_BARS.map((height, index) => (
              <i
                key={index}
                style={{
                  height: `${height}%`,
                  animationDelay: `${index * 95}ms`,
                }}
              />
            ))}
          </div>
        </motion.div>

        {/* Live 60 FPS Lead II ECG Oscilloscope Card */}
        <motion.div
          className="cardiac-panel cardiac-rate"
          aria-hidden="true"
          variants={{
            hidden: { opacity: 0, x: 28 },
            visible: { opacity: 1, x: 0, transition: { duration: 1.0, delay: 0.34, ease: LUXURY_EASE } },
          }}
          initial="hidden"
          animate={revealState}
        >
          <span className="cardiac-label"><Activity /> Sinus Rhythm</span>
          <small>Lead II · Live 3D Sync</small>
          <div className="cardiac-trace">
            <HeroLiveEcgTrace bpm={liveBpm} />
            <strong>{liveBpm}<small>BPM</small></strong>
          </div>
        </motion.div>

        <motion.div
          className="cardiac-preview-wrap"
          variants={{
            hidden: { opacity: 0, y: 22 },
            visible: { opacity: 1, y: 0, transition: { duration: 0.95, delay: 0.32, ease: LUXURY_EASE } },
          }}
          initial="hidden"
          animate={revealState}
        >
          <Link className="cardiac-preview" to="/briefing/cardio-cabg-anastomosis">
            <span>Perform Off-Pump<br />CABG heart surgery</span>
            <span className="cardiac-thumbnail">
              <img src={heartImage} alt="" />
              <ArrowUpRight size={12} aria-hidden="true" />
            </span>
          </Link>
        </motion.div>

        <motion.div
          className="cardiac-action"
          variants={{
            hidden: { opacity: 0, y: 24 },
            visible: { opacity: 1, y: 0, transition: { duration: 0.95, delay: 0.38, ease: LUXURY_EASE } },
          }}
          initial="hidden"
          animate={revealState}
        >
          <p>Operate in 3D with<br />your bare hands.</p>
          <Link to="/calibration/cardio-cabg-anastomosis">Start simulation</Link>
        </motion.div>
      </motion.div>
    </section>
  );
}
