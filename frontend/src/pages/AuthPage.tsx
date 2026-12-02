import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Lock, Mail, ShieldCheck, User, Building2 } from 'lucide-react';
import { astraApi } from '../services/api';
import { useAstraStore } from '../store/useAstraStore';

export function AuthPage() {
  const navigate = useNavigate();
  const { setAuth } = useAstraStore();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('student@astra.edu');
  const [password, setPassword] = useState('AstraStudent2026!');
  const [fullName, setFullName] = useState('');
  const [institution, setInstitution] = useState('ASTRA Teaching Hospital');
  const [role, setRole] = useState<'student' | 'instructor'>('student');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res =
        mode === 'login'
          ? await astraApi.login(email, password)
          : await astraApi.register({ email, password, fullName, role, institution });
      setAuth(res.token, res.user);
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#050811] px-4 pt-24 pb-16">
      <div className="astra-glass w-full max-w-md rounded-3xl p-8">
        <div className="text-center">
          <span className="font-mono-tech text-[11px] uppercase tracking-[0.25em] text-cyan-400">
            ASTRA Academic Portal
          </span>
          <h1 className="font-display mt-2 text-2xl font-bold text-white">
            {mode === 'login' ? 'Sign In to Your Account' : 'Create Training Account'}
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Persist training sessions, personal bests, replays, and instructor assignments in MySQL.
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="mt-6 grid grid-cols-2 gap-1 rounded-full border border-slate-800 bg-slate-950/70 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`rounded-full py-2 text-xs font-semibold transition ${
              mode === 'login' ? 'bg-cyan-500/20 text-cyan-200' : 'text-slate-400 hover:text-white'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`rounded-full py-2 text-xs font-semibold transition ${
              mode === 'register' ? 'bg-cyan-500/20 text-cyan-200' : 'text-slate-400 hover:text-white'
            }`}
          >
            Register
          </button>
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-300">Full Name</label>
                <div className="relative mt-1">
                  <User className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-500" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Dr. Nadia Rahman"
                    className="w-full rounded-xl border border-slate-800 bg-slate-950/80 py-2.5 pr-3 pl-9 text-sm text-white outline-none focus:border-cyan-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300">Institution</label>
                <div className="relative mt-1">
                  <Building2 className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-500" />
                  <input
                    type="text"
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950/80 py-2.5 pr-3 pl-9 text-sm text-white outline-none focus:border-cyan-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300">Role</label>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  {(
                    [
                      ['student', 'Medical Student'],
                      ['instructor', 'Surgical Instructor'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setRole(val)}
                      className={`rounded-xl border py-2 text-xs font-semibold transition ${
                        role === val
                          ? 'border-cyan-400/70 bg-cyan-500/15 text-cyan-200'
                          : 'border-slate-800 bg-slate-950/60 text-slate-400'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300">Email Address</label>
            <div className="relative mt-1">
              <Mail className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-500" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-800 bg-slate-950/80 py-2.5 pr-3 pl-9 text-sm text-white outline-none focus:border-cyan-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">Password</label>
            <div className="relative mt-1">
              <Lock className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-500" />
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-800 bg-slate-950/80 py-2.5 pr-3 pl-9 text-sm text-white outline-none focus:border-cyan-400"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="astra-glow-emerald inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 py-3 text-sm font-semibold text-slate-950 transition hover:brightness-110 disabled:opacity-60"
          >
            {loading ? 'Authenticating...' : mode === 'login' ? 'Sign In' : 'Create Account'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        {/* Quick Seeded Demo Account Fillers */}
        {mode === 'login' && (
          <div className="mt-6 border-t border-slate-800 pt-4">
            <p className="font-mono-tech text-[10px] uppercase tracking-wider text-slate-500">
              Seeded Local Development Accounts
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setEmail('student@astra.edu');
                  setPassword('AstraStudent2026!');
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950/70 py-2 text-xs text-cyan-300 hover:border-cyan-400/50"
              >
                <User className="h-3.5 w-3.5" /> Student Demo
              </button>
              <button
                type="button"
                onClick={() => {
                  setEmail('instructor@astra.edu');
                  setPassword('AstraInstructor2026!');
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950/70 py-2 text-xs text-teal-300 hover:border-teal-400/50"
              >
                <ShieldCheck className="h-3.5 w-3.5" /> Instructor Demo
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
