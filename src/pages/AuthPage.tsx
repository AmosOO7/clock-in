import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { toFriendlyError } from '../utils/errors';
import LoadingScreen from '../components/LoadingScreen';

type Mode = 'signin' | 'signup';

export default function AuthPage() {
  const { user, profile, loading, signIn, signUpOwner } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<Mode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (loading || (user && !profile)) {
    return <LoadingScreen />;
  }
  if (user && profile) {
    return <Navigate to={profile.role === 'owner' ? '/owner' : '/worker'} replace />;
  }

  function switchMode(m: Mode) {
    setMode(m);
    setError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (mode === 'signup') {
      if (!name.trim()) return setError('Please enter your name.');
      if (password.length < 6) return setError('Password must be at least 6 characters.');
      if (password !== confirm) return setError('Passwords do not match.');
    }

    setBusy(true);
    try {
      if (mode === 'signup') {
        await signUpOwner(name, email, password);
        navigate('/owner');
      } else {
        await signIn(email, password);
        // role redirect happens via the route guard
        navigate('/', { replace: true });
      }
    } catch (err) {
      setError(toFriendlyError(err).message);
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <span className="brand-icon" aria-hidden="true">⏱</span>
          <h1>Clocking In</h1>
          <p className="muted">Tracks shifts, edits, and monthly totals for your team.</p>
        </div>

        <div className="tabs" role="tablist">
          <button
            type="button"
            className={`tab ${mode === 'signin' ? 'active' : ''}`}
            onClick={() => switchMode('signin')}
          >
            Sign in
          </button>
          <button
            type="button"
            className={`tab ${mode === 'signup' ? 'active' : ''}`}
            onClick={() => switchMode('signup')}
          >
            Create owner account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          {mode === 'signup' && (
            <label className="field">
              <span>Full name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Alex Owner"
                autoFocus
              />
            </label>
          )}

          <label className="field">
            <span>Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              autoFocus={mode === 'signin'}
            />
          </label>

          <label className="field">
            <span>Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </label>

          {mode === 'signup' && (
            <label className="field">
              <span>Confirm password</span>
              <input
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="repeat password"
              />
            </label>
          )}

          {error && <div className="form-error">{error}</div>}

          <button type="submit" className="btn primary block" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : 'Sign in'}
          </button>
        </form>

        {mode === 'signin' && (
          <p className="hint center">
            Owners and workers sign in here with the email + password that were used to create
            their account.
          </p>
        )}
      </div>
    </div>
  );
}