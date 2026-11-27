import type { FinanceSnapshot } from './types';
export type BudgetAction = {
  type: 'set-budgets';
  month: string;
  amounts: Record<string, number>;
  minimumCashCents?: number;
};
export function validateBudgetUpdate(data: FinanceSnapshot, action: BudgetAction): string | null {
  if (action.month !== data.period.month)
    return 'The budget month has changed. Reopen the budget editor.';
  if (
    action.minimumCashCents !== undefined &&
    (!Number.isSafeInteger(action.minimumCashCents) || action.minimumCashCents < 0)
  )
    return 'Enter a valid minimum cash amount of $0 or more.';
  const entries = Object.entries(action.amounts);
  if (!entries.length) return 'Choose a category to budget for.';
  for (const [id, amount] of entries) {
    if (!data.categories.some((category) => category.id === id))
      return 'A category no longer exists. Reopen the budget editor.';
    if (!Number.isSafeInteger(amount) || amount < 0)
      return 'Enter a valid amount of $0 or more for each category.';
  }
  const total = data.categories.reduce(
    (sum, category) => sum + (action.amounts[category.id] ?? category.budgetCents),
    0,
  );
  return Number.isSafeInteger(total) ? null : 'Your total budget is too large.';
}

// Budget inputs represent direct category allocations, so child spending is not
// included here. Missing months are unknown rather than assumed to be zero.
export function typicalMonthlySpending(
  data: FinanceSnapshot,
  categoryId: string,
): { averageCents: number; months: number; lookbackMonths: number } | null {
  if (!data.categories.some((category) => category.id === categoryId)) return null;
  const match = /^(\d{4})-(\d{2})$/.exec(data.period.month);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  const totals: number[] = [];
  let lookbackMonths = 0;
  for (let offset = 1; offset <= 3; offset++) {
    const date = new Date(Date.UTC(year, month - 1 - offset, 1));
    const key = date.toISOString().slice(0, 7);
    const records =
      data.spendingHistory?.filter(
        (item) => item.categoryId === categoryId && item.month === key,
      ) ?? [];
    if (!records.length) continue;
    if (
      records.length !== 1 ||
      !Number.isSafeInteger(records[0]!.spentCents) ||
      records[0]!.spentCents < 0
    )
      return null;
    totals.push(records[0]!.spentCents);
    lookbackMonths = offset;
  }
  return totals.length
    ? {
        averageCents: Math.round(totals.reduce((sum, amount) => sum + amount, 0) / totals.length),
        months: totals.length,
        lookbackMonths,
      }
    : null;
}

export function reassignSpendingHistory(data: FinanceSnapshot, from: string, to?: string) {
  if (!data.spendingHistory || !to) return data.spendingHistory;
  const combined = new Map<string, { month: string; categoryId: string; spentCents: number }>();
  for (const item of data.spendingHistory) {
    const categoryId = item.categoryId === from ? to : item.categoryId;
    const key = `${item.month}:${categoryId}`;
    const existing = combined.get(key);
    combined.set(key, {
      ...item,
      categoryId,
      spentCents: item.spentCents + (existing?.spentCents ?? 0),
    });
  }
  return [...combined.values()];
}
