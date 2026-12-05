import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Activity, ArrowUpRight, ChartNoAxesColumn, Sparkles } from 'lucide-react';
import { useAstraStore } from '../../store/useAstraStore';
import { HeroHeartScene } from '../three/HeroHeartScene';
import './landing-hero.css';

const heartImage = '/images/glass-heart.webp';
const BASE_BARS = [34, 57, 79, 39, 63, 92, 45, 74, 53, 86, 37, 58, 76, 43, 66];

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

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [bpm]);

  return <canvas ref={canvasRef} width={140} height={38} className="cardiac-ecg-canvas" aria-hidden="true" />;
}

export function LandingHero() {
  const user = useAstraStore((state) => state.user);
  const [liveBpm, setLiveBpm] = useState(78);

  useEffect(() => {
    const id = window.setInterval(() => {
      setLiveBpm((prev) => (prev === 78 ? 79 : prev === 79 ? 80 : 78));
    }, 2400);
    return () => window.clearInterval(id);
  }, []);

  return (
    <section className="cardiac-stage" aria-labelledby="cardiac-title">
      <div className="cardiac-hero">
        <div className="cardiac-ambient-orb cardiac-orb-a" aria-hidden="true" />
        <div className="cardiac-ambient-orb cardiac-orb-b" aria-hidden="true" />

        <header className="cardiac-header">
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
        </header>

        <motion.div
          className="cardiac-intro"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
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
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.85, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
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
          initial={{ opacity: 0, x: -24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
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
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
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
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 0.28 }}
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
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 0.36 }}
        >
          <p>Operate in 3D with<br />your bare hands.</p>
          <Link to="/calibration/cardio-cabg-anastomosis">Start simulation</Link>
        </motion.div>
      </div>
    </section>
  );
}
