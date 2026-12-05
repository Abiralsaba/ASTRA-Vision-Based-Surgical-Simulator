import { Link } from 'react-router-dom';

export function Footer() {
  return (
    <footer className="academy academy-footer">
      <div className="academy-wrap">
        <div className="footer-main">
          <div><Link to="/" className="footer-brand">✚ ASTRA</Link><p>Vision-based surgical education<br />for students and educators.</p></div>
          <nav aria-label="Training resources"><h2>Explore</h2>
            <Link to="/library">Simulation library</Link><Link to="/briefing/cardio-anatomy-lab">Cardiac anatomy lab</Link>
            <Link to="/library/basic-skills">Basic surgical skills</Link><Link to="/diagnostics">Vision diagnostics</Link>
          </nav>
          <nav aria-label="Account and project"><h2>Platform</h2>
            <Link to="/#about">About ASTRA</Link><Link to="/dashboard">Student &amp; instructor dashboard</Link><Link to="/auth">Sign in or create an account</Link>
          </nav>
        </div>
        <div className="footer-legal"><span>© {new Date().getFullYear()} ASTRA</span>
          <p>For education and research. Simulation scores measure performance in ASTRA exercises and carry no clinical certification.</p>
          <a href="/models/cardiac-hero-credit.txt">Model credits</a>
        </div>
      </div>
    </footer>
  );
}
