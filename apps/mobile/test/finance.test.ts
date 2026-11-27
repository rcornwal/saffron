/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLocalFinanceRepository } from '../features/finance/data/local-finance-repository';
import {
  budgetSummary,
  categorySummary,
  savingsSummary,
  debtPayoffMonths,
  sum,
} from '../features/finance/domain/selectors';
import { rootCategories } from '../features/finance/domain/categories';
import { financeReducer } from '../features/finance/domain/reducer';

const snapshot = () => createLocalFinanceRepository().readSnapshot();

test('sample data has unique references and integer cents', () => {
  const data = snapshot();
  for (const list of [data.transactions, data.events, data.categories, data.debts, data.funds]) {
    assert.equal(new Set(list.map((item) => item.id)).size, list.length);
  }
  for (const item of data.transactions) {
    assert.ok(data.categories.some((category) => category.id === item.categoryId));
    assert.ok(Number.isSafeInteger(item.amountCents) && item.amountCents >= 0);
  }
  for (const item of data.events) {
    assert.ok(item.date > data.period.today);
    assert.ok(Number.isSafeInteger(item.amountCents) && item.amountCents >= 0);
  }
});
test('safe-to-spend keeps expected income out of current cash and explains the constraint', () => {
  const data = snapshot();
  const summary = budgetSummary(data);
  assert.equal(summary.safeCents, 800);
  assert.equal(summary.committedCents, 62000);
  assert.equal(summary.discretionaryCents, 65070);
  assert.equal(summary.limitingFactor, 'pace');
  assert.equal(summary.payday?.date, '2026-11-18');
  assert.equal(summary.remainingCents, summary.plannedCents - summary.spentCents);
  const withMoreIncome = {
    ...data,
    events: data.events.map((item) =>
      item.kind === 'income' ? { ...item, amountCents: 9999999 } : item,
    ),
  };
  assert.equal(budgetSummary(withMoreIncome).safeCents, summary.safeCents);
  assert.equal(budgetSummary({ ...data, cash: { ...data.cash, availableCents: 0 } }).safeCents, 0);
  assert.equal(
    budgetSummary({ ...data, cash: { ...data.cash, availableCents: 9999999 } }).limitingFactor,
    'pace',
  );
});
test('category totals sum to the same spending reported by Budget', () => {
  const data = snapshot();
  assert.equal(
    sum(rootCategories(data).map((category) => categorySummary(data, category.id)!.spentCents)),
    budgetSummary(data).spentCents,
  );
  assert.equal(budgetSummary(data).spentCents, 304930);
  assert.equal(categorySummary(data, 'missing'), null);
});
test('recategorization updates both categories without duplicating the transaction', () => {
  const data = snapshot();
  const item = data.transactions.find((item) => item.id === 'market-5')!;
  const updated = financeReducer(data, {
    type: 'recategorize',
    transactionId: item.id,
    categoryId: 'shopping',
  });
  assert.equal(updated.transactions.length, data.transactions.length);
  assert.equal(budgetSummary(updated).spentCents, budgetSummary(data).spentCents);
  assert.equal(
    categorySummary(updated, 'groceries')!.spentCents,
    categorySummary(data, 'groceries')!.spentCents - item.amountCents,
  );
  assert.equal(
    categorySummary(updated, 'shopping')!.spentCents,
    categorySummary(data, 'shopping')!.spentCents + item.amountCents,
  );
  assert.equal(data.transactions.find((value) => value.id === item.id)!.categoryId, 'groceries');
  assert.equal(
    financeReducer(data, { type: 'recategorize', transactionId: item.id, categoryId: 'missing' }),
    data,
  );
});
test('savings funds reconcile and percentage allocations total 100', () => {
  const data = snapshot();
  const savings = savingsSummary(data);
  assert.equal(savings.totalCents, savings.allocatedCents + data.unallocatedSavingsCents);
  assert.equal(savings.totalCents, 1245000);
  assert.equal(sum(data.funds.map((item) => item.contributionPercent)), 100);
  assert.ok(data.funds.some((item) => item.targetCents === null));
});
test('payoff estimates handle zero interest and insufficient payments', () => {
  const debt = snapshot().debts.find((item) => item.id === 'bicycle')!;
  assert.equal(debtPayoffMonths(debt), 6);
  assert.equal(debtPayoffMonths({ ...debt, balanceCents: 0 }), 0);
  assert.equal(debtPayoffMonths({ ...debt, paymentCents: 0 }), null);
  assert.equal(debtPayoffMonths({ ...debt, apr: 24, paymentCents: 1 }), null);
});
test('local repositories are isolated and reset restores the original fixture', () => {
  const one = createLocalFinanceRepository();
  const two = createLocalFinanceRepository();
  const original = one.readSnapshot();
  one.saveSnapshot(
    financeReducer(original, {
      type: 'recategorize',
      transactionId: 'market-5',
      categoryId: 'shopping',
    }),
  );
  assert.equal(
    two.readSnapshot().transactions.find((item) => item.id === 'market-5')!.categoryId,
    'groceries',
  );
  assert.deepEqual(one.reset(), original);
});
