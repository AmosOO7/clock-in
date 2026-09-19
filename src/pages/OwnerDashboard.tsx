import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase/config';
import type { TimeEntry, UserProfile } from '../types';
import { monthBounds } from '../utils/dates';
import { formatHours } from '../utils/time';
import Topbar from '../components/Topbar';
import Toast from '../components/Toast';
import AddWorkerModal from '../components/AddWorkerModal';
import MonthNavigator from '../components/MonthNavigator';
import { ownerEntriesForMonth } from '../services/entries';

export default function OwnerDashboard() {
  const { profile, user } = useAuth();
  // Queries are authorized by the auth uid (user.uid) in Firestore rules, so use
  // that as the source of truth instead of profile data fields.
  const uid = user?.uid;

  // Queries filter on user.uid (the auth identity the rules authorize against);
  // profile.uid is logged below for diagnostics only.
  useEffect(() => {
    if (user) {
      console.log(
        `[clocking-in] user.uid=${user.uid} | profile.uid=${profile?.uid} | profile.role=${profile?.role}`,
      );
    }
  }, [user, profile]);

  const [workers, setWorkers] = useState<UserProfile[]>([]);
  const [monthEntries, setMonthEntries] = useState<TimeEntry[]>([]);
  const [month, setMonth] = useState(() => new Date());
  const [showAdd, setShowAdd] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const { start, end } = monthBounds(month);

  useEffect(() => {
    if (!uid) return;
    // Filter to real worker docs in the query itself - Firestore rules reject the
    // whole query if ANY returned doc is not readable, and the read rule only
    // grants worker profiles whose ownerId matches, so mirror it exactly.
    const q = query(
      collection(db, 'users'),
      where('ownerId', '==', uid),
      where('role', '==', 'worker'),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setLoadError(null);
        const all = snap.docs.map((d) => ({ uid: d.id, ...d.data() }) as UserProfile);
        setWorkers(all.filter((w) => w.role === 'worker'));
      },
      (err) => {
        console.error('Workers query failed:', err);
        setLoadError(`Workers list query: ${err instanceof Error ? err.message : String(err)}`);
      },
    );
    return unsub;
  }, [uid]);

  // All of the owner's shifts for the current month (one query, grouped below)
  useEffect(() => {
    if (!uid) return;
    const unsub = onSnapshot(
      ownerEntriesForMonth(uid, start, end),
      (snap) => {
        setLoadError(null);
        setMonthEntries(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as TimeEntry));
      },
      (err) => {
        console.error('Monthly entries query failed:', err);
        setLoadError(`Monthly totals query: ${err instanceof Error ? err.message : String(err)}`);
      },
    );
    return unsub;
  }, [uid, start, end]);

  function showToast(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(null), 4000);
  }

  function totalFor(workerUid: string): number {
    return monthEntries
      .filter((e) => e.uid === workerUid && e.status === 'closed')
      .reduce((sum, e) => sum + e.hours, 0);
  }

  function daysFor(workerUid: string): number {
    return new Set(monthEntries.filter((e) => e.uid === workerUid).map((e) => e.date)).size;
  }

  return (
    <div className="app">
      <Topbar title="Owner dashboard" />
      <main className="page">
        <div className="page-head">
          <div>
            <h1>Your workers</h1>
            <p className="muted">Totals update live for the selected month. Click a worker to see daily hours and edit history.</p>
          </div>
          <button type="button" className="btn primary" onClick={() => setShowAdd(true)}>
            + Add worker
          </button>
        </div>

        <p className="muted" style={{ fontSize: 12, wordBreak: 'break-all', marginBottom: '1rem' }}>
          [debug] signed in as: {profile?.email || '(no email)'} - auth uid: {user?.uid} - profile uid:{' '}
          {profile?.uid || '(none)'} - role: {profile?.role || '(none)'}
        </p>

        {loadError && (
          <div className="form-error" role="alert" style={{ marginBottom: '1rem' }}>
            Couldn't load data: <strong>{loadError}</strong>. Copy this message - it means a Firestore rule or index is
            blocking the page.
          </div>
        )}

        <MonthNavigator value={month} onChange={setMonth} />

        {monthEntries.length === 0 && workers.length > 0 && (
          <div className="empty-month-note">No shifts recorded in {monthLabelLong(month)} - totals below are 0.</div>
        )}

        {workers.length === 0 ? (
          <div className="empty-state card">
            <p className="empty-icon" aria-hidden="true">👷</p>
            <h2>No workers yet</h2>
            <p className="muted">Add your first worker by email - they’ll get a sign-in account instantly.</p>
            <button type="button" className="btn primary" onClick={() => setShowAdd(true)}>
              + Add worker
            </button>
          </div>
        ) : (
          <ul className="worker-list">
            {workers.map((w) => (
              <li key={w.uid}>
                <Link to={`/owner/worker/${w.uid}`} className="worker-card card">
                  <div className="worker-avatar" aria-hidden="true">
                    {(w.displayName || '?').slice(0, 1).toUpperCase()}
                  </div>
                  <div className="worker-info">
                    <span className="worker-name">{w.displayName || 'Unnamed worker'}</span>
                    <span className="worker-email">{w.email}</span>
                  </div>
                  <div className="worker-stats">
                    <div className="stat">
                      <span className="stat-label">{monthLabelShort(month)} total</span>
                      <span className="stat-value">{formatHours(totalFor(w.uid))}</span>
                    </div>
                    <div className="stat">
                      <span className="stat-label">Days worked</span>
                      <span className="stat-value">{daysFor(w.uid)}</span>
                    </div>
                  </div>
                  <span className="chevron" aria-hidden="true">›</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>

      {showAdd && (
        <AddWorkerModal
          onClose={() => setShowAdd(false)}
          onAdded={() => {
            setShowAdd(false);
            showToast('Worker account created - they can sign in now.');
          }}
        />
      )}
      <Toast message={toast} />
    </div>
  );
}

function monthLabelShort(d: Date): string {
  return d.toLocaleDateString(undefined, { month: 'short' });
}

function monthLabelLong(d: Date): string {
  return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}