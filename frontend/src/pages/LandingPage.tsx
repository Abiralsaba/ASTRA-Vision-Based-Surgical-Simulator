import { Link } from 'react-router-dom';
import { motion, useScroll, useSpring } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Box,
  Cpu,
  Hand,
  HeartPulse,
  Layers,
  Pill,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { OPERATION_MODULES, SURGICAL_SPECIALTIES } from '@astra/simulation-engine';
import { LandingHero } from '../components/landing/LandingHero';
import { AnatomyShowcase3D } from '../components/landing/AnatomyShowcase3D';
import { GestureVisualizer } from '../components/landing/GestureVisualizer';
import { CosmicStarfieldCanvas } from '../components/landing/CosmicStarfieldCanvas';
import { KineticGhostBackdrop, KineticTelemetryStrip } from '../components/landing/KineticMarqueeBand';
import '../components/landing/academy.css';

const disciplines = [
  {
    name: 'ASTRA Sim',
    badge: '9 Live Modules',
    icon: Hand,
    description: 'Practice bare-hand instrument control, laparoscopic fulcrum transfers, and cardiac bypass in 60 FPS WebGL.',
    href: '/library',
  },
  {
    name: 'ASTRA Anatomy',
    badge: 'HuBMAP 3D',
    icon: Box,
    description: 'Rotate 43,450-vertex HuBMAP anatomical meshes, toggle X-Ray valves, and map epicardial vessels in 3D.',
    href: '/briefing/cardio-anatomy-lab',
  },
  {
    name: 'ASTRA Rx',
    badge: 'Roadmap',
    icon: Pill,
    description: 'Study perioperative pharmacology, dosing choices, and contraindications inside guided educational cases.',
  },
  {
    name: 'ASTRA Clinical',
    badge: 'Roadmap',
    icon: BookOpen,
    description: 'Work through virtual patient histories, hemodynamic telemetry findings, and surgical decision pathways.',
  },
];

const METRICS_RIBBON = [
  { value: '43,450', label: 'HuBMAP Cardiac Vertices', icon: HeartPulse },
  { value: '21 × 2', label: 'Real-Time Hand Landmarks', icon: Hand },
  { value: '9 Live', label: 'Interactive Surgical Drills', icon: Layers },
  { value: '0 KB', label: 'Webcam Video Uploaded', icon: ShieldCheck },
];

const FLAGSHIP_IDS = [
  { id: 'cardio-cabg-anastomosis', tag: 'Off-Pump Beating Heart · 4 Stages', accent: '#fb7185' },
  { id: 'cardio-vessel-id', tag: 'X-Ray Valves · 8 Coronary Landmarks', accent: '#38bdf8' },
  { id: 'lap-peg-transfer', tag: 'Zero-Drift Fulcrum IK · Bimanual', accent: '#92db67' },
  { id: 'neuro-deformable-tissue', tag: 'Real-Time XPBD + SOFA FEM Adapter', accent: '#c084fc' },
];

const fadeUp = {
  hidden: { opacity: 0, y: 26 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] as const } },
};

const staggerContainer = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.09 } },
};

const TELEMETRY_MARQUEE_A = [
  'OFF-PUMP CABG BYPASS',
  '43,450 HUBMAP CARDIAC VERTICES',
  '21-LANDMARK BARE-HAND VISION',
  'ZERO-DRIFT TROCAR FULCRUM IK',
  'REAL-TIME XPBD SOFT-TISSUE PHYSICS',
  '100% LOCAL WEBCAM PRIVACY',
  'LIVE LEAD II ECG TELEMETRY',
];

const TELEMETRY_MARQUEE_B = [
  'CARDIOVASCULAR SURGERY',
  'LAPAROSCOPIC PEG TRANSFER',
  'NEUROSURGERY SOFT TISSUE',
  'GENERAL MICRO-INCISION',
  'EMERGENCY TRAUMA EXTRACTION',
  'CURVED NEEDLE SUTURING',
  '60 FPS WEBGL2 OPERATING ROOM',
];

