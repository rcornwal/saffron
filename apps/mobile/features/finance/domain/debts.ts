import { COLOR_NAMES } from '../../../lib/palette';
import { parseDateOnly, daysBetween } from '../../../lib/date-only';
import { debtPayoffMonths } from './selectors';
import type { Debt, DebtDraft, FinanceSnapshot, PlannedEvent } from './types';
export type DebtScope = 'short' | 'long' | 'all';
export type DebtAction =
  | { type: 'save-debt'; id: string; draft: DebtDraft }
  | { type: 'delete-debt'; id: string }
  | { type: 'pay-off-debt'; id: string }
  | {
      type: 'record-debt-payment';
      id: string;
      debtId: string;
      date: string;
      amountCents: number;
      balanceAfterCents: number | null;
    };
export function debtProgress(debt: Debt) {
  const paidCents = Math.max(0, debt.startingCents - debt.balanceCents);
  const ratio =
    debt.balanceCents === 0
      ? 1
      : debt.startingCents > 0
        ? Math.min(1, paidCents / debt.startingCents)
        : 0;
  return { paidCents, ratio, percent: Math.round(ratio * 100) };
}
export function debtSummary(data: FinanceSnapshot, scope: DebtScope) {
  const debts = data.debts.filter((debt) => scope === 'all' || debt.term === scope);
  const balanceCents = debts.reduce((sum, debt) => sum + debt.balanceCents, 0);
  const startingCents = debts.reduce((sum, debt) => sum + debt.startingCents, 0);
  const paidCents = debts.reduce((sum, debt) => sum + debtProgress(debt).paidCents, 0);
  return {
    debts,
    balanceCents,
    paidCents,
    paymentCents: debts
      .filter((debt) => debt.balanceCents > 0)
      .reduce((sum, debt) => sum + debt.paymentCents, 0),
    ratio: startingCents > 0 ? paidCents / startingCents : 0,
  };
}
export function debtPaymentStatus(data: FinanceSnapshot, debt: Debt) {
  const payments = (data.debtPayments ?? [])
    .filter(
      (payment) =>
        payment.debtId === debt.id &&
        !!parseDateOnly(payment.date) &&
        payment.date <= data.period.today &&
        payment.amountCents > 0,
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  const last = payments[0] ?? null;
  const days = daysBetween(last?.date ?? debt.trackedSince, data.period.today);
  return { last, payments, days, needsAttention: debt.balanceCents > 0 && days >= 30 };
}
export function debtPayoffLabel(debt: Debt) {
  if (debt.balanceCents === 0) return 'Paid off';
  if (debt.paymentCents === 0) return 'Set a monthly payment';
  const months = debtPayoffMonths(debt);
  if (months === null) return 'Payment isn’t reducing the balance';
  return `About ${months} ${months === 1 ? 'month' : 'months'} to pay off`;
}
function monthlyDueDate(anchor: Date, offset: number) {
  const date = new Date(anchor);
  date.setUTCDate(1);
  date.setUTCMonth(anchor.getUTCMonth() + offset);
  const last = new Date(date);
  last.setUTCMonth(date.getUTCMonth() + 1, 0);
  date.setUTCDate(Math.min(anchor.getUTCDate(), last.getUTCDate()));
  return date;
}
// Link explicitly recorded payments to the nearest monthly due date within one
// week. Small/early payments reduce the expected remainder instead of duplicating it.
function paidTowardDate(data: FinanceSnapshot, debt: Debt, anchor: Date, due: string) {
  return (data.debtPayments ?? [])
    .filter(
      (payment) =>
        payment.debtId === debt.id &&
        payment.date <= data.period.today &&
        !!parseDateOnly(payment.date),
    )
    .reduce((sum, payment) => {
      const date = parseDateOnly(payment.date)!;
      const offset =
        (date.getUTCFullYear() - anchor.getUTCFullYear()) * 12 +
        date.getUTCMonth() -
        anchor.getUTCMonth();
      const closest = [-1, 0, 1]
        .map((delta) =>
          monthlyDueDate(anchor, offset + delta)
            .toISOString()
            .slice(0, 10),
        )
        .sort(
          (a, b) => Math.abs(daysBetween(payment.date, a)) - Math.abs(daysBetween(payment.date, b)),
        )[0]!;
      return (
        sum +
        (closest === due && Math.abs(daysBetween(payment.date, due)) <= 7 ? payment.amountCents : 0)
      );
    }, 0);
}
export function debtPaymentEvents(data: FinanceSnapshot, debt: Debt): PlannedEvent[] {
  if (debt.balanceCents === 0 || debt.paymentCents === 0 || !debt.nextPaymentDate) return [];
  const anchor = parseDateOnly(debt.nextPaymentDate);
  const today = parseDateOnly(data.period.today);
  if (!anchor || !today) return [];
  const end = new Date(today);
  end.setUTCDate(end.getUTCDate() + 90);
  const category =
    data.categories.find((item) => item.id === 'debt') ??
    data.categories.find((item) => item.id === 'uncategorized');
  const start = Math.max(
    0,
    (today.getUTCFullYear() - anchor.getUTCFullYear()) * 12 +
      today.getUTCMonth() -
      anchor.getUTCMonth() -
      1,
  );
  const events: PlannedEvent[] = [];
  let remaining = debt.balanceCents;
  for (let index = start; index < start + 8; index++) {
    const date = monthlyDueDate(anchor, index);
    if (date > end) break;
    const key = date.toISOString().slice(0, 10);
    if (key < data.period.today) continue;
    const paid = paidTowardDate(data, debt, anchor, key);
    if (paid >= debt.paymentCents) continue;
    const projected = Math.ceil(remaining * (1 + debt.apr / 1200));
    if (!Number.isSafeInteger(projected)) break;
    const amountCents = Math.min(debt.paymentCents - paid, projected);
    events.push({
      id: `debt:${debt.id}:${key}`,
      debtId: debt.id,
      name: `${debt.name} payment`,
      date: key,
      amountCents,
      categoryId: category?.id ?? null,
      kind: 'debt-payment',
      certainty: 'confirmed',
    });
    remaining = Math.max(0, projected - amountCents);
    if (remaining === 0) break;
  }
  return events;
}
export function validateDebtAction(data: FinanceSnapshot, action: DebtAction): string | null {
  if (action.type === 'save-debt') {
    const draft = action.draft;
    if (!action.id || !draft.name.trim() || draft.name.trim().length > 60)
      return 'Enter a debt name of up to 60 characters.';
    if (
      data.debts.some(
        (debt) =>
          debt.id !== action.id &&
          debt.name.trim().toLocaleLowerCase() === draft.name.trim().toLocaleLowerCase(),
      )
    )
      return 'A debt with this name already exists.';
    if (draft.term !== 'short' && draft.term !== 'long')
      return 'Choose short-term or long-term debt.';
    if (!COLOR_NAMES.includes(draft.color)) return 'Choose a color.';
    if (!Number.isSafeInteger(draft.startingCents) || draft.startingCents <= 0)
      return 'Enter a starting balance greater than $0.';
    if (!Number.isSafeInteger(draft.balanceCents) || draft.balanceCents < 0)
      return 'Enter a current balance of $0 or more.';
    if (!Number.isSafeInteger(draft.paymentCents) || draft.paymentCents < 0)
      return 'Enter a monthly payment of $0 or more.';
    if (!Number.isFinite(draft.apr) || draft.apr < 0 || draft.apr > 1000)
      return 'Enter an interest rate from 0 to 1000%.';
    if (draft.nextPaymentDate !== null && !parseDateOnly(draft.nextPaymentDate))
      return 'Choose a valid next payment date.';
    return null;
  }
  const debt = data.debts.find(
    (item) => item.id === (action.type === 'record-debt-payment' ? action.debtId : action.id),
  );
  if (!debt) return 'This debt no longer exists.';
  if (action.type === 'record-debt-payment') {
    if (!action.id || (data.debtPayments ?? []).some((payment) => payment.id === action.id))
      return 'This payment has already been recorded.';
    if (!parseDateOnly(action.date) || action.date > data.period.today)
      return 'Choose today or a past date for a recorded payment.';
    if (!Number.isSafeInteger(action.amountCents) || action.amountCents <= 0)
      return 'Enter a payment greater than $0.';
    if (
      action.balanceAfterCents !== null &&
      (!Number.isSafeInteger(action.balanceAfterCents) || action.balanceAfterCents < 0)
    )
      return 'Enter a valid updated balance, or leave it blank.';
    const last = debtPaymentStatus(data, debt).last;
    if (action.balanceAfterCents !== null && last && action.date < last.date)
      return 'A newer payment is already recorded. Leave the balance blank and update it separately.';
  }
  return null;
}
export function reduceDebt(data: FinanceSnapshot, action: DebtAction): FinanceSnapshot {
  if (validateDebtAction(data, action)) return data;
  if (action.type === 'delete-debt')
    return {
      ...data,
      debts: data.debts.filter((debt) => debt.id !== action.id),
      events: data.events.filter((event) => event.debtId !== action.id),
      debtPayments: data.debtPayments?.map((payment) =>
        payment.debtId === action.id ? { ...payment, debtId: null } : payment,
      ),
    };
  let debt: Debt;
  let next: FinanceSnapshot = data;
  if (action.type === 'save-debt') {
    const existing = data.debts.find((item) => item.id === action.id);
    debt = {
      ...(existing ?? {
        id: action.id,
        priority: Math.max(0, ...data.debts.map((item) => item.priority)) + 1,
        trackedSince: data.period.today,
      }),
      ...action.draft,
      name: action.draft.name.trim(),
    };
  } else if (action.type === 'pay-off-debt') {
    debt = { ...data.debts.find((item) => item.id === action.id)!, balanceCents: 0 };
  } else {
    const existing = data.debts.find((item) => item.id === action.debtId)!;
    debt = { ...existing, balanceCents: action.balanceAfterCents ?? existing.balanceCents };
    next = {
      ...data,
      debtPayments: [
        ...(data.debtPayments ?? []),
        {
          id: action.id,
          debtId: debt.id,
          debtName: debt.name,
          date: action.date,
          amountCents: action.amountCents,
          balanceAfterCents: action.balanceAfterCents,
        },
      ],
    };
  }
  next = {
    ...next,
    debts: data.debts.some((item) => item.id === debt.id)
      ? data.debts.map((item) => (item.id === debt.id ? debt : item))
      : [...data.debts, debt],
  };
  return {
    ...next,
    events: [
      ...data.events.filter((event) => event.debtId !== debt.id),
      ...debtPaymentEvents(next, debt),
    ],
  };
}
