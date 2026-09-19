/** Decimal hours between two epoch millis, rounded to 2 decimals. 0 when invalid. */
export function computeHours(startMs: number, endMs: number): number {
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) return 0;
  return Math.round(((endMs - startMs) / 3_600_000) * 100) / 100;
}

export function formatHours(hours: number): string {
  return `${hours.toFixed(2)} h`;
}

/** Live clock marker, e.g. 08:12:34 */
export function elapsedLabel(startMs: number, nowMs: number): string {
  const totalSec = Math.max(0, Math.floor((nowMs - startMs) / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}