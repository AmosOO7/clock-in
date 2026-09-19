import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { toFriendlyError } from '../utils/errors';

export default function Topbar({ title }: { title?: string }) {
  const { user, profile, signOut } = useAuth();
  const navigate = useNavigate();

  async function handleSignOut() {
    try {
      await signOut();
      navigate('/auth');
    } catch (err) {
      alert(toFriendlyError(err).message);
    }
  }

  return (
    <header className="topbar">
      <div className="brand">
        <Link to="/" aria-label="Home">
          <span className="brand-icon" aria-hidden="true">⏱</span>
          <span>Clocking&nbsp;In</span>
        </Link>
      </div>
      {title && <span className="topbar-title">{title}</span>}
      <div className="topbar-user">
        {profile && (
          <div className="chip">
            <span className="chip-name">{profile.displayName}</span>
            <span className={`role-badge ${profile.role}`}>{profile.role}</span>
          </div>
        )}
        {user && (
          <button type="button" className="btn ghost" onClick={handleSignOut}>
            Sign out
          </button>
        )}
      </div>
    </header>
  );
}