import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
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
    <div className="academy portal-page">
      <div className="academy-wrap portal-layout">
        <aside className="portal-art">
          <p className="section-label">ASTRA Academic Portal</p>
          <h2>Your training <br />record.</h2>
          <p>Return to your sessions, review personal bests, and follow assignments from your instructor.</p>
        </aside>
        <section className="portal-form" aria-labelledby="account-title">
          <h1 id="account-title">{mode === 'login' ? 'Sign in.' : 'Create an account.'}</h1>
          <div className="catalog-filter" role="group" aria-label="Account access">
            {(['login', 'register'] as const).map(option => <button key={option} type="button"
              aria-pressed={mode === option} onClick={() => { setMode(option); setError(null); }}>
              {option === 'login' ? 'Sign in' : 'Register'}
            </button>)}
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <form onSubmit={handleSubmit}>
            {mode === 'register' && <>
              <label>Full name<input autoComplete="name" required value={fullName}
                onChange={e => setFullName(e.target.value)} /></label>
              <label>Institution<input autoComplete="organization" value={institution}
                onChange={e => setInstitution(e.target.value)} /></label>
              <fieldset><legend>Training role</legend><div className="role-options">
                {(['student', 'instructor'] as const).map(option => <label key={option}>
                  <input type="radio" name="training-role" checked={role === option} onChange={() => setRole(option)} />
                  {option === 'student' ? 'Medical student' : 'Surgical instructor'}
                </label>)}
              </div></fieldset>
            </>}
            <label>Email address<input type="email" autoComplete="username" required value={email}
              onChange={e => setEmail(e.target.value)} /></label>
            <label>Password<input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required minLength={8} value={password} onChange={e => setPassword(e.target.value)} /></label>
            <button type="submit" className="academy-button" disabled={loading}>
              {loading ? 'Authenticating…' : mode === 'login' ? 'Sign in' : 'Create account'}<ArrowRight size={17} />
            </button>
          </form>
          {mode === 'login' && <div className="demo-accounts"><span>Use a demo account</span>
            <button type="button" onClick={() => { setEmail('student@astra.edu'); setPassword('AstraStudent2026!'); }}>Student</button>
            <button type="button" onClick={() => { setEmail('instructor@astra.edu'); setPassword('AstraInstructor2026!'); }}>Instructor</button>
          </div>}
        </section>
      </div>
    </div>
  );
}
