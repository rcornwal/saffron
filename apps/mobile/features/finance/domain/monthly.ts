import type { FinanceSnapshot } from './types';

export const monthlyTransactions = (data: FinanceSnapshot) =>
  data.transactions.filter((item) => item.date.startsWith(`${data.period.month}-`));
export const monthlyEvents = (data: FinanceSnapshot) =>
  data.events.filter((item) => item.date.startsWith(`${data.period.month}-`));

export function monthProgress(data: FinanceSnapshot, date = data.period.today) {
  const [year, month] = data.period.month.split('-').map(Number);
  const days = new Date(year!, month!, 0).getDate();
  if (!Number.isFinite(days) || days <= 0) return 0;
  if (date < `${data.period.month}-01`) return 0;
  if (date.slice(0, 7) > data.period.month) return 1;
  return Math.max(0, Math.min(1, Number(date.slice(8, 10)) / days));
}
