import { daysBetween } from '../../../lib/date-only';
import { recurrenceDates as incomeDates } from './recurrence';
import type {
  FinanceSnapshot,
  IncomeSource,
  IncomeSourceDraft,
  IncomeDeposit,
  PlannedEvent,
} from './types';
export type IncomeAction =
  | { type: 'save-income-source'; id: string; draft: IncomeSourceDraft }
  | { type: 'delete-income-source'; id: string };
export const incomeFrequencies = [
  { value: 'once', label: 'One-time' },
  { value: 'weekly', label: 'Every week' },
  { value: 'fortnightly', label: 'Every 2 weeks' },
  { value: 'monthly', label: 'Every month' },
  { value: 'yearly', label: 'Every year' },
] as const;
const normalized = (value: string) =>
  value
    .normalize('NFKC')
    .toLocaleLowerCase('en-US')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
export function incomeDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
}
export function historicalIncomeDeposits(data: FinanceSnapshot) {
  const currentMonth = data.period.today.slice(0, 7);
  const start = new Date(`${currentMonth}-01T12:00:00Z`);
  start.setUTCMonth(start.getUTCMonth() - 3);
  return [...data.receivedIncome, ...(data.incomeHistory ?? [])]
    .filter(
      (deposit, index, all) =>
        all.findIndex((item) => item.id === deposit.id) === index &&
        (!deposit.kind || deposit.kind === 'income') &&
        !!incomeDate(deposit.date) &&
        deposit.date >= start.toISOString().slice(0, 10) &&
        deposit.date < `${currentMonth}-01` &&
        Number.isSafeInteger(deposit.amountCents) &&
        deposit.amountCents > 0,
    )
    .sort((a, b) => b.date.localeCompare(a.date));
}
export function incomeDepositDescriptions(data: FinanceSnapshot, sourceId?: string) {
  const descriptions = new Map<string, string>();
  for (const deposit of historicalIncomeDeposits(data)) {
    if (deposit.incomeSourceId && deposit.incomeSourceId !== sourceId) continue;
    const key = normalized(deposit.name);
    if (
      (data.incomeSources ?? []).some(
        (source) => source.id !== sourceId && normalized(source.matchText || source.name) === key,
      )
    )
      continue;
    if (!descriptions.has(key)) descriptions.set(key, deposit.name);
  }
  return [...descriptions.values()];
}
function nameSimilarity(left: string, right: string) {
  if (left === right) return 1;
  const compactLeft = left.replace(/ /g, '');
  const compactRight = right.replace(/ /g, '');
  if (
    Math.min(compactLeft.length, compactRight.length) >= 3 &&
    (compactLeft.includes(compactRight) || compactRight.includes(compactLeft))
  )
    return 0.9;
  const similarity = (a: string, b: string) => {
    let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
    for (let i = 1; i <= a.length; i++) {
      const row = [i];
      for (let j = 1; j <= b.length; j++)
        row[j] = Math.min(
          row[j - 1]! + 1,
          previous[j]! + 1,
          previous[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1),
        );
      previous = row;
    }
    return 1 - previous[b.length]! / Math.max(a.length, b.length, 1);
  };
  const words = left.split(' ');
  const wordScore =
    words.reduce(
      (sum, word) => sum + Math.max(...right.split(' ').map((other) => similarity(word, other))),
      0,
    ) / words.length;
  return wordScore * 0.8 + similarity(left, right) * 0.2;
}
export function bestIncomeDepositMatch(data: FinanceSnapshot, name: string, sourceId?: string) {
  const key = normalized(name).slice(0, 100);
  if (key.length < 3) return null;
  const ranked = incomeDepositDescriptions(data, sourceId)
    .map((description) => ({
      description,
      score: nameSimilarity(key, normalized(description).slice(0, 100)),
    }))
    .sort((a, b) => b.score - a.score);
  const best = ranked[0];
  // Leave weak or ambiguous guesses unselected so the user can choose.
  if (!best || best.score < 0.6 || (ranked[1] && best.score - ranked[1].score < 0.05)) return null;
  return best.description;
}
function matchesSource(data: FinanceSnapshot, source: IncomeSource, deposit: IncomeDeposit) {
  if (deposit.kind && deposit.kind !== 'income') return false;
  if (deposit.incomeSourceId && deposit.incomeSourceId !== source.id) return false;
  const key = normalized(source.matchText || source.name);
  if (
    (data.incomeSources ?? []).some(
      (other) => other.id !== source.id && normalized(other.matchText || other.name) === key,
    )
  )
    return false;
  return key.length > 0 && normalized(deposit.name) === key;
}
export function incomeEstimate(data: FinanceSnapshot, source: IncomeSource) {
  const matchText = source.matchText || bestIncomeDepositMatch(data, source.name, source.id);
  if (!matchText) return null;
  const matches = historicalIncomeDeposits(data).filter((deposit) =>
    matchesSource(data, { ...source, matchText }, deposit),
  );
  if (!matches.length) return null;
  const months = new Set(matches.map((item) => item.date.slice(0, 7))).size;
  const total = matches.reduce((sum, item) => sum + item.amountCents, 0);
  return {
    amountCents: Math.round(total / matches.length),
    monthlyAverageCents: Math.round(total / months),
    months,
    matches,
  };
}
export function sourceAmount(data: FinanceSnapshot, source: IncomeSource) {
  if (source.amountCents !== null) return source.amountCents;
  return source.frequency === 'once' ? null : (incomeEstimate(data, source)?.amountCents ?? null);
}
export { recurrenceDates as incomeDates } from './recurrence';
export function upcomingIncomeDates(data: FinanceSnapshot, source: IncomeSource, days = 90) {
  return incomeDates(source, data.period.today, days).filter(
    (date) =>
      !data.receivedIncome.some(
        (deposit) =>
          (deposit.date === date ||
            (deposit.incomeSourceId === source.id &&
              Math.abs(daysBetween(deposit.date, date)) <= 3)) &&
          deposit.date <= data.period.today &&
          (deposit.incomeSourceId === source.id || matchesSource(data, source, deposit)),
      ),
  );
}
export function sourceEvents(data: FinanceSnapshot, source: IncomeSource): PlannedEvent[] {
  const amount = sourceAmount(data, source);
  if (amount === null) return [];
  return upcomingIncomeDates(data, source).map((date) => ({
    id: `income:${source.id}:${date}`,
    incomeSourceId: source.id,
    name: source.name,
    date,
    amountCents: amount,
    categoryId: null,
    kind: 'income',
    certainty: source.amountCents === null ? 'uncertain' : 'confirmed',
    amountBasis: source.amountCents === null ? 'historical' : 'fixed',
  }));
}
export function validateIncomeAction(data: FinanceSnapshot, action: IncomeAction): string | null {
  if (action.type === 'delete-income-source')
    return data.incomeSources?.some((source) => source.id === action.id)
      ? null
      : 'This income source no longer exists.';
  const draft = action.draft;
  if (!action.id || !draft.name.trim() || draft.name.trim().length > 60)
    return 'Enter a source name of up to 60 characters.';
  if (
    data.incomeSources?.some(
      (source) => source.id !== action.id && normalized(source.name) === normalized(draft.name),
    )
  )
    return 'An income source with this name already exists.';
  const matchKey = normalized(draft.matchText || draft.name);
  if (
    draft.frequency !== 'once' &&
    draft.amountCents === null &&
    data.incomeSources?.some(
      (source) =>
        source.id !== action.id && normalized(source.matchText || source.name) === matchKey,
    )
  )
    return 'These deposits already belong to another income source.';
  if (!incomeFrequencies.some((option) => option.value === draft.frequency))
    return 'Choose how often this income repeats.';
  if (!incomeDate(draft.nextDate)) return 'Choose a valid expected date.';
  if (draft.frequency === 'once' && draft.nextDate < data.period.today)
    return 'Choose today or a future date for a one-time payment.';
  if (
    draft.amountCents !== null &&
    (!Number.isSafeInteger(draft.amountCents) || draft.amountCents <= 0)
  )
    return 'Enter an amount greater than $0, or leave it blank.';
  if (draft.matchText.length > 100) return 'Use a deposit description of up to 100 characters.';
  return null;
}
export function reduceIncome(data: FinanceSnapshot, action: IncomeAction): FinanceSnapshot {
  if (validateIncomeAction(data, action)) return data;
  if (action.type === 'delete-income-source') {
    return {
      ...data,
      incomeSources: data.incomeSources!.filter((source) => source.id !== action.id),
      events: data.events.filter((event) => event.incomeSourceId !== action.id),
      receivedIncome: data.receivedIncome.map((deposit) =>
        deposit.incomeSourceId === action.id ? { ...deposit, incomeSourceId: undefined } : deposit,
      ),
      incomeHistory: data.incomeHistory?.map((deposit) =>
        deposit.incomeSourceId === action.id ? { ...deposit, incomeSourceId: undefined } : deposit,
      ),
    };
  }
  const source = {
    ...action.draft,
    id: action.id,
    name: action.draft.name.trim(),
    matchText: action.draft.matchText.trim(),
  };
  const next = {
    ...data,
    incomeSources: data.incomeSources?.some((item) => item.id === action.id)
      ? data.incomeSources.map((item) => (item.id === action.id ? source : item))
      : [...(data.incomeSources ?? []), source],
  };
  return {
    ...next,
    events: [
      ...data.events.filter((event) => event.incomeSourceId !== action.id),
      ...sourceEvents(next, source),
    ],
  };
}
