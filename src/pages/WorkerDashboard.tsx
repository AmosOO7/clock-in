import { useEffect, useState, type FormEvent } from 'react';
import { onSnapshot } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import type { TimeEntry } from '../types';
import { formatDateKey, formatOutLabel, formatTime, monthBounds, sameLocalDay, toDateKey } from '../utils/dates';
import { elapsedLabel, formatHours } from '../utils/time';
import { toFriendlyError } from '../utils/errors';
import Topbar from '../components/Topbar';
import Toast from '../components/Toast';
import MonthNavigator from '../components/MonthNavigator';
import EditEntryModal from '../components/EditEntryModal';
import {
  closeEntry,
  createOpenEntry,
  editEntry,
  entriesForMonth,
  entryFromDoc,
  openEntryQuery,
} from '../services/entries';

export default function WorkerDashboard() {
  const { profile, user, changePassword } = useAuth();
  // Queries are authorized by the auth uid (user.uid) in Firestore rules, so use
  // that as the source of truth instead of profile data fields.
  const uid = user?.uid;
  const ownerId = profile?.ownerId;

  const [openEntry, setOpenEntry] = useState<TimeEntry | null>(null);
  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [monthLoaded, setMonthLoaded] = useState(false);
  const [month, setMonth] = useState(() => new Date());
  const [now, setNow] = useState(() => Date.now());
  const [editing, setEditing] = useState<TimeEntry | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState<string | null>(null);

  // Watch for an open (in-progress) shift
  useEffect(() => {
    if (!uid) return;
    const unsub = onSnapshot(
      openEntryQuery(uid),
      (snap) => {
        setOpenEntry(snap.docs.length ? entryFromDoc(snap.docs[0].id, snap.docs[0].data() as Record<string, unknown>) : null);
      },
      (err) => {
        console.error('Open entry query failed:', err);
      },
    );
    return unsub;
  }, [uid]);

  // Live ticking timer while clocked in
  const openId = openEntry?.id;
  useEffect(() => {
    if (!openId) return;
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [openId]);

  // History for the selected month
  const { start, end } = monthBounds(month);
  useEffect(() => {
    if (!uid) return;
    const unsub = onSnapshot(
      entriesForMonth(uid, start, end),
      (snap) => {
        setMonthLoaded(true);
        setEntries(snap.docs.map((d) => entryFromDoc(d.id, d.data() as Record<string, unknown>)));
      },
      (err) => {
        console.error('Month entries query failed:', err);
        setMonthLoaded(true);
      },
    );
    return unsub;
  }, [uid, start, end]);

  // Switching months clears the previous month's data immediately so stale
  // shifts never appear under the wrong month.
  function changeMonth(d: Date) {
    setMonth(d);
    setEntries([]);
    setMonthLoaded(false);
  }

  function showToast(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(null), 4000);
  }

  async function handleClockIn() {
    if (!uid || !ownerId || busy || openEntry) return;
    setBusy(true);
    try {
      await createOpenEntry(uid, ownerId);
      showToast('Clocked in - have a great shift!');
    } catch (err) {
      showToast(toFriendlyError(err).message);
    } finally {
      setBusy(false);
    }
  }

  async function handleClockOut() {
    if (!openEntry || busy) return;
    setBusy(true);
    try {
      await closeEntry(openEntry.id);
      showToast('Clocked out. Shift saved.');
    } catch (err) {
      showToast(toFriendlyError(err).message);
    } finally {
      setBusy(false);
    }
  }

  async function handleEditSaved(clockInMs: number, clockOutMs: number, dateKey: string) {
    if (!editing) return;
    try {
      await editEntry(editing, clockInMs, clockOutMs, dateKey);
      setEditing(null);
      showToast('Shift updated - the change is visible to your owner.');
    } catch (err) {
      showToast(toFriendlyError(err).message);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setPwMsg(null);
    if (newPw.length < 6) {
      setPwMsg('New password must be at least 6 characters.');
      return;
    }
    setPwBusy(true);
    try {
      await changePassword(currentPw, newPw);
      setPwMsg('Password updated.');
      setCurrentPw('');
      setNewPw('');
    } catch (err) {
      setPwMsg(toFriendlyError(err).message);
    } finally {
      setPwBusy(false);
    }
  }

  const closedEntries = entries.filter((e) => e.status === 'closed');

  return (
    <div className="app">
      <Topbar title="Worker dashboard" />
      <main className="page">
        <div className="page-head">
          <div>
            <h1>Hey {profile?.displayName?.split(' ')[0] ?? 'there'} 👋</h1>
            <p className="muted">Clock in when you start, clock out when you're done.</p>
          </div>
        </div>

        {/* Clock card */}
        <div className={`clock-card card ${openEntry ? 'is-open' : ''}`}>
          <div className="clock-status">
            <span className={`status-dot ${openEntry ? 'on' : ''}`} aria-hidden="true" />
            <span>{openEntry ? 'You are clocked in' : 'Not clocked in'}</span>
          </div>

          {openEntry ? (
            <>
              <div className="clock-time">{elapsedLabel(openEntry.clockIn, now)}</div>
              <p className="muted">
                {sameLocalDay(openEntry.clockIn, now)
                  ? `Since ${formatTime(openEntry.clockIn)} today`
                  : `Since ${formatDateKey(toDateKey(new Date(openEntry.clockIn)))} at ${formatTime(openEntry.clockIn)}`}
              </p>
              <button type="button" className="btn danger big" onClick={handleClockOut} disabled={busy}>
                Clock out
              </button>
            </>
          ) : (
            <>
              <div className="clock-time">--:--:--</div>
              <p className="muted">Click below when your shift starts</p>
              <button type="button" className="btn success big" onClick={handleClockIn} disabled={busy}>
                Clock in
              </button>
            </>
          )}
        </div>

        {/* History */}
        <div className="section">
          <div className="section-head">
            <h2>Your shifts</h2>
            <MonthNavigator value={month} onChange={changeMonth} />
          </div>
          <p className="muted">Tap ✎ to fix a shift - the previous values are saved for your owner.</p>

          {!monthLoaded ? (
            <div className="empty-state card">
              <p className="muted">Loading shifts for {monthLabelLong(month)}…</p>
            </div>
          ) : closedEntries.length === 0 ? (
            <div className="empty-state card">
              <p className="muted">No completed shifts in {monthLabelLong(month)}.</p>
            </div>
          ) : (
            <ul className="entry-list">
              {closedEntries.map((entry) => (
                <li key={entry.id} className="card entry-row">
                  <div className="entry-main">
                    <div className="entry-date">
                      <span className="entry-day">{formatDateKey(entry.date)}</span>
                      {entry.edited && (
                        <span className="badge warn" title={`Edited ${entry.editCount} time(s)`}>
                          ✎ edited{entry.editCount > 1 ? ` ×${entry.editCount}` : ''}
                        </span>
                      )}
                    </div>
                    <div className="entry-times">
                      <span>{formatTime(entry.clockIn)}</span>
                      <span className="sep">→</span>
                      <span>{entry.clockOut ? formatOutLabel(entry.clockIn, entry.clockOut) : '-'}</span>
                    </div>
                    <span className="entry-hours">{formatHours(entry.hours)}</span>
                    <button type="button" className="btn subtle small" onClick={() => setEditing(entry)}>
                      ✎ Edit
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Change password */}
        <div className="section">
          <button
            type="button"
            className="btn ghost small"
            onClick={() => setShowPassword((v) => !v)}
          >
            {showPassword ? 'Hide' : 'Change'} password
          </button>
          {showPassword && (
            <form className="card password-form" onSubmit={handleChangePassword}>
              <label className="field">
                <span>Current password</span>
                <input
                  type="password"
                  value={currentPw}
                  onChange={(e) => setCurrentPw(e.target.value)}
                  required
                />
              </label>
              <label className="field">
                <span>New password</span>
                <input
                  type="password"
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                  required
                />
              </label>
              <button type="submit" className="btn primary" disabled={pwBusy}>
                {pwBusy ? 'Updating…' : 'Update password'}
              </button>
              {pwMsg && <p className={pwMsg.includes('updated') ? 'form-ok' : 'form-error'}>{pwMsg}</p>}
            </form>
          )}
        </div>
      </main>

      {editing && (
        <EditEntryModal
          entry={editing}
          onClose={() => setEditing(null)}
          onSaved={handleEditSaved}
        />
      )}
      <Toast message={toast} />
    </div>
  );
}

function monthLabelLong(d: Date): string {
  return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}