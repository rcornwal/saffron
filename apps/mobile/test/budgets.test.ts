/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLocalFinanceRepository } from '../features/finance/data/local-finance-repository';
import { financeReducer } from '../features/finance/domain/reducer';
import {
  budgetSummary,
  categorySummary,
  spendabilitySummary,
} from '../features/finance/domain/selectors';
import { typicalMonthlySpending, validateBudgetUpdate } from '../features/finance/domain/budgets';
const snapshot = () => createLocalFinanceRepository().readSnapshot();
test('category budget updates recompute the overall plan and leave spending and savings intact', () => {
  const data = snapshot();
  const old = data.categories.find((c) => c.id === 'groceries')!;
  const updated = financeReducer(data, {
    type: 'set-budgets',
    month: data.period.month,
    amounts: { groceries: 80001 },
  });
  assert.equal(categorySummary(updated, 'groceries')?.budgetCents, 80001);
  assert.equal(
    budgetSummary(updated).plannedCents,
    budgetSummary(data).plannedCents - old.budgetCents + 80001,
  );
  assert.equal(budgetSummary(updated).spentCents, budgetSummary(data).spentCents);
  assert.deepEqual(updated.funds, data.funds);
  assert.deepEqual(updated.transactions, data.transactions);
  assert.equal(data.categories.find((c) => c.id === 'groceries')?.budgetCents, old.budgetCents);
});
test('parent and child budget allocations roll up once and can be edited independently', () => {
  let data = snapshot();
  data = financeReducer(data, {
    type: 'save-category',
    id: 'groceries',
    draft: { name: 'Groceries', color: 'green', parentId: 'dining' },
  });
  const updated = financeReducer(data, {
    type: 'set-budgets',
    month: data.period.month,
    amounts: { dining: 10000, groceries: 50000 },
  });
  assert.equal(categorySummary(updated, 'dining')?.budgetCents, 60000);
  assert.equal(categorySummary(updated, 'groceries')?.budgetCents, 50000);
  assert.equal(
    budgetSummary(updated).plannedCents,
    updated.categories.reduce((sum, c) => sum + c.budgetCents, 0),
  );
  const parentOnly = financeReducer(updated, {
    type: 'set-budgets',
    month: data.period.month,
    amounts: { dining: 0 },
  });
  assert.equal(categorySummary(parentOnly, 'dining')?.budgetCents, 50000);
});
test('zero removes a budget and spending remains visible without inventing safe-to-spend money', () => {
  const data = snapshot();
  const updated = financeReducer(data, {
    type: 'set-budgets',
    month: data.period.month,
    amounts: { groceries: 0 },
  });
  assert.equal(categorySummary(updated, 'groceries')?.budgetCents, 0);
  assert.equal(
    categorySummary(updated, 'groceries')?.spentCents,
    categorySummary(data, 'groceries')?.spentCents,
  );
  assert.equal(spendabilitySummary(updated, 'groceries')?.safeCents, 0);
  assert.deepEqual(
    updated.categories.filter((c) => c.id !== 'groceries'),
    data.categories.filter((c) => c.id !== 'groceries'),
  );
});
test('invalid amounts, missing categories, unsafe totals, and stale months cannot partially modify a budget', () => {
  const data = snapshot();
  for (const amounts of [
    {},
    { missing: 100 },
    ...[-1, 0.5, Infinity, NaN, Number.MAX_SAFE_INTEGER].map((groceries) => ({ groceries })),
  ]) {
    const action = {
      type: 'set-budgets' as const,
      month: data.period.month,
      amounts: amounts as Record<string, number>,
    };
    assert.ok(validateBudgetUpdate(data, action));
    assert.equal(financeReducer(data, action), data);
  }
  assert.equal(
    financeReducer(data, { type: 'set-budgets', month: '2026-12', amounts: { groceries: 100 } }),
    data,
  );
});