export function LandingPage() {
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 140, damping: 24, restDelta: 0.001 });

  const flagshipModules = FLAGSHIP_IDS.map((item) => ({
    ...item,
    mod: OPERATION_MODULES.find((m) => m.id === item.id),
  })).filter((x) => Boolean(x.mod));

  return (
    <>
      {/* Razor-thin animated scroll progress beam */}
      <motion.div className="scroll-progress-beam" style={{ scaleX: smoothProgress }} aria-hidden="true" />

      {/* Living Deep-Space Starfield, Constellation Lines & Shooting Stars */}
      <CosmicStarfieldCanvas />

      <LandingHero />

      <div className="academy academy-cosmic">
        {/* Live Technical Architecture Telemetry Ribbon */}
        <div className="metrics-ribbon">
          <div className="academy-wrap metrics-grid">
            {METRICS_RIBBON.map(({ value, label, icon: Icon }, idx) => (
              <motion.div
                key={label}
                className="metric-pill"
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{ duration: 0.5, delay: idx * 0.07 }}
              >
                <Icon size={18} aria-hidden="true" />
                <div>
                  <strong>{value}</strong>
                  <span>{label}</span>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Seamless Rolling Surgical Telemetry Marquee */}
        <KineticTelemetryStrip items={TELEMETRY_MARQUEE_A} speedSec={42} />

        {/* Platform Disciplines with Whisper-Quiet Kinetic Outlined Backdrop */}
        <section id="about" className="academy-section academy-kinetic-section">
          <KineticGhostBackdrop
            topLine="ASTRA SURGICAL · VISION SIMULATION · CARDIAC PRECISION · "
            bottomLine="BARE-HAND CONTROL · REAL-TIME ANATOMY · ZERO CONTROLLERS · "
          />
          <div className="academy-wrap academy-section-inner">
            <motion.div
              className="section-heading"
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.25 }}
              variants={fadeUp}
            >
              <div>
                <p className="section-label">The platform</p>
                <h2>Medicine in practice.</h2>
              </div>
              <p>
                ASTRA brings touchless 3D surgical simulation, HuBMAP reference anatomy, and deterministic motor telemetry directly into your browser.
              </p>
            </motion.div>

            <motion.div
              className="discipline-list"
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.2 }}
              variants={staggerContainer}
            >
              {disciplines.map(({ name, badge, icon: Icon, description, href }) => (
                <motion.article key={name} variants={fadeUp} className="discipline-card">
                  <div className="discipline-top">
                    <span className="discipline-icon-box">
                      <Icon aria-hidden="true" />
                    </span>
                    <small className={href ? 'is-live' : ''}>{badge}</small>
                  </div>
                  <h3>
                    {href ? (
                      <Link to={href}>
                        {name}
                        <ArrowUpRight size={19} aria-hidden="true" />
                      </Link>
                    ) : (
                      name
                    )}
                  </h3>
                  <p>{description}</p>
                </motion.article>
              ))}
            </motion.div>
          </div>
        </section>

        {/* Interactive 3D HuBMAP Cardiac Anatomy Showcase */}
        <section id="anatomy" className="anatomy-feature">
          <div className="academy-wrap anatomy-layout">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
            >
              <AnatomyShowcase3D />
            </motion.div>

            <motion.div
              className="anatomy-copy"
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.3 }}
              variants={fadeUp}
            >
              <p className="section-label">ASTRA Anatomy · Interactive 3D</p>
              <h2>
                Inside <br />
                the beating heart.
              </h2>
              <p>
                Drag to orbit the real 43,450-vertex HuBMAP Human Reference Atlas heart. Switch live between wet clinical myocardium, translucent X-Ray valves, and crystal glass—or tap any vessel below to inspect its surgical corridor.
              </p>
              <div className="anatomy-cta-row">
                <Link to="/briefing/cardio-cabg-anastomosis" className="academy-button">
                  Perform CABG Surgery <ArrowUpRight size={18} />
                </Link>
                <Link to="/briefing/cardio-vessel-id" className="academy-ghost-btn">
                  Coronary Mapping Drill <ArrowRight size={16} />
                </Link>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Interactive 3D Hand-to-Instrument Vision Studio */}
        <section id="training-demo" className="academy-wrap academy-section">
          <motion.div
            className="section-heading"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.25 }}
            variants={fadeUp}
          >
            <div>
              <p className="section-label">ASTRA Vision Engine · Real-Time 3D</p>
              <h2>From bare hand to micro-instrument.</h2>
            </div>
            <p>
              Your laptop webcam tracks 21 articulated landmarks per hand inside an isolated local Web Worker. Pinching thumb and index closes the 3D grasper with personalized hysteresis, while axial wrist twist rolls the needle driver—zero controllers required.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.7 }}
          >
            <GestureVisualizer />
          </motion.div>

          <motion.div
            className="practice-steps"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.25 }}
            variants={staggerContainer}
          >
            {[
              {
                num: '01',
                title: 'Calibrate',
                desc: 'Pixel-matched hand baseline measures your open span, pinch hysteresis, and comfortable working distance in seconds.',
              },
              {
                num: '02',
                title: 'Operate in 3D',
                desc: 'Perform guided cardiac bypass, trocar peg transfers, or soft-tissue retraction hands-free with live ECG & acoustic cues.',
              },
              {
                num: '03',
                title: 'Assess & Replay',
                desc: 'Review transparent accuracy, stability, and economy-of-motion scores with 10 Hz 3D kinematic playback and CSV export.',
              },
            ].map((step) => (
              <motion.div key={step.num} variants={fadeUp} className="practice-step-card">
                <span className="step-num">{step.num}</span>
                <h3>{step.title}</h3>
                <p>{step.desc}</p>
              </motion.div>
            ))}
          </motion.div>

          <div className="vision-footer-links">
            <Link to="/calibration/cardio-cabg-anastomosis" className="academy-button">
              Launch Webcam Calibration <ArrowRight size={17} />
            </Link>
            <Link to="/diagnostics" className="academy-textlink">
              <Cpu size={16} aria-hidden="true" /> Open CV Filter Diagnostics Lab
            </Link>
          </div>
        </section>

        {/* Flagship Surgical Operations Interactive Showcase */}
        <section className="flagship-ops-band academy-kinetic-section">
          <KineticGhostBackdrop
            topLine="OFF-PUMP CABG · CORONARY MAPPING · FULCRUM LAPAROSCOPY · "
            bottomLine="MICRO-SUTURING · SOFT-TISSUE XPBD · CLINICAL TELEMETRY · "
          />
          <div className="academy-wrap academy-section-inner">
            <motion.div
              className="section-heading"
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.25 }}
              variants={fadeUp}
            >
              <div>
                <p className="section-label">Featured Operating Rooms</p>
                <h2>Flagship 3D operations.</h2>
              </div>
              <p>
                Every playable simulation uses deterministic physics, strict grab-ownership safety, and reproducible clinical telemetry.
              </p>
            </motion.div>

            <motion.div
              className="flagship-grid"
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.15 }}
              variants={staggerContainer}
            >
              {flagshipModules.map(({ mod, tag, accent }) => {
                if (!mod) return null;
                return (
                  <motion.article
                    key={mod.id}
                    variants={fadeUp}
                    whileHover={{ y: -6 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                    className="flagship-card"
                  >
                    <div className="flagship-card-glow" style={{ background: `radial-gradient(circle at 20% 0%, ${accent}33, transparent 62%)` }} />
                    <div className="flagship-card-top">
                      <span className="flagship-tag" style={{ borderColor: `${accent}55`, color: accent }}>
                        <Sparkles size={11} aria-hidden="true" /> {tag}
                      </span>
                      <span className="flagship-meta">
                        {mod.difficulty} · {mod.estimatedMinutes} min
                      </span>
                    </div>
                    <h3>{mod.title}</h3>
                    <p>{mod.description}</p>
                    <div className="flagship-card-actions">
                      <Link to={`/briefing/${mod.id}`} className="flagship-primary-link">
                        Open Briefing <ArrowUpRight size={15} />
                      </Link>
                      <Link to={`/calibration/${mod.id}`} className="flagship-secondary-link">
                        <Activity size={14} aria-hidden="true" /> Calibrate &amp; Operate
                      </Link>
                    </div>
                  </motion.article>
                );
              })}
            </motion.div>
          </div>
        </section>

        {/* Counter-Scrolling Specialty Kinetic Divider */}
        <KineticTelemetryStrip items={TELEMETRY_MARQUEE_B} reverse speedSec={46} />

        {/* Full Surgical Specialties Catalog */}
        <section className="training-library">
          <div className="academy-wrap">
            <motion.div
              className="library-photo-banner"
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.7 }}
            >
              <div>
                <p className="section-label">Simulation library · 9 Specialties</p>
                <h2>
                  Choose your
                  <br />
                  specialty.
                </h2>
                <p>
                  Progress from basic instrument handling to off-pump coronary bypass and deformable soft-tissue retraction.
                </p>
                <Link to="/library" className="academy-button">
                  Browse all exercises <ArrowUpRight size={18} />
                </Link>
              </div>
            </motion.div>

            <motion.div
              className="home-specialties"
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.15 }}
              variants={staggerContainer}
            >
              {SURGICAL_SPECIALTIES.map((spec) => {
                const count = OPERATION_MODULES.filter(
                  (mod) => mod.specialtyId === spec.id && mod.status === 'available'
                ).length;
                return (
                  <motion.div key={spec.id} variants={fadeUp}>
                    <Link to={`/library/${spec.id}`}>
                      <span>{spec.shortName}</span>
                      <small className={count ? 'has-live' : ''}>
                        {count ? `${count} ${count === 1 ? 'exercise' : 'exercises'}` : 'Planned'}
                      </small>
                      <ArrowUpRight size={17} />
                    </Link>
                  </motion.div>
                );
              })}
            </motion.div>
          </div>
        </section>
      </div>
    </>
  );
}
