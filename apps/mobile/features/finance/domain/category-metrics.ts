import { transactionCategoryAmount } from './transaction-allocations';
import type { FinanceSnapshot } from './types';
import { categoryInfo, categoryMembers, childCategories } from './categories';
import { monthlyTransactions, monthlyEvents } from './monthly';
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
export function categorySummary(data: FinanceSnapshot, id: string, includeChildren = true) {
  const category = categoryInfo(data, id);
  if (!category) return null;
  const members = includeChildren ? categoryMembers(data, id) : [category];
  const ids = new Set(members.map((item) => item.id));
  const budgetCents = sum(members.map((item) => item.budgetCents));
  const transactions = monthlyTransactions(data).flatMap((item) => {
    const amountCents = transactionCategoryAmount(item, ids);
    return amountCents > 0 ? [{ ...item, amountCents }] : [];
  });
  const spentCents = sum(transactions.map((item) => item.amountCents));
  const upcoming = monthlyEvents(data).filter(
    (item) =>
      item.categoryId !== null &&
      ids.has(item.categoryId) &&
      (item.date >= data.period.today || !!item.billId),
  );
  const committedCents = sum(upcoming.map((item) => item.amountCents));
  return {
    ...category,
    budgetCents,
    directBudgetCents: category.budgetCents,
    children: childCategories(data, id).map((item) => categoryInfo(data, item.id)!),
    isFlexible: members.every((item) => item.kind === 'flexible'),
    transactions,
    spentCents,
    upcoming,
    committedCents,
    expectedPurchaseCents: sum(
      upcoming.filter((item) => item.kind === 'expense').map((item) => item.amountCents),
    ),
    remainingCents: budgetCents - spentCents,
  };
}
