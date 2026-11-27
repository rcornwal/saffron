import type { FinanceSnapshot, Transaction } from './types';

export type SubscriptionFrequency = 'weekly' | 'fortnightly' | 'monthly' | 'yearly';
export interface InferredSubscription {
  id: string;
  name: string;
  frequency: SubscriptionFrequency;
  amountCents: number;
  monthlyCents: number;
  nextDate: string;
  payments: Transaction[];
  categoryId: string;
}
const dayMs = 86400000;
const timestamp = (date: string) => Date.parse(`${date}T00:00:00Z`);
const merchantKey = (name: string) =>
  name
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
const periods: {
  frequency: SubscriptionFrequency;
  days: number;
  tolerance: number;
  minimum: number;
  monthlyFactor: number;
}[] = [
  { frequency: 'weekly', days: 7, tolerance: 2, minimum: 3, monthlyFactor: 52 / 12 },
  { frequency: 'fortnightly', days: 14, tolerance: 2, minimum: 3, monthlyFactor: 26 / 12 },
  { frequency: 'monthly', days: 30.44, tolerance: 4, minimum: 3, monthlyFactor: 1 },
  { frequency: 'yearly', days: 365.25, tolerance: 7, minimum: 2, monthlyFactor: 1 / 12 },
];

function nextCharge(payments: Transaction[], frequency: SubscriptionFrequency) {
  const last = new Date(timestamp(payments.at(-1)!.date));
  if (frequency === 'weekly' || frequency === 'fortnightly') {
    last.setUTCDate(last.getUTCDate() + (frequency === 'weekly' ? 7 : 14));
    return last.toISOString().slice(0, 10);
  }
  const month = last.getUTCMonth() + (frequency === 'monthly' ? 1 : 12);
  const end = new Date(Date.UTC(last.getUTCFullYear(), month + 1, 0));
  const monthEndPattern = payments.every((payment) => {
    const date = new Date(timestamp(payment.date));
    return (
      date.getUTCDate() ===
      new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate()
    );
  });
  const anchor = Math.max(
    ...payments.map((payment) => new Date(timestamp(payment.date)).getUTCDate()),
  );
  return new Date(
    Date.UTC(
      last.getUTCFullYear(),
      month,
      monthEndPattern ? end.getUTCDate() : Math.min(anchor, end.getUTCDate()),
    ),
  )
    .toISOString()
    .slice(0, 10);
}

// Suggestions only: never create scheduled events or subtract the same charge twice.
export function inferredSubscriptions(data: FinanceSnapshot): InferredSubscription[] {
  const groups = new Map<string, Transaction[]>();
  const seen = new Set<string>();
  for (const payment of [...data.transactions, ...(data.transactionHistory ?? [])]) {
    if (
      seen.has(payment.id) ||
      payment.kind !== 'expense' ||
      payment.status !== 'posted' ||
      payment.date > data.period.today ||
      !Number.isSafeInteger(payment.amountCents) ||
      payment.amountCents <= 0 ||
      !Number.isFinite(timestamp(payment.date))
    )
      continue;
    seen.add(payment.id);
    const key = merchantKey(payment.name);
    if (!key) continue;
    groups.set(key, [...(groups.get(key) ?? []), payment]);
  }
  const subscriptions: InferredSubscription[] = [];
  for (const [id, history] of groups) {
    const payments = history.sort((a, b) => a.date.localeCompare(b.date)).slice(-4);
    const last = payments.at(-1)!;
    const gaps = payments
      .slice(1)
      .map(
        (payment, index) => (timestamp(payment.date) - timestamp(payments[index]!.date)) / dayMs,
      );
    const period = periods.find(
      (candidate) =>
        payments.length >= candidate.minimum &&
        gaps.every((gap) => Math.abs(gap - candidate.days) <= candidate.tolerance),
    );
    if (!period) continue;
    const average = Math.round(
      payments.reduce((total, payment) => total + payment.amountCents, 0) / payments.length,
    );
    if (
      payments.some(
        (payment) => Math.abs(payment.amountCents - average) > Math.max(100, average * 0.2),
      )
    )
      continue;
    const nextDate = nextCharge(payments, period.frequency);
    if (
      timestamp(data.period.today) - timestamp(nextDate) >
      Math.max(7, period.days * 0.25) * dayMs
    )
      continue;
    subscriptions.push({
      id,
      name: last.name,
      frequency: period.frequency,
      amountCents: average,
      monthlyCents: Math.round(average * period.monthlyFactor),
      nextDate,
      payments: [...payments].reverse(),
      categoryId: last.categoryId,
    });
  }
  return subscriptions.sort(
    (a, b) => a.nextDate.localeCompare(b.nextDate) || a.name.localeCompare(b.name),
  );
}
