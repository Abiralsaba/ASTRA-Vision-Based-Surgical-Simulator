import { Suspense } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Award,
  Brain,
  Camera,
  CheckCircle2,
  Cpu,
  Eye,
  Hand,
  Heart,
  Layers,
  Lock,
  Play,
  Scan,
  ShieldCheck,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';
import { OPERATION_MODULES, SURGICAL_SPECIALTIES } from '@astra/simulation-engine';
import { HeroHeartScene } from '../components/three/HeroHeartScene';
import { GestureVisualizer } from '../components/landing/GestureVisualizer';

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Local Webcam Capture',
    desc: 'Standard laptop webcam streams locally to an isolated Web Worker. Zero frames ever leave your device.',
    icon: Camera,
  },
  {
    step: '02',
    title: '21-Landmark Vision & Filtering',
    desc: 'Self-hosted MediaPipe WASM extracts palm-anchor steering, scale depth proxy, swing-twist roll, and One Euro smoothing.',
    icon: Scan,
  },
  {
    step: '03',
    title: '8-State Grab & Fulcrum Physics',
    desc: 'Hysteresis pinch detection, strict object ownership, Rapier rigid-body collision, fulcrum kinematics, and XPBD soft tissue.',
    icon: Hand,
  },
  {
    step: '04',
    title: 'Deterministic Telemetry & Replay',
    desc: 'Transparent scoring across path deviation, stability, economy of motion, and safety with 10 Hz session replay.',
    icon: Activity,
  },
];

const CORE_FEATURES = [
  {
    title: 'Touchless Bare-Hand Control',
    desc: 'Select, grab, rotate, and manipulate forceps, scalpels, scissors, and needle holders without VR headsets or controllers.',
    badge: '42 Landmarks · 2 Hands',
    icon: Hand,
  },
  {
    title: 'Strict Grab Ownership & Recovery',
    desc: '8-state interaction machine with hysteresis thresholds prevents accidental drops, object clumping, or tracking-loss cuts.',
    badge: '8-State Safety Engine',
    icon: ShieldCheck,
  },
  {
    title: 'Laparoscopic Trocar Fulcrum Math',
    desc: 'Exact fixed-trocar inverse/forward kinematics with armed mid-air bimanual ring handoff and collision constraints.',
    badge: 'Zero Pivot Drift',
    icon: Target,
  },
  {
    title: 'Real-Time Deformable Tissue (XPBD)',
    desc: 'Compliant soft-tissue retraction and strain monitoring in-browser, paired with a documented LGPL-2.1 SOFA FEM adapter.',
    badge: '60 FPS Soft-Body',
    icon: Layers,
  },
  {
    title: '100% Local Privacy Containment',
    desc: 'Self-hosted WASM binaries with strict worker Content-Security-Policy ensure zero background camera or telemetry leakage.',
    badge: 'Zero Video Upload',
    icon: Lock,
  },
  {
    title: 'Student & Instructor Portals',
    desc: 'Normalized MySQL persistence tracking progression, personal records, cohort analytics, assignments, and assessment weights.',
    badge: 'Role-Based Access',
    icon: Award,
  },
];

