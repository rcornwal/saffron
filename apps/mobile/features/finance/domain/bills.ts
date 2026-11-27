import type {
  Bill,
  BillDraft,
  BillFrequency,
  FinanceSnapshot,
  PlannedEvent,
  Transaction,
} from './types';
import { COLOR_NAMES } from '../../../lib/palette';
import { parseDateOnly, daysBetween } from '../../../lib/date-only';
import { recurrenceDates } from './recurrence';
import { inferredSubscriptions } from './subscriptions';
import { categoryInfo, rootCategories, categoryMembers } from './categories';

export const billFrequencies = [
  { value: 'once', label: 'One-time' },
  { value: 'weekly', label: 'Every week' },
  { value: 'fortnightly', label: 'Every 2 weeks' },
  { value: 'monthly', label: 'Every month' },
  { value: 'yearly', label: 'Every year' },
] as const;
export type BillAction =
  | { type: 'save-bill'; id: string; draft: BillDraft }
  | { type: 'delete-bill'; id: string }
  | { type: 'dismiss-subscription'; id: string }
  | { type: 'restore-subscriptions' }
  | { type: 'pay-bill'; id: string; transactionId: string; dueDate: string };
const normalized = (name: string) =>
  name
    .trim()
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
export function billSuggestions(data: FinanceSnapshot) {
  return inferredSubscriptions(data).filter(
    (item) =>
      !data.dismissedSubscriptions?.includes(item.id) &&
      !data.bills?.some(
        (bill) =>
          bill.detectedId === item.id ||
          normalized(bill.matchName || bill.name) === normalized(item.name),
      ),
  );
}
export function billMonthlyCents(bill: Bill) {
  const factors: Record<BillFrequency, number> = {
    once: 0,
    weekly: 52 / 12,
    fortnightly: 26 / 12,
    monthly: 1,
    yearly: 1 / 12,
  };
  return Math.round(bill.amountCents * factors[bill.frequency]);
}
export function billsByCategory(data: FinanceSnapshot) {
  return rootCategories(data).flatMap((root) => {
    const ids = new Set(categoryMembers(data, root.id).map((item) => item.id));
    const bills = (data.bills ?? []).filter((bill) => ids.has(bill.categoryId));
    if (!bills.length) return [];
    const billIds = new Set(bills.map((bill) => bill.id));
    return [
      {
        category: categoryInfo(data, root.id)!,
        bills,
        monthlyCents: bills.reduce((total, bill) => total + billMonthlyCents(bill), 0),
        ...billPaymentProgress(data, billIds),
      },
    ];
  });
}
export function billPaymentTransactions(data: FinanceSnapshot): Transaction[] {
  return [...data.transactions, ...(data.transactionHistory ?? [])].flatMap((item) =>
    item.splits
      ? item.splits.map((part, index) => ({
          ...item,
          ...part,
          id: `${item.id}:allocation:${index}`,
          splits: undefined,
        }))
      : [item],
  );
}
// Match one actual payment to one occurrence. Explicit links survive name/amount edits;
// heuristic matches require exact merchant and amount, within three days of the due date.
function billOccurrences(data: FinanceSnapshot) {
  const seen = new Set<string>();
  const payments = billPaymentTransactions(data).filter((item) => {
    if (
      seen.has(item.id) ||
      item.kind !== 'expense' ||
      item.status !== 'posted' ||
      !parseDateOnly(item.date) ||
      item.date > data.period.today ||
      !Number.isSafeInteger(item.amountCents) ||
      item.amountCents <= 0
    )
      return false;
    seen.add(item.id);
    return true;
  });
  const claimed = new Set<string>();
  const occurrences = (data.bills ?? [])
    .flatMap((bill) =>
      recurrenceDates(
        bill,
        bill.nextDate,
        Math.max(0, daysBetween(bill.nextDate, data.period.today)) + 90,
      ).map((date) => ({ bill, date })),
    )
    .sort((a, b) => a.date.localeCompare(b.date) || a.bill.id.localeCompare(b.bill.id));
  const resolved: { bill: Bill; date: string; payment?: Transaction }[] = [];
  for (const { bill, date } of occurrences) {
    const payment = payments.find(
      (item) =>
        !claimed.has(item.id) &&
        ((item.billId === bill.id && item.billDueDate === date) ||
          (!item.billId &&
            item.amountCents === bill.amountCents &&
            normalized(item.name) === normalized(bill.matchName || bill.name) &&
            Math.abs(daysBetween(item.date, date)) <= 3)),
    );
    if (payment) claimed.add(payment.id);
    resolved.push({ bill, date, payment });
  }
  return resolved;
}
export function billEvents(data: FinanceSnapshot): PlannedEvent[] {
  return billOccurrences(data)
    .filter((item) => !item.payment)
    .map(({ bill, date }) => ({
      id: `bill:${bill.id}:${date}`,
      billId: bill.id,
      name: bill.name,
      date,
      amountCents: bill.amountCents,
      categoryId: bill.categoryId,
      kind: 'expense',
      certainty: bill.kind === 'expense' ? 'uncertain' : 'confirmed',
    }));
}
export function billPaymentProgress(data: FinanceSnapshot, billIds?: Set<string>) {
  const occurrences = billOccurrences(data).filter(
    ({ bill, date }) =>
      (!billIds || billIds.has(bill.id)) && date.startsWith(`${data.period.month}-`),
  );
  const paidCents = occurrences.reduce(
    (total, item) => total + (item.payment?.amountCents ?? 0),
    0,
  );
  const remainingCents = occurrences.reduce(
    (total, item) => total + (item.payment ? 0 : item.bill.amountCents),
    0,
  );
  const totalCents = paidCents + remainingCents;
  return {
    paidCents,
    remainingCents,
    totalCents,
    paidRatio: totalCents > 0 ? paidCents / totalCents : 0,
  };
}

