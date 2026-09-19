import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="app">
      <main className="page">
        <div className="empty-state card">
          <p className="empty-icon" aria-hidden="true">🧭</p>
          <h2>Page not found</h2>
          <p className="muted">That page doesn't exist.</p>
          <Link to="/" className="btn primary">Go home</Link>
        </div>
      </main>
    </div>
  );
}