test('typical spending averages the previous three complete months, excluding current and older months', () => {
  const data = snapshot();
  assert.equal(typicalMonthlySpending(data, 'groceries')?.averageCents, 87500);
  data.spendingHistory!.push(
    { month: '2026-11', categoryId: 'groceries', spentCents: 999999 },
    { month: '2026-07', categoryId: 'groceries', spentCents: 999999 },
  );
  assert.equal(typicalMonthlySpending(data, 'groceries')?.averageCents, 87500);
  assert.equal(typicalMonthlySpending(data, 'missing'), null);
  assert.equal(typicalMonthlySpending({ ...data, spendingHistory: undefined }, 'groceries'), null);
});
test('partial history averages available months while recorded zero-spend months count', () => {
  const data = snapshot();
  data.spendingHistory = data.spendingHistory!.filter(
    (item) => !(item.categoryId === 'groceries' && item.month === '2026-08'),
  );
  assert.equal(typicalMonthlySpending(data, 'groceries')?.averageCents, 89250);
  assert.equal(typicalMonthlySpending(data, 'groceries')?.months, 2);
  data.spendingHistory.push({ month: '2026-08', categoryId: 'groceries', spentCents: 0 });
  assert.equal(typicalMonthlySpending(data, 'groceries')?.averageCents, 59500);
  const created = financeReducer(data, {
    type: 'save-category',
    id: 'new',
    draft: { name: 'New', color: 'blue', parentId: null },
  });
  assert.equal(typicalMonthlySpending(created, 'new'), null);
});
test('historical average handles year boundaries and rounds to the nearest cent', () => {
  const data = snapshot();
  data.period.month = '2027-02';
  data.spendingHistory = [
    { month: '2026-11', categoryId: 'groceries', spentCents: 100 },
    { month: '2026-12', categoryId: 'groceries', spentCents: 101 },
    { month: '2027-01', categoryId: 'groceries', spentCents: 101 },
  ];
  assert.equal(typicalMonthlySpending(data, 'groceries')?.averageCents, 101);
});
test('historical hints match direct category inputs and history follows reassignment on deletion', () => {
  let data = snapshot();
  data = financeReducer(data, {
    type: 'save-category',
    id: 'groceries',
    draft: { name: 'Groceries', color: 'green', parentId: 'dining' },
  });
  assert.equal(typicalMonthlySpending(data, 'dining')?.averageCents, 42500);
  assert.equal(typicalMonthlySpending(data, 'groceries')?.averageCents, 87500);
  data = financeReducer(data, { type: 'delete-category', id: 'groceries', reassignToId: 'dining' });
  assert.equal(typicalMonthlySpending(data, 'dining')?.averageCents, 130000);
  assert.ok(data.spendingHistory!.every((item) => item.categoryId !== 'groceries'));
});

test('a single month is enough and gaps retain the correct lookback for copy', () => {
  const data = snapshot();
  data.spendingHistory = [{ month: '2026-10', categoryId: 'groceries', spentCents: 12345 }];
  assert.deepEqual(typicalMonthlySpending(data, 'groceries'), {
    averageCents: 12345,
    months: 1,
    lookbackMonths: 1,
  });
  data.spendingHistory[0]!.month = '2026-08';
  assert.deepEqual(typicalMonthlySpending(data, 'groceries'), {
    averageCents: 12345,
    months: 1,
    lookbackMonths: 3,
  });
});

test('history-only categories still require reassignment before deletion', () => {
  const data = snapshot();
  data.transactions = data.transactions.filter((item) => item.categoryId !== 'groceries');
  data.events = data.events.filter((item) => item.categoryId !== 'groceries');
  data.categories = data.categories.map((item) =>
    item.id === 'groceries' ? { ...item, budgetCents: 0 } : item,
  );
  assert.equal(financeReducer(data, { type: 'delete-category', id: 'groceries' }), data);
  assert.ok(
    !financeReducer(data, {
      type: 'delete-category',
      id: 'groceries',
      reassignToId: 'uncategorized',
    }).categories.some((item) => item.id === 'groceries'),
  );
});

test('minimum cash reduces safe-to-spend without changing the budget, balances, or received money', () => {
  const data = snapshot();
  const next = financeReducer(data, {
    type: 'set-budgets',
    month: data.period.month,
    amounts: { groceries: 90000 },
    minimumCashCents: 99500,
  });
  assert.equal(next.cash.reserveCents, 99500);
  assert.equal(next.cash.availableCents, data.cash.availableCents);
  assert.equal(budgetSummary(next).safeCents, 500);
  assert.equal(budgetSummary(next).plannedCents, budgetSummary(data).plannedCents);
  assert.deepEqual(next.receivedIncome, data.receivedIncome);
  assert.deepEqual(next.funds, data.funds);
  const zero = financeReducer(data, {
    type: 'set-budgets',
    month: data.period.month,
    amounts: { groceries: 90000 },
    minimumCashCents: 0,
  });
  assert.equal(budgetSummary(zero).safeCents, 800);
  const high = financeReducer(data, {
    type: 'set-budgets',
    month: data.period.month,
    amounts: { groceries: 90000 },
    minimumCashCents: 999999,
  });
  assert.equal(budgetSummary(high).safeCents, 0);
});
test('invalid minimum cash changes fail atomically and category-only saves preserve the existing minimum', () => {
  const data = snapshot();
  for (const minimumCashCents of [-1, 0.1, NaN, Infinity]) {
    assert.equal(
      financeReducer(data, {
        type: 'set-budgets',
        month: data.period.month,
        amounts: { groceries: 10000 },
        minimumCashCents,
      }),
      data,
    );
  }
  const next = financeReducer(data, {
    type: 'set-budgets',
    month: data.period.month,
    amounts: { groceries: 100000 },
  });
  assert.equal(next.cash.reserveCents, data.cash.reserveCents);
});
