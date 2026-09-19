/** Local date key in YYYY-MM-DD format (based on the device's local timezone) */
export function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Parse a YYYY-MM-DD key back into a local Date at midnight */
export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatDateKey(key: string, withYear = false): string {
  const d = parseDateKey(key);
  return d.toLocaleDateString(undefined, withYear
    ? { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }
    : { weekday: 'short', month: 'short', day: 'numeric' });
}

export function formatTime(ms: number): string {
  return new Date(ms).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

/** True when two timestamps fall on the same local calendar day */
export function sameLocalDay(aMs: number, bMs: number): boolean {
  return toDateKey(new Date(aMs)) === toDateKey(new Date(bMs));
}

/** Clock-out label; marks shifts that end after midnight as (+1 day) */
export function formatOutLabel(clockInMs: number, clockOutMs: number): string {
  const sameDay = sameLocalDay(clockInMs, clockOutMs);
  return sameDay ? formatTime(clockOutMs) : `${formatTime(clockOutMs)} (+1 day)`;
}

export function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function monthLabel(d: Date): string {
  return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

export function addMonths(d: Date, delta: number): Date {
  return new Date(d.getFullYear(), d.getMonth() + delta, 1);
}

/** First and last day keys (YYYY-MM-DD) of the month containing `d` */
export function monthBounds(d: Date): { start: string; end: string } {
  const start = new Date(d.getFullYear(), d.getMonth(), 1);
  const end = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return { start: toDateKey(start), end: toDateKey(end) };
}

/** Value for <input type="date">: YYYY-MM-DD */
export function toInputDateValue(ms: number): string {
  return toDateKey(new Date(ms));
}

/** Value for <input type="time">: HH:MM (24h) */
export function toInputTimeValue(ms: number): string {
  return new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

/** Coerce a Firestore Timestamp / Date / number into epoch millis */
export function tsToMs(v: unknown): number | null {
  if (v == null) return null;
  if (typeof v === 'number') return v;
  if (v instanceof Date) return v.getTime();
  if (typeof v === 'object' && 'toMillis' in (v as { toMillis?: unknown })) {
    return ((v as { toMillis: () => number }).toMillis());
  }
  return null;
}