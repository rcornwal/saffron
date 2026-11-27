export function money(cents: number, compact = false) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: compact ? 0 : 2,
    minimumFractionDigits: compact ? 0 : 2,
  }).format(cents / 100);
}
// Financial dates are date-only strings. Parse at local noon to avoid UTC shifts.
export function dateLabel(
  value: string,
  options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' },
) {
  return new Intl.DateTimeFormat('en-US', options).format(new Date(`${value}T12:00:00`));
}