export function refreshBillEvents(data: FinanceSnapshot): FinanceSnapshot {
  return {
    ...data,
    events: [...data.events.filter((event) => !event.billId), ...billEvents(data)],
  };
}
export function validateBillAction(data: FinanceSnapshot, action: BillAction): string | null {
  if (action.type === 'restore-subscriptions') return null;
  if (action.type === 'dismiss-subscription')
    return billSuggestions(data).some((item) => item.id === action.id)
      ? null
      : 'This suggestion is no longer available.';
  if (action.type === 'save-bill') {
    const draft = action.draft;
    if (!action.id || !draft.name.trim() || draft.name.trim().length > 60)
      return 'Enter a name of up to 60 characters.';
    if (
      data.bills?.some(
        (item) => item.id !== action.id && normalized(item.name) === normalized(draft.name),
      )
    )
      return 'A bill with this name already exists.';
    if (!Number.isSafeInteger(draft.amountCents) || draft.amountCents <= 0)
      return 'Enter an amount greater than $0.';
    if (!COLOR_NAMES.includes(draft.color)) return 'Choose a color.';
    if (
      !data.categories.some(
        (item) => item.id === draft.categoryId && item.id !== 'debt' && item.id !== 'savings',
      )
    )
      return 'Choose a spending category.';
    if (!billFrequencies.some((item) => item.value === draft.frequency))
      return 'Choose how often this repeats.';
    if (draft.kind !== 'bill' && draft.kind !== 'expense')
      return 'Choose a bill or expected expense.';
    if (!parseDateOnly(draft.nextDate)) return 'Choose a valid payment date.';
    if (!data.bills?.some((item) => item.id === action.id) && draft.nextDate < data.period.today)
      return 'Choose today or a future payment date.';
    if ((draft.matchName?.length ?? 0) > 100)
      return 'Use a payment description of up to 100 characters.';
    if (
      draft.detectedId &&
      data.bills?.some((item) => item.id !== action.id && item.detectedId === draft.detectedId)
    )
      return 'This recurring payment has already been added.';
    return null;
  }
  if (!data.bills?.some((item) => item.id === action.id)) return 'This bill no longer exists.';
  if (action.type === 'pay-bill') {
    if (
      !action.transactionId ||
      [...data.transactions, ...(data.transactionHistory ?? [])].some(
        (item) => item.id === action.transactionId,
      )
    )
      return 'This payment has already been recorded.';
    if (!billEvents(data).some((item) => item.billId === action.id && item.date === action.dueDate))
      return 'This payment is no longer due.';
  }
  return null;
}
export function reduceBills(data: FinanceSnapshot, action: BillAction): FinanceSnapshot {
  if (validateBillAction(data, action)) return data;
  if (action.type === 'dismiss-subscription')
    return { ...data, dismissedSubscriptions: [...(data.dismissedSubscriptions ?? []), action.id] };
  if (action.type === 'restore-subscriptions') return { ...data, dismissedSubscriptions: [] };
  if (action.type === 'delete-bill') {
    const bill = data.bills!.find((item) => item.id === action.id)!;
    return refreshBillEvents({
      ...data,
      bills: data.bills!.filter((item) => item.id !== action.id),
      dismissedSubscriptions: bill.detectedId
        ? [...new Set([...(data.dismissedSubscriptions ?? []), bill.detectedId])]
        : data.dismissedSubscriptions,
    });
  }
  if (action.type === 'save-bill') {
    const bill: Bill = { ...action.draft, name: action.draft.name.trim(), id: action.id };
    return refreshBillEvents({
      ...data,
      bills: data.bills?.some((item) => item.id === action.id)
        ? data.bills.map((item) => (item.id === action.id ? bill : item))
        : [...(data.bills ?? []), bill],
    });
  }
  const bill = data.bills!.find((item) => item.id === action.id)!;
  const payment: Transaction = {
    id: action.transactionId,
    billId: bill.id,
    billDueDate: action.dueDate,
    name: bill.name,
    date: data.period.today,
    amountCents: bill.amountCents,
    categoryId: bill.categoryId,
    kind: 'expense',
    status: 'posted',
    member: data.household.members[0] ?? '',
    note: '',
  };
  return refreshBillEvents({
    ...data,
    transactions: [...data.transactions, payment],
    cash: { ...data.cash, availableCents: data.cash.availableCents - bill.amountCents },
  });
}
