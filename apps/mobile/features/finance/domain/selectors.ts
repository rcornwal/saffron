import { transactionCategoryAmount } from './transaction-allocations';
import type { FinanceSnapshot, Debt } from './types';
import { categoryInfo, categoryMembers } from './categories';
import { monthlyTransactions, monthlyEvents } from './monthly';
import { spendingPaceRooms } from './spending-pace';
export { categorySummary } from './category-metrics';
export { categoryPace, type CategoryPaceLabel } from './category-pace';
export { monthProgress } from './monthly';

export const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
export function budgetSummary(data: FinanceSnapshot) {
  const plannedCents = sum(data.categories.map((item) => item.budgetCents));
  const spentCents = sum(monthlyTransactions(data).map((item) => item.amountCents));
  const flexibleIds = new Set(
    data.categories.filter((item) => item.kind === 'flexible').map((item) => item.id),
  );
  const flexibleBudgetRemainingCents =
    sum(
      data.categories.filter((item) => flexibleIds.has(item.id)).map((item) => item.budgetCents),
    ) - sum(monthlyTransactions(data).map((item) => transactionCategoryAmount(item, flexibleIds)));
  const payday = [...data.events]
    .filter(
      (item) =>
        item.kind === 'income' && item.certainty === 'confirmed' && item.date > data.period.today,
    )
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  const [year, month] = data.period.month.split('-').map(Number);
  const monthEnd = `${data.period.month}-${new Date(year!, month!, 0).getDate()}`;
  const horizonDate = payday && payday.date < monthEnd ? payday.date : monthEnd;
  const horizonIsPayday = payday?.date === horizonDate;
  const commitments = data.events.filter(
    (item) =>
      item.kind !== 'income' &&
      (item.date >= data.period.today || !!item.billId) &&
      item.date <= horizonDate,
  );
  const committedCents = sum(commitments.map((item) => item.amountCents));
  const flexibleCommitments = monthlyEvents(data).filter(
    (item) =>
      item.kind !== 'income' &&
      (item.date >= data.period.today || !!item.billId) &&
      item.date <= monthEnd &&
      item.categoryId &&
      flexibleIds.has(item.categoryId),
  );
  const flexibleCommittedCents = sum(flexibleCommitments.map((item) => item.amountCents));
  const discretionaryCents = Math.max(0, flexibleBudgetRemainingCents - flexibleCommittedCents);
  const availableCents = Math.max(
    0,
    data.cash.availableCents - data.cash.reserveCents - committedCents,
  );
  const pace = spendingPaceRooms(data, horizonDate);
  const cashAndBudgetCents = Math.min(discretionaryCents, availableCents);
  return {
    plannedCents,
    spentCents,
    remainingCents: plannedCents - spentCents,
    flexibleBudgetRemainingCents,
    flexibleCommittedCents,
    flexibleCommitments,
    discretionaryCents,
    committedCents,
    availableCents,
    cashAndBudgetCents,
    paceAvailableCents: pace.totalCents,
    categoryPaceRooms: pace.rooms,
    paceBlocks: pace.blocks,
    safeCents: Math.min(cashAndBudgetCents, pace.totalCents),
    payday,
    horizonDate,
    horizonIsPayday,
    commitments,
    limitingFactor:
      pace.totalCents < cashAndBudgetCents
        ? ('pace' as const)
        : availableCents < discretionaryCents
          ? ('cash' as const)
          : ('budget' as const),
  };
}

export function spendabilitySummary(data: FinanceSnapshot, categoryId?: string) {
  const household = budgetSummary(data);
  const category = categoryId ? categoryInfo(data, categoryId) : null;
  if (categoryId && !category) return null;
  const members = category
    ? categoryMembers(data, category.id).filter((item) => item.kind === 'flexible')
    : data.categories.filter((item) => item.kind === 'flexible');
  if (category && !members.length) return null;
  const ids = new Set(members.map((item) => item.id));
  const budgetCents = sum(members.map((item) => item.budgetCents));
  const remainingCents =
    budgetCents -
    sum(monthlyTransactions(data).map((item) => transactionCategoryAmount(item, ids)));
  const reservedCents = sum(
    household.flexibleCommitments
      .filter((item) => item.categoryId && ids.has(item.categoryId))
      .map((item) => item.amountCents),
  );
  const budgetAvailableCents = Math.max(0, remainingCents - reservedCents);
  const paceRoomCents = category
    ? (household.categoryPaceRooms[category.id] ?? 0)
    : household.paceAvailableCents;
  const pause = category ? (household.paceBlocks[category.id] ?? null) : null;
  return {
    household,
    category,
    budgetCents,
    remainingCents,
    reservedCents,
    budgetAvailableCents,
    paceRoomCents,
    pause,
    safeCents: Math.min(household.safeCents, budgetAvailableCents, paceRoomCents),
    limitedByCategory:
      !!category && Math.min(budgetAvailableCents, paceRoomCents) < household.safeCents,
  };
}

export function savingsSummary(data: FinanceSnapshot) {
  const allocatedCents = sum(data.funds.map((item) => item.balanceCents));
  return { allocatedCents, totalCents: allocatedCents + data.unallocatedSavingsCents };
}
export function debtPayoffMonths(debt: Debt): number | null {
  if (debt.balanceCents <= 0) return 0;
  const rate = debt.apr / 1200;
  if (debt.paymentCents <= 0 || debt.paymentCents <= debt.balanceCents * rate) return null;
  return rate === 0
    ? Math.ceil(debt.balanceCents / debt.paymentCents)
    : Math.ceil(-Math.log(1 - (debt.balanceCents * rate) / debt.paymentCents) / Math.log(1 + rate));
}
