import { parseDateOnly } from '../../../lib/date-only';

export function recurrenceDates(
  source: { frequency: 'once' | 'weekly' | 'fortnightly' | 'monthly' | 'yearly'; nextDate: string },
  today: string,
  days = 90,
): string[] {
  const anchor = parseDateOnly(source.nextDate);
  const end = parseDateOnly(today);
  if (!anchor || !end) return [];
  end.setUTCDate(end.getUTCDate() + days);
  const result: string[] = [];
  for (let index = 0; index < 10000; index++) {
    const date = new Date(anchor);
    if (source.frequency === 'weekly' || source.frequency === 'fortnightly')
      date.setUTCDate(anchor.getUTCDate() + index * (source.frequency === 'weekly' ? 7 : 14));
    else if (source.frequency === 'monthly' || source.frequency === 'yearly') {
      date.setUTCDate(1);
      date.setUTCMonth(anchor.getUTCMonth() + index * (source.frequency === 'monthly' ? 1 : 12));
      const lastDay = new Date(
        Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
      ).getUTCDate();
      date.setUTCDate(Math.min(anchor.getUTCDate(), lastDay));
    }
    if (date > end) break;
    const key = date.toISOString().slice(0, 10);
    if (key >= today) result.push(key);
    if (source.frequency === 'once') break;
  }
  return result;
}