export function LandingPage() {
  const playableCount = OPERATION_MODULES.filter((m) => m.status === 'available').length;

  return (
    <div className="min-h-screen bg-[#050811] text-slate-100">
      {/* ==================== CINEMATIC FULL-SCREEN HERO ==================== */}
      <section className="relative flex min-h-screen items-center overflow-hidden pt-16">
        {/* Ambient Obsidian + Cyan/Teal Radial Lighting */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_55%_42%,rgba(0,229,255,0.14),rgba(20,184,166,0.06)_36%,rgba(5,8,17,0.98)_74%)]"
        />
        <div aria-hidden className="astra-grid-bg pointer-events-none absolute inset-0 opacity-60" />

        <div className="relative z-10 mx-auto grid w-full max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:px-8">
          {/* Editorial Left Column */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: 'easeOut' }}
            className="lg:col-span-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3.5 py-1.5 text-xs font-medium text-cyan-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>The Future of Surgical Training · {playableCount} Playable Modules Live</span>
            </div>

            <div className="mt-6">
              <p className="font-mono-tech text-xs font-semibold uppercase tracking-[0.28em] text-teal-400">
                ASTRA · Vision-Based Surgical Simulator
              </p>
              <h1 className="font-display mt-3 text-4xl font-bold leading-[1.04] tracking-tight text-white sm:text-6xl">
                Master Surgical Skills{' '}
                <span className="bg-gradient-to-r from-cyan-300 via-teal-300 to-emerald-300 bg-clip-text text-transparent">
                  Beyond the Operating Room.
                </span>
              </h1>
            </div>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Experience a new generation of surgical education through computer vision, interactive
              anatomy and immersive virtual simulation — controlled directly with your bare hands in
              front of a standard webcam.
            </p>

            {/* Primary CTAs */}
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/calibration/basic-pick-place"
                className="astra-glow-emerald inline-flex items-center gap-2.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 px-7 py-3.5 text-sm font-semibold text-slate-950 transition hover:brightness-110"
              >
                <Play className="h-4 w-4 fill-slate-950" />
                Start Simulation
              </Link>
              <Link
                to="/library"
                className="inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-900/70 px-7 py-3.5 text-sm font-semibold text-white transition hover:border-cyan-400/60 hover:bg-slate-900"
              >
                Explore Operations
                <ArrowRight className="h-4 w-4 text-cyan-400" />
              </Link>
            </div>

            {/* Verified Technical Highlights */}
            <div className="mt-10 grid grid-cols-3 gap-3 border-t border-slate-800/80 pt-6">
              <div>
                <p className="font-mono-tech text-xl font-bold text-white">42 pts</p>
                <p className="text-xs text-slate-400">Dual-hand 3D landmarks</p>
              </div>
              <div>
                <p className="font-mono-tech text-xl font-bold text-cyan-300">0 KB</p>
                <p className="text-xs text-slate-400">Webcam video uploaded</p>
              </div>
              <div>
                <p className="font-mono-tech text-xl font-bold text-emerald-300">9 Fields</p>
                <p className="text-xs text-slate-400">Surgical specialty tracks</p>
              </div>
            </div>
          </motion.div>

          {/* Interactive 3D Glass Heart + Floating Frosted Telemetry Cards */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.85, ease: 'easeOut' }}
            className="relative h-[460px] sm:h-[560px] lg:col-span-6"
          >
            {/* Subtle luminous backdrop behind the 3D glass heart */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-10 rounded-full bg-cyan-500/15 blur-3xl"
            />

            <Suspense
              fallback={
                <div className="flex h-full items-center justify-center text-sm text-cyan-300">
                  Initializing 3D Cardiac Visualization...
                </div>
              }
            >
              <HeroHeartScene />
            </Suspense>

            {/* Floating Telemetry Card 1 (Left-mid, inspired by medical glass UI) */}
            <div className="astra-glass pointer-events-none absolute top-14 left-2 hidden w-48 rounded-2xl p-3.5 sm:block">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1.5 text-cyan-300">
                  <Heart className="h-3.5 w-3.5" /> Cardiac Sim
                </span>
                <span className="font-mono-tech text-emerald-400">LIVE</span>
              </div>
              <div className="mt-2 flex items-end gap-1">
                {[38, 62, 48, 86, 54, 72, 92, 60, 78, 52].map((h, i) => (
                  <div
                    key={i}
                    className="w-2 rounded-t bg-gradient-to-t from-cyan-500/40 to-cyan-300"
                    style={{ height: `${h * 0.36}px` }}
                  />
                ))}
              </div>
              <p className="font-mono-tech mt-2 text-[11px] text-slate-300">72 BPM · Interactive 3D</p>
            </div>

            {/* Floating Telemetry Card 2 (Bottom-right) */}
            <div className="astra-glass pointer-events-none absolute right-2 bottom-10 hidden w-56 rounded-2xl p-3.5 sm:block">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1.5 text-teal-300">
                  <Hand className="h-3.5 w-3.5" /> Vision Engine
                </span>
                <span className="font-mono-tech text-cyan-300">ONE EURO</span>
              </div>
              <svg viewBox="0 0 180 34" className="mt-2 h-8 w-full">
                <path
                  d="M0,20 Q20,20 32,20 L42,6 L52,30 L62,16 Q80,20 110,20 L122,8 L132,28 L142,18 Q160,20 180,20"
                  fill="none"
                  stroke="#00E5FF"
                  strokeWidth="2"
                />
              </svg>
              <div className="mt-1 flex items-center justify-between font-mono-tech text-[10px] text-slate-400">
                <span>Drag to rotate organ</span>
                <span className="text-emerald-400">WASM Local</span>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ==================== GESTURE-TO-INSTRUMENT DEMO ==================== */}
      <section className="relative border-t border-slate-800/70 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <GestureVisualizer />
        </div>
      </section>

      {/* ==================== HOW ASTRA WORKS ==================== */}
      <section className="border-t border-slate-800/70 bg-[#070c18] py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="font-mono-tech text-xs uppercase tracking-[0.22em] text-cyan-400">
              End-to-End Architecture
            </span>
            <h2 className="font-display mt-2 text-3xl font-bold text-white sm:text-4xl">
              How ASTRA Works
            </h2>
            <p className="mt-3 text-slate-400">
              From raw webcam frames to deterministic surgical evaluation in four low-latency local
              stages.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="astra-glass group rounded-2xl p-6 transition hover:border-cyan-400/40"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-300">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-mono-tech text-2xl font-bold text-slate-700 group-hover:text-cyan-500/50">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="font-display mt-5 text-lg font-semibold text-white">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ==================== INTERACTIVE FEATURES ==================== */}
      <section className="border-t border-slate-800/70 py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <span className="font-mono-tech text-xs uppercase tracking-[0.22em] text-teal-400">
                Engineering Precision
              </span>
              <h2 className="font-display mt-2 text-3xl font-bold text-white sm:text-4xl">
                Interactive Capabilities Built for Training
              </h2>
            </div>
            <Link
              to="/calibration/basic-pick-place"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-cyan-300 hover:text-cyan-200"
            >
              Try Interactive Calibration Wizard <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {CORE_FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-2xl border border-slate-800/90 bg-[#0a1222] p-6 transition hover:border-cyan-500/40 hover:bg-[#0c162b]"
                >
                  <div className="flex items-center justify-between">
                    <Icon className="h-5 w-5 text-cyan-400" />
                    <span className="font-mono-tech rounded-full border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-[10px] text-slate-300">
                      {feat.badge}
                    </span>
                  </div>
                  <h3 className="font-display mt-4 text-lg font-semibold text-white">{feat.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ==================== SURGICAL SPECIALTIES PREVIEW ==================== */}
      <section className="border-t border-slate-800/70 bg-[#070c18] py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <span className="font-mono-tech text-xs uppercase tracking-[0.22em] text-cyan-400">
                Mission Selection Curriculum
              </span>
              <h2 className="font-display mt-2 text-3xl font-bold text-white sm:text-4xl">
                9 Surgical Specialties
              </h2>
              <p className="mt-2 max-w-xl text-sm text-slate-400">
                Launch playable foundational, laparoscopic, incision, anatomical, and deformable
                tissue simulations today, with roadmap specialties transparently labeled.
              </p>
            </div>
            <Link
              to="/library"
              className="inline-flex items-center gap-2 rounded-full border border-cyan-500/40 bg-cyan-500/10 px-5 py-2.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/20"
            >
              Open Full Simulation Library <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SURGICAL_SPECIALTIES.map((spec) => {
              const mods = OPERATION_MODULES.filter((m) => m.specialtyId === spec.id);
              const playable = mods.filter((m) => m.status === 'available').length;
              return (
                <Link
                  key={spec.id}
                  to={`/library/${spec.id}`}
                  className="group rounded-2xl border border-slate-800/90 bg-[#0a1222] p-5 transition hover:-translate-y-0.5 hover:border-cyan-400/50"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: spec.accentHex, boxShadow: `0 0 12px ${spec.accentHex}` }}
                    />
                    <span
                      className={`font-mono-tech rounded-full px-2.5 py-0.5 text-[10px] font-medium ${
                        playable > 0
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          : 'bg-slate-800 text-slate-400 border border-slate-700'
                      }`}
                    >
                      {playable > 0 ? `${playable} Playable` : `${mods.length} Roadmap`}
                    </span>
                  </div>
                  <h3 className="font-display mt-3 text-lg font-semibold text-white group-hover:text-cyan-300">
                    {spec.name}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-400">
                    {spec.description}
                  </p>
                  <div className="mt-4 flex items-center justify-between text-[11px] text-slate-500">
                    <span>{spec.difficultyRange}</span>
                    <span className="inline-flex items-center gap-1 text-cyan-400 group-hover:translate-x-0.5 transition">
                      Inspect <ArrowRight className="h-3 w-3" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* ==================== TRAINING PROGRESSION & PERFORMANCE EVALUATION ==================== */}
      <section className="border-t border-slate-800/70 py-24">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          {/* Training Progression */}
          <div className="astra-glass rounded-3xl p-8">
            <span className="font-mono-tech text-xs uppercase tracking-[0.2em] text-teal-400">
              Structured Mastery
            </span>
            <h2 className="font-display mt-2 text-2xl font-bold text-white">
              Three Adaptive Training Modes
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              Progress safely from step-by-step holographic guidance to timed unassisted assessment.
            </p>
            <div className="mt-6 space-y-4">
              {[
                {
                  name: 'Guided Mode',
                  tag: 'Highlighted Targets + Live Gesture Prompts',
                  color: 'text-cyan-300 border-cyan-500/30 bg-cyan-500/10',
                  desc: 'Step-by-step on-screen cues, illuminated capture zones, and instant corrective telemetry.',
                },
                {
                  name: 'Practice Mode',
                  tag: 'Repeatable Free Drill · Reduced Penalties',
                  color: 'text-teal-300 border-teal-500/30 bg-teal-500/10',
                  desc: 'Build muscle memory at your own pace with flexible retries and live stability graphs.',
                },
                {
                  name: 'Examination Mode',
                  tag: 'Minimal Assistance · Official Personal Record',
                  color: 'text-amber-300 border-amber-500/30 bg-amber-500/10',
                  desc: 'Full objective evaluation, strict error logging, saved MySQL session replay, and instructor review.',
                },
              ].map((m) => (
                <div key={m.name} className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-base font-semibold text-white">{m.name}</h3>
                    <span className={`font-mono-tech rounded-full border px-2.5 py-0.5 text-[10px] ${m.color}`}>
                      {m.tag}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{m.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Deterministic Performance Evaluation */}
          <div className="astra-glass rounded-3xl p-8">
            <span className="font-mono-tech text-xs uppercase tracking-[0.2em] text-emerald-400">
              Transparent Telemetry
            </span>
            <h2 className="font-display mt-2 text-2xl font-bold text-white">
              Deterministic Performance Evaluation
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              Every score is computed mathematically from recorded kinematics and events—never
              fabricated, and clearly framed as educational feedback rather than clinical
              certification.
            </p>

            <div className="mt-6 grid grid-cols-2 gap-3">
              {[
                'Completion Time & Efficiency',
                'Target Placement Accuracy (mm)',
                'Lateral Path Deviation (mm)',
                'Movement Smoothness (Jerk)',
                'Hand Stability Percentage',
                'Economy of Motion Ratio',
                'Collisions & Dropped Objects',
                '10 Hz Timeline Session Replay',
              ].map((metric) => (
                <div
                  key={metric}
                  className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5 text-xs text-slate-200"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  <span>{metric}</span>
                </div>
              ))}
            </div>

            <div className="mt-6 rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-4 text-xs text-slate-300">
              <strong className="text-cyan-300">Configurable Weights:</strong> Instructors can
              customize per-module rubric weights (Accuracy, Speed, Stability, Safety, Completion)
              directly from the Instructor Dashboard.
            </div>
          </div>
        </div>
      </section>

      {/* ==================== TECHNOLOGY OVERVIEW ==================== */}
      <section className="border-t border-slate-800/70 bg-[#070c18] py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <span className="font-mono-tech text-xs uppercase tracking-[0.22em] text-cyan-400">
              Built for Apple Silicon & Modern WebGL2
            </span>
            <h2 className="font-display mt-2 text-3xl font-bold text-white">Technology Stack</h2>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { title: 'Frontend & 3D', stack: 'React 19 · TypeScript · Three.js · React Three Fiber · Drei · Tailwind v4 · Framer Motion', icon: Eye },
              { title: 'Computer Vision', stack: 'Self-hosted MediaPipe Tasks Vision WASM · Web Worker CSP · One Euro / EMA / Kalman', icon: Brain },
              { title: 'Physics & Soft Body', stack: 'Rapier Rigid-Body · Exact Trocar Fulcrum IK · Browser XPBD + Optional SOFA LGPL Adapter', icon: Zap },
              { title: 'Platform Backend', stack: 'Node.js · Express 5 · Normalized MySQL (14 Tables) · JWT Auth · Role-Based Access', icon: Cpu },
            ].map((tech) => {
              const Icon = tech.icon;
              return (
                <div key={tech.title} className="rounded-2xl border border-slate-800 bg-[#0a1222] p-5">
                  <Icon className="h-5 w-5 text-cyan-400" />
                  <h3 className="font-display mt-3 text-base font-semibold text-white">{tech.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-400">{tech.stack}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ==================== FINAL CALL TO ACTION ==================== */}
      <section className="border-t border-slate-800/70 py-24">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <div className="astra-glass relative overflow-hidden rounded-3xl p-10 sm:p-14">
            <div
              aria-hidden
              className="pointer-events-none absolute -top-20 left-1/2 h-48 w-96 -translate-x-1/2 rounded-full bg-cyan-500/20 blur-3xl"
            />
            <span className="font-mono-tech relative text-xs uppercase tracking-[0.24em] text-emerald-400">
              Ready in 60 Seconds
            </span>
            <h2 className="font-display relative mt-3 text-3xl font-bold text-white sm:text-4xl">
              Calibrate Your Hands. Enter the Virtual Operating Room.
            </h2>
            <p className="relative mx-auto mt-3 max-w-xl text-sm text-slate-300">
              No headset. No special controllers. Just your Mac webcam and ASTRA&apos;s real-time
              vision engine.
            </p>
            <div className="relative mt-8 flex flex-wrap items-center justify-center gap-4">
              <Link
                to="/library"
                className="astra-glow-emerald inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 px-8 py-3.5 text-sm font-semibold text-slate-950 transition hover:brightness-110"
              >
                Launch Simulation Library <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/auth"
                className="inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-900/70 px-7 py-3.5 text-sm font-semibold text-white transition hover:border-cyan-400/50"
              >
                Sign In / Create Account
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
