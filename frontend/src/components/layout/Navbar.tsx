import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  ChevronRight,
  LogOut,
  Menu,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useAstraStore } from '../../store/useAstraStore';

const NAV_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Simulation Library', to: '/library' },
  { label: 'Anatomy Lab', to: '/briefing/cardio-anatomy-lab' },
  { label: 'Training', to: '/library/basic-skills' },
  { label: 'CV Lab', to: '/diagnostics' },
  { label: 'Dashboard', to: '/dashboard' },
  { label: 'About', to: '/#about' },
];

export function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout, reducedMotion, toggleReducedMotion } = useAstraStore();

  const isActive = (to: string) => {
    if (to === '/') return location.pathname === '/';
    if (to.startsWith('/#')) return false;
    return location.pathname.startsWith(to);
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 border-b border-slate-800/70 bg-[#050811]/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* ASTRA Brand Mark */}
        <Link to="/" className="group flex items-center gap-3">
          <div className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-400/35 bg-gradient-to-br from-cyan-500/20 via-teal-500/10 to-slate-900 shadow-[0_0_20px_rgba(0,229,255,0.2)] transition group-hover:border-cyan-300/60">
            <svg viewBox="0 0 28 28" className="h-5 w-5 text-cyan-300" fill="none">
              <path
                d="M14 3L24 22.5H19.4L14 11.8L8.6 22.5H4L14 3Z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <circle cx="14" cy="18.5" r="2.2" fill="#10B981" />
            </svg>
          </div>
          <div className="leading-tight">
            <span className="font-display block text-base font-bold tracking-[0.14em] text-slate-50">
              ASTRA
            </span>
            <span className="block text-[10px] font-medium tracking-[0.18em] text-cyan-400/80 uppercase">
              Surgical Simulator
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1 rounded-full border border-slate-800/80 bg-slate-950/60 p-1 lg:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.label}
              to={link.to}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                isActive(link.to)
                  ? 'bg-cyan-500/15 text-cyan-300 shadow-[inset_0_0_0_1px_rgba(0,229,255,0.3)]'
                  : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Actions */}
        <div className="hidden items-center gap-2.5 lg:flex">
          <button
            type="button"
            onClick={toggleReducedMotion}
            title="Toggle Reduced Motion"
            className={`rounded-full border px-2.5 py-1.5 text-[11px] font-medium transition ${
              reducedMotion
                ? 'border-teal-500/50 bg-teal-500/15 text-teal-200'
                : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Activity className="inline h-3.5 w-3.5 mr-1" />
            {reducedMotion ? 'Motion: Calm' : 'Motion: Full'}
          </button>

          {user ? (
            <div className="flex items-center gap-2 rounded-full border border-slate-800 bg-slate-900/70 py-1 pl-3 pr-1.5">
              <div className="flex items-center gap-1.5 text-xs text-slate-200">
                {user.role === 'instructor' ? (
                  <ShieldCheck className="h-3.5 w-3.5 text-teal-400" />
                ) : (
                  <User className="h-3.5 w-3.5 text-cyan-400" />
                )}
                <span className="max-w-[110px] truncate font-medium">{user.fullName}</span>
                <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] uppercase text-cyan-300">
                  {user.role}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate('/');
                }}
                title="Sign Out"
                className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-rose-300"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <Link
              to="/auth"
              className="rounded-full border border-slate-700/80 px-4 py-1.5 text-xs font-medium text-slate-200 transition hover:border-cyan-400/50 hover:text-white"
            >
              Sign In
            </Link>
          )}

          <Link
            to="/library"
            className="astra-glow-emerald inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:brightness-110"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Launch Simulator
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="rounded-lg border border-slate-800 p-2 text-slate-300 lg:hidden"
          aria-label="Toggle Menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-800 bg-[#070d1b] px-4 py-4 lg:hidden">
          <div className="flex flex-col gap-1.5">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.label}
                to={link.to}
                onClick={() => setMobileOpen(false)}
                className={`rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                  isActive(link.to)
                    ? 'bg-cyan-500/15 text-cyan-300'
                    : 'text-slate-300 hover:bg-slate-800/60'
                }`}
              >
                {link.label}
              </Link>
            ))}
            <div className="mt-3 flex items-center gap-2 border-t border-slate-800 pt-3">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setMobileOpen(false);
                  }}
                  className="flex-1 rounded-xl border border-slate-700 py-2 text-xs font-medium text-slate-200"
                >
                  Sign Out ({user.fullName})
                </button>
              ) : (
                <Link
                  to="/auth"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 rounded-xl border border-slate-700 py-2 text-center text-xs font-medium text-slate-200"
                >
                  Sign In
                </Link>
              )}
              <Link
                to="/library"
                onClick={() => setMobileOpen(false)}
                className="flex-1 rounded-xl bg-emerald-500 py-2 text-center text-xs font-semibold text-slate-950"
              >
                Launch Simulator
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
