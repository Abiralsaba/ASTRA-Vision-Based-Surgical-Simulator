import { Link } from 'react-router-dom';
import { Activity, ArrowUpRight, ChartNoAxesColumn } from 'lucide-react';
import { useAstraStore } from '../../store/useAstraStore';
import { HeroHeartScene } from '../three/HeroHeartScene';
import './landing-hero.css';

const heartImage = '/images/glass-heart.webp';
const pulseBars = [34, 57, 79, 39, 63, 92, 45, 74, 53, 86, 37, 58, 76, 43, 66];

export function LandingHero() {
  const user = useAstraStore((state) => state.user);

  return (
    <section className="cardiac-stage" aria-labelledby="cardiac-title">
      <div className="cardiac-hero">
        <header className="cardiac-header">
          <Link className="cardiac-brand" to="/" aria-label="ASTRA Surgical Simulator home">
            <span className="cardiac-mark" aria-hidden="true">✚</span>
            ASTRA SURGICAL
          </Link>
          <nav aria-label="Main navigation">
            <Link to="/library">Library</Link>
            <a href="#about">About</a>
            <Link to={user ? '/dashboard' : '/auth'}>{user ? 'Dashboard' : 'Sign in'}</Link>
          </nav>
        </header>

        <div className="cardiac-intro">
          <p>Hands-on surgical training through interactive anatomy and simulation.</p>
          <a href="#training-demo">How it works <ArrowUpRight aria-hidden="true" size={12} /></a>
        </div>

        <h1 id="cardiac-title" className="cardiac-title">
          <span>Stronger</span>{' '}
          <span>Hearts –</span>{' '}
          <span>Longer Lives</span>
        </h1>

        <HeroHeartScene />

        <div className="cardiac-panel cardiac-status" aria-hidden="true">
          <span className="cardiac-label"><ChartNoAxesColumn /> Blood Status</span>
          <small>Simulation</small>
          <div className="cardiac-bars">
            {pulseBars.map((height, index) => <i key={index} style={{ height: height + '%' }} />)}
          </div>
        </div>

        <div className="cardiac-panel cardiac-rate" aria-hidden="true">
          <span className="cardiac-label"><Activity /> Heart Rate</span>
          <small>Simulation</small>
          <div className="cardiac-trace">
            <svg viewBox="0 0 100 26" fill="none" aria-hidden="true">
              <path d="M1 14 Q6 8 12 14 T23 13 Q30 -2 36 14 T50 14 Q59 -1 67 13 T83 14 Q89 7 96 13" stroke="currentColor" strokeWidth="1.7" />
              <circle cx="96" cy="13" r="3" fill="#88cf58" />
            </svg>
            <strong>80<small>BPM</small></strong>
          </div>
        </div>

        <Link className="cardiac-preview" to="/briefing/cardio-anatomy-lab">
          <span>Explore the<br />cardiac anatomy lab</span>
          <span className="cardiac-thumbnail"><img src={heartImage} alt="" /><ArrowUpRight size={12} aria-hidden="true" /></span>
        </Link>

        <div className="cardiac-action">
          <p>Practice surgical skills<br />with your own hands.</p>
          <Link to="/calibration/basic-pick-place">Start simulation</Link>
        </div>
      </div>
    </section>
  );
}
