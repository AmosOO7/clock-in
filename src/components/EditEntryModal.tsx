import { useState, type FormEvent } from 'react';
import type { TimeEntry } from '../types';
import { formatHours } from '../utils/time';
import { toDateKey, toInputTimeValue } from '../utils/dates';

interface Props {
  entry: TimeEntry;
  onClose: () => void;
  onSaved: (clockInMs: number, clockOutMs: number, dateKey: string) => Promise<void> | void;
}

export default function EditEntryModal({ entry, onClose, onSaved }: Props) {
  const [date, setDate] = useState(() => toDateKey(new Date(entry.clockIn)));
  const [timeIn, setTimeIn] = useState(() => toInputTimeValue(entry.clockIn));
  const [outDate, setOutDate] = useState(() =>
    entry.clockOut ? toDateKey(new Date(entry.clockOut)) : toDateKey(new Date(entry.clockIn)),
  );
  const [timeOut, setTimeOut] = useState(() => (entry.clockOut ? toInputTimeValue(entry.clockOut) : ''));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function buildTimes(): { inMs: number; outMs: number } | null {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
    const mo = /^(\d{4})-(\d{2})-(\d{2})$/.exec(outDate);
    if (!m || !mo) return null;
    const [hi, mi] = timeIn.split(':').map(Number);
    const [ho, hoM] = timeOut ? timeOut.split(':').map(Number) : [NaN, NaN];
    if ([hi, mi, ho, hoM].some((n) => !Number.isFinite(n))) return null;
    const inMs = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), hi, mi).getTime();
    const outMs = new Date(Number(mo[1]), Number(mo[2]) - 1, Number(mo[3]), ho, hoM).getTime();
    if (outMs <= inMs) return null;
    return { inMs, outMs };
  }

  const times = buildTimes();
  const previewHours = times ? (times.outMs - times.inMs) / 3_600_000 : null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const t = buildTimes();
    if (!t) {
      setError('Clock-out must be later than clock-in, and both times are required.');
      return;
    }
    setBusy(true);
    try {
      await onSaved(t.inMs, t.outMs, date);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the changes.');
      setBusy(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="Edit shift" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>Edit shift</h2>
          <button type="button" className="btn ghost" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <form onSubmit={handleSubmit}>
          <label className="field">
            <span>Date</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>

          <div className="field-row">
            <label className="field">
              <span>Clock in</span>
              <input type="time" value={timeIn} onChange={(e) => setTimeIn(e.target.value)} />
            </label>
          </div>

          <div className="field-row">
            <label className="field">
              <span>Clock-out day</span>
              <input type="date" value={outDate} onChange={(e) => setOutDate(e.target.value)} />
            </label>
            <label className="field">
              <span>Clock out time</span>
              <input type="time" value={timeOut} onChange={(e) => setTimeOut(e.target.value)} />
            </label>
          </div>

          <div className="preview">
            {times ? (
              <span>New duration: <strong>{formatHours(previewHours ?? 0)}</strong></span>
            ) : (
              <span className="muted">Enter valid times to preview the duration.</span>
            )}
          </div>

          {error && <div className="form-error">{error}</div>}

          <div className="modal-actions">
            <button type="button" className="btn ghost" onClick={onClose} disabled={busy}>
              Cancel
            </button>
            <button type="submit" className="btn primary" disabled={busy || !times}>
              {busy ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </form>
        <p className="hint small">
          The previous values are saved automatically so the owner can review what changed.
        </p>
      </div>
    </div>
  );
}