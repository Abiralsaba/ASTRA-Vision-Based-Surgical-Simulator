import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, BookOpen, Box, Hand, Pill } from 'lucide-react';
import { OPERATION_MODULES, SURGICAL_SPECIALTIES } from '@astra/simulation-engine';
import { LandingHero } from '../components/landing/LandingHero';
import { GestureVisualizer } from '../components/landing/GestureVisualizer';
import '../components/landing/academy.css';

const disciplines = [
  { name: 'ASTRA Sim', icon: Hand, description: 'Practice instrument handling and surgical tasks using your webcam.', href: '/library' },
  { name: 'ASTRA Anatomy', icon: Box, description: 'Rotate anatomical models and identify structures in three dimensions.', href: '/#anatomy' },
  { name: 'ASTRA Rx', icon: Pill, description: 'Study medication choices, interactions and contraindications in educational cases.' },
  { name: 'ASTRA Clinical', icon: BookOpen, description: 'Work through virtual patient histories, findings and clinical decisions.' },
];

export function LandingPage() {
  return (
    <>
      <LandingHero />
      <div className="academy">
        <section id="about" className="academy-wrap academy-section">
          <div className="section-heading">
            <div><p className="section-label">The platform</p><h2>Medicine in practice.</h2></div>
            <p>ASTRA brings surgical simulation and anatomy into the browser, with medication science and clinical reasoning on the roadmap.</p>
          </div>
          <div className="discipline-list">
            {disciplines.map(({ name, icon: Icon, description, href }) => (
              <article key={name}>
                <div className="discipline-top"><Icon aria-hidden="true" />{!href && <small>Planned</small>}</div>
                <h3>{href ? <Link to={href}>{name}<ArrowUpRight size={19} aria-hidden="true" /></Link> : name}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="anatomy" className="anatomy-feature">
          <div className="academy-wrap anatomy-layout">
            <figure className="specimen">
              <div className="specimen-field"><img src="/images/glass-heart.webp" width="1068" height="1448"
                alt="Crystal heart sculpture with a deep blue apex and clear branching vessels" loading="lazy" decoding="async" /></div>
              <figcaption><span>Human heart</span><span>Crystal study</span></figcaption>
            </figure>
            <div className="anatomy-copy">
              <p className="section-label">ASTRA Anatomy</p>
              <h2>Inside <br />the heart.</h2>
              <p>Follow the curve of the aorta and trace the vessels across the heart’s surface. In the cardiac lab, rotate the model and test how well you can identify each structure.</p>
              <Link to="/briefing/cardio-anatomy-lab" className="academy-button">Enter the cardiac lab <ArrowUpRight size={18} /></Link>
            </div>
          </div>
        </section>

        <section id="training-demo" className="academy-wrap academy-section">
          <div className="section-heading">
            <div><p className="section-label">ASTRA Sim</p><h2>From hand to instrument.</h2></div>
            <p>Your webcam tracks 21 landmarks on each hand. Pinching your thumb and index finger together closes the virtual grasper. Camera frames stay on your device.</p>
          </div>
          <GestureVisualizer />
          <div className="practice-steps">
            <div><h3>Calibrate</h3><p>Set a comfortable hand position and pinch range before your first exercise.</p></div>
            <div><h3>Practice</h3><p>Follow guided prompts, repeat a drill at your own pace, or try examination mode.</p></div>
            <div><h3>Review</h3><p>Use your session report to compare accuracy, stability and movement efficiency.</p></div>
          </div>
          <Link to="/calibration/basic-pick-place" className="academy-textlink">Start hand calibration <ArrowRight size={17} /></Link>
        </section>

        <section className="training-library">
          <div className="academy-wrap">
            <div className="library-photo-banner">
              <div><p className="section-label">Simulation library</p><h2>Choose your<br />specialty.</h2>
                <Link to="/library" className="academy-button">Browse the library <ArrowUpRight size={18} /></Link>
              </div>
            </div>
            <div className="home-specialties">
              {SURGICAL_SPECIALTIES.map(spec => {
                const count = OPERATION_MODULES.filter(mod => mod.specialtyId === spec.id && mod.status === 'available').length;
                return <Link to={'/library/' + spec.id} key={spec.id}>
                  <span>{spec.shortName}</span><small>{count ? count + (count === 1 ? ' exercise' : ' exercises') : 'Planned'}</small><ArrowUpRight size={17} />
                </Link>;
              })}
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
