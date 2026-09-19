import { useState, type FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { toFriendlyError } from '../utils/errors';

interface Props {
  onClose: () => void;
  onAdded: () => void;
}

export default function AddWorkerModal({ onClose, onAdded }: Props) {
  const { addWorker, profile } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Please enter the worker’s name.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Temporary password must be at least 6 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      await addWorker(name, email, password);
      onAdded();
    } catch (err) {
      setError(toFriendlyError(err).message);
      setBusy(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="Add worker" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>Add a worker</h2>
          <button type="button" className="btn ghost" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <form onSubmit={handleSubmit}>
          <p className="hint">
            The worker gets a sign-in account with the email you enter and the temporary password
            you choose. Share the password with them - they can change it from their dashboard.
          </p>

          <label className="field">
            <span>Full name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Jane Doe"
              autoFocus
            />
          </label>

          <label className="field">
            <span>Email (their sign-in)</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="jane@company.com"
            />
          </label>

          <label className="field">
            <span>Temporary password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="at least 6 characters"
            />
          </label>

          <label className="field">
            <span>Confirm password</span>
            <input
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="repeat the password"
            />
          </label>

          {error && <div className="form-error">{error}</div>}

          <div className="modal-actions">
            <button type="button" className="btn ghost" onClick={onClose} disabled={busy}>
              Cancel
            </button>
            <button type="submit" className="btn primary" disabled={busy}>
              {busy ? 'Creating…' : 'Register worker'}
            </button>
          </div>
        </form>
        {profile && <p className="hint small">Registered to: {profile.displayName}</p>}
      </div>
    </div>
  );
}