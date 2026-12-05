import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Check } from 'lucide-react';
import { OPERATION_MODULES, SURGICAL_SPECIALTIES } from '@astra/simulation-engine';
import { useAstraStore } from '../store/useAstraStore';
import { CosmicStarfieldCanvas } from '../components/landing/CosmicStarfieldCanvas';

const available = OPERATION_MODULES.filter((module) => module.status === 'available');

const cardReveal = {
  hidden: { opacity: 0, y: 18 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const } },
};

export function LibraryPage() {
  const [playableOnly, setPlayableOnly] = useState(false);
  const sessions = useAstraStore((state) => state.localSessions);
  const passed = new Set(sessions.filter((session) => session.passed).map((session) => session.moduleId));
  const specialties = SURGICAL_SPECIALTIES.filter(
    (spec) => !playableOnly || available.some((module) => module.specialtyId === spec.id)
  );

  return (
    <div className="academy academy-cosmic catalog-page">
      <CosmicStarfieldCanvas />
      <div className="academy-wrap academy-section-inner">
        <motion.header
          className="library-photo-banner"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <div>
            <p className="section-label">ASTRA Sim · 3D Training Catalog</p>
            <h1>
              Simulation
              <br />
              library.
            </h1>
            <p>
              Choose a specialty or jump straight into an interactive 3D operation. Each briefing previews the 3D anatomy, surgical instruments, and telemetry rubric.
            </p>
            <a href="#available-exercises" className="academy-button">
              View {available.length} playable exercises <ArrowRight size={17} />
            </a>
          </div>
        </motion.header>

        <section className="catalog-section">
          <div className="catalog-heading">
            <h2>Surgical specialties</h2>
            <div className="catalog-filter" aria-label="Filter specialties" role="group">
              <button type="button" aria-pressed={!playableOnly} onClick={() => setPlayableOnly(false)}>
                All {SURGICAL_SPECIALTIES.length}
              </button>
              <button type="button" aria-pressed={playableOnly} onClick={() => setPlayableOnly(true)}>
                Available now
              </button>
            </div>
          </div>

          <motion.div
            className="specialty-index"
            initial="hidden"
            animate="visible"
            variants={{ visible: { transition: { staggerChildren: 0.05 } } }}
          >
            {specialties.map((spec) => {
              const exercises = available.filter((module) => module.specialtyId === spec.id);
              const completed = exercises.filter((module) => passed.has(module.id)).length;
              return (
                <motion.div key={spec.id} variants={cardReveal} whileHover={{ y: -4 }}>
                  <Link className="index-card" to={`/library/${spec.id}`}>
                    <div className="card-meta">
                      <span className={exercises.length ? 'availability' : ''}>
                        {exercises.length
                          ? `${exercises.length} ${exercises.length === 1 ? 'exercise' : 'exercises'}`
                          : 'Planned'}
                      </span>
                      <ArrowUpRight size={18} />
                    </div>
                    <h3>{spec.name}</h3>
                    <p>{spec.description}</p>
                    <div className="card-meta card-baseline">
                      <span>{spec.difficultyRange}</span>
                      {exercises.length > 0 && (
                        <span>
                          {completed}/{exercises.length} passed
                        </span>
                      )}
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </motion.div>
        </section>

        <section id="available-exercises" className="catalog-section">
          <div className="catalog-heading">
            <h2>Available exercises</h2>
            <p>
              {available.filter((module) => passed.has(module.id)).length} of {available.length} passed on this device
            </p>
          </div>
          <div className="exercise-index">
            {available.map((module) => (
              <Link key={module.id} to={`/briefing/${module.id}`}>
                <strong>
                  {module.title}
                  {passed.has(module.id) && <Check size={16} aria-label="Passed" />}
                </strong>
                <span>{module.difficulty}</span>
                <span>{module.estimatedMinutes} min</span>
                <ArrowUpRight size={18} />
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
