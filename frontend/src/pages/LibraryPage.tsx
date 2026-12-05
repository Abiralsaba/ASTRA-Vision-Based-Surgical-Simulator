import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Check } from 'lucide-react';
import { OPERATION_MODULES, SURGICAL_SPECIALTIES } from '@astra/simulation-engine';
import { useAstraStore } from '../store/useAstraStore';

const available = OPERATION_MODULES.filter(module => module.status === 'available');

export function LibraryPage() {
  const [playableOnly, setPlayableOnly] = useState(false);
  const sessions = useAstraStore(state => state.localSessions);
  const passed = new Set(sessions.filter(session => session.passed).map(session => session.moduleId));
  const specialties = SURGICAL_SPECIALTIES.filter(spec => !playableOnly || available.some(module => module.specialtyId === spec.id));
  return (
    <div className="academy catalog-page">
      <div className="academy-wrap">
        <header className="library-photo-banner">
          <div><p className="section-label">ASTRA Sim</p><h1>Simulation<br />library.</h1>
            <p>Choose a specialty or go straight to an exercise. Each briefing covers the instruments, gestures and objectives for your session.</p>
            <a href="#available-exercises" className="academy-button">View {available.length} exercises <ArrowRight size={17} /></a>
          </div>
        </header>
        <section className="catalog-section">
          <div className="catalog-heading"><h2>Surgical specialties</h2>
            <div className="catalog-filter" aria-label="Filter specialties" role="group">
              <button type="button" aria-pressed={!playableOnly} onClick={() => setPlayableOnly(false)}>All {SURGICAL_SPECIALTIES.length}</button>
              <button type="button" aria-pressed={playableOnly} onClick={() => setPlayableOnly(true)}>Available now</button>
            </div>
          </div>
          <div className="specialty-index">
            {specialties.map(spec => {
              const exercises = available.filter(module => module.specialtyId === spec.id);
              const completed = exercises.filter(module => passed.has(module.id)).length;
              return (
                <Link className="index-card" to={'/library/' + spec.id} key={spec.id}>
                  <div className="card-meta"><span className={exercises.length ? 'availability' : ''}>{exercises.length ? exercises.length + (exercises.length === 1 ? ' exercise' : ' exercises') : 'Planned'}</span><ArrowUpRight size={18} /></div>
                  <h3>{spec.name}</h3><p>{spec.description}</p>
                  <div className="card-meta card-baseline"><span>{spec.difficultyRange}</span>{exercises.length > 0 && <span>{completed}/{exercises.length} passed</span>}</div>
                </Link>
              );
            })}
          </div>
        </section>
        <section id="available-exercises" className="catalog-section">
          <div className="catalog-heading"><h2>Available exercises</h2><p>{available.filter(module => passed.has(module.id)).length} of {available.length} passed on this device</p></div>
          <div className="exercise-index">
            {available.map(module => <Link key={module.id} to={'/briefing/' + module.id}>
              <strong>{module.title}{passed.has(module.id) && <Check size={16} aria-label="Passed" />}</strong>
              <span>{module.difficulty}</span><span>{module.estimatedMinutes} min</span><ArrowUpRight size={18} />
            </Link>)}
          </div>
        </section>
      </div>
    </div>
  );
}
