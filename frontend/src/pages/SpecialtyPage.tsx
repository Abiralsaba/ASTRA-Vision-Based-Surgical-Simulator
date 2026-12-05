import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { getModulesBySpecialty, getSpecialtyById } from '@astra/simulation-engine';
import { useAstraStore } from '../store/useAstraStore';
import { CosmicStarfieldCanvas } from '../components/landing/CosmicStarfieldCanvas';

const availability = { available: 'Available now', planned: 'Planned', in_development: 'In development' };

export function SpecialtyPage() {
  const { specialtyId = 'basic-skills' } = useParams();
  const specialty = getSpecialtyById(specialtyId);
  const modules = getModulesBySpecialty(specialtyId);
  const sessions = useAstraStore((state) => state.localSessions);

  return (
    <div className="academy academy-cosmic catalog-page">
      <CosmicStarfieldCanvas />
      <div className="academy-wrap academy-section-inner">
        <Link to="/library" className="academy-textlink">
          <ArrowLeft size={16} /> Simulation library
        </Link>
        <motion.header
          className="specialty-intro"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div>
            <p className="section-label">Specialty track</p>
            <h1>{specialty?.name ?? 'Specialty not found'}</h1>
          </div>
          {specialty && (
            <div>
              <p>{specialty.description}</p>
              <p className="specialty-difficulty">{specialty.difficultyRange}</p>
            </div>
          )}
        </motion.header>

        {specialty && (
          <section className="catalog-section">
            <div className="catalog-heading">
              <h2>Training modules</h2>
              <p>{modules.filter((module) => module.status === 'available').length} available now</p>
            </div>
            <div className="module-list">
              {modules.map((module, idx) => {
                const attempts = sessions.filter((session) => session.moduleId === module.id);
                const best = attempts.length
                  ? `${Math.max(...attempts.map((session) => session.overallScore)).toFixed(1)}%`
                  : '—';
                return (
                  <motion.article
                    className="module-card"
                    key={module.id}
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, delay: idx * 0.06 }}
                    whileHover={{ y: -4 }}
                  >
                    <div className="card-meta">
                      <span className={module.status === 'available' ? 'availability' : ''}>
                        {availability[module.status]}
                      </span>
                      <span>
                        {module.difficulty} · {module.estimatedMinutes} min
                      </span>
                    </div>
                    <h3>{module.title}</h3>
                    <p>{module.description}</p>
                    <details>
                      <summary>Learning objectives and skills</summary>
                      <ul>
                        {module.learningObjectives.map((objective) => (
                          <li key={objective}>{objective}</li>
                        ))}
                      </ul>
                      <p>{module.requiredSkills.join(' · ')}</p>
                    </details>
                    <div className="module-bottom">
                      <div className="card-meta">
                        <span>
                          {attempts.some((session) => session.passed)
                            ? 'Completed'
                            : attempts.length
                              ? 'Attempted'
                              : 'Not started'}
                        </span>
                        <span>Personal best {best}</span>
                      </div>
                      {module.status === 'available' && (
                        <Link to={`/briefing/${module.id}`} className="academy-button">
                          Open briefing <ArrowUpRight size={16} />
                        </Link>
                      )}
                    </div>
                  </motion.article>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
