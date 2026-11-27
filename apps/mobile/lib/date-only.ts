export function parseDateOnly(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
}
export function daysBetween(earlier: string, later: string): number {
  const start = parseDateOnly(earlier);
  const end = parseDateOnly(later);
  return start && end ? Math.floor((end.getTime() - start.getTime()) / 86400000) : 0;
}
