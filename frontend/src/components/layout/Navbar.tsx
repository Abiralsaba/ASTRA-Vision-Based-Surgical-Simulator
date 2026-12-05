import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAstraStore } from '../../store/useAstraStore';

const navLinks = [
  ['Home', '/'], ['Library', '/library'], ['Anatomy lab', '/briefing/cardio-anatomy-lab'],
  ['Training', '/library/basic-skills'], ['CV lab', '/diagnostics'], ['Dashboard', '/dashboard'],
];

export function Navbar() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { user, logout, reducedMotion, toggleReducedMotion } = useAstraStore();

  return <header className="platform-header">
    <div className="platform-bar">
      <Link to="/" className="platform-brand" onClick={() => setOpen(false)}>✚ ASTRA SURGICAL</Link>
      <button type="button" className="nav-toggle" aria-label={open ? 'Close navigation' : 'Open navigation'}
        aria-expanded={open} aria-controls="platform-navigation" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
      <nav aria-label="Main navigation" id="platform-navigation" className={open ? 'is-open' : ''}>
        {navLinks.map(([label, to]) => <NavLink key={to} to={to} end onClick={() => setOpen(false)}>{label}</NavLink>)}
        <Link to="/#about" onClick={() => setOpen(false)}>About</Link>
        <button type="button" onClick={toggleReducedMotion} aria-pressed={reducedMotion}>Reduced motion</button>
        {user ? <button type="button" title={user.fullName + ' · ' + user.role} onClick={() => {
          logout(); setOpen(false); navigate('/');
        }}>Sign out</button> : <Link to="/auth" onClick={() => setOpen(false)}>Sign in</Link>}
        <Link to="/library" className="nav-launch" onClick={() => setOpen(false)}>Launch simulator</Link>
      </nav>
    </div>
  </header>;
}
