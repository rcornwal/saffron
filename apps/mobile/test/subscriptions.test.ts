/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLocalFinanceRepository } from '../features/finance/data/local-finance-repository';
import { inferredSubscriptions } from '../features/finance/domain/subscriptions';
import { budgetSummary } from '../features/finance/domain/selectors';
import { financeReducer } from '../features/finance/domain/reducer';
import type { Transaction, FinanceSnapshot } from '../features/finance/domain/types';
const snapshot = () => createLocalFinanceRepository().readSnapshot();
const payment = (date: string, amountCents = 1000, name = 'Service'): Transaction => ({
  id: `${name}-${date}`,
  date,
  name,
  amountCents,
  categoryId: 'home',
  kind: 'expense',
  status: 'posted',
  member: 'Alex',
  note: '',
});
const withHistory = (history: Transaction[], today = '2026-11-16'): FinanceSnapshot => ({
  ...snapshot(),
  period: { ...snapshot().period, today },
  transactions: [],
  transactionHistory: history,
});

test('detects monthly and yearly payments from history without changing current balances or plans', () => {
  const data = snapshot();
  const before = JSON.stringify(data);
  const items = inferredSubscriptions(data);
  assert.equal(items.length, 4);
  const music = items.find((item) => item.name === 'Apple Music')!;
  assert.equal(music.amountCents, 1099);
  assert.equal(music.frequency, 'monthly');
  assert.equal(music.nextDate, '2026-11-22');
  const yearly = items.find((item) => item.name === '1Password')!;
  assert.equal(yearly.frequency, 'yearly');
  assert.equal(yearly.nextDate, '2026-12-02');
  assert.equal(yearly.monthlyCents, 500);
  assert.equal(
    items.reduce((total, item) => total + item.monthlyCents, 0),
    5897,
  );
  assert.equal(JSON.stringify(data), before);
  assert.deepEqual(budgetSummary({ ...data, transactionHistory: [] }), budgetSummary(data));
});

test('requires repeat evidence, stable amounts, and regular cadence', () => {
  assert.equal(
    inferredSubscriptions(withHistory([payment('2026-10-22'), payment('2026-09-22')])).length,
    0,
  );
  assert.equal(
    inferredSubscriptions(
      withHistory([payment('2026-08-22'), payment('2026-09-02'), payment('2026-10-20')]),
    ).length,
    0,
  );
  assert.equal(
    inferredSubscriptions(
      withHistory([
        payment('2026-08-22', 1000),
        payment('2026-09-22', 9000),
        payment('2026-10-22', 3000),
      ]),
    ).length,
    0,
  );
});

test('weekly and fortnightly estimates normalize to monthly costs', () => {
  const weekly = inferredSubscriptions(
    withHistory(['2026-11-01', '2026-11-08', '2026-11-15'].map((date) => payment(date))),
  )[0]!;
  assert.equal(weekly.frequency, 'weekly');
  assert.equal(weekly.monthlyCents, 4333);
  assert.equal(weekly.nextDate, '2026-11-22');
  const fortnightly = inferredSubscriptions(
    withHistory(['2026-10-18', '2026-11-01', '2026-11-15'].map((date) => payment(date))),
  )[0]!;
  assert.equal(fortnightly.frequency, 'fortnightly');
  assert.equal(fortnightly.monthlyCents, 2167);
});

test('ignores pending, future, duplicate, invalid and stale payments', () => {
  const history = ['2026-08-22', '2026-09-22', '2026-10-22'].map((date) => payment(date));
  const data = withHistory(history);
  data.transactions = [
    { ...history[2]! },
    { ...payment('2026-11-22'), status: 'pending' },
    payment('2026-12-22'),
    payment('invalid'),
    payment('2026-11-16', 0),
  ];
  assert.equal(inferredSubscriptions(data)[0]!.payments.length, 3);
  assert.equal(inferredSubscriptions(data)[0]!.nextDate, '2026-11-22');
  assert.equal(inferredSubscriptions(withHistory(history, '2026-12-16')).length, 0);
});

test('handles month ends, leap years, merchant formatting and modest price changes', () => {
  const items = inferredSubscriptions(
    withHistory(
      [
        payment('2026-08-31', 1000, 'SERVICE'),
        payment('2026-09-30', 1050, 'Service'),
        payment('2026-10-31', 1100, ' Service '),
      ],
      '2026-11-16',
    ),
  );
  assert.equal(items.length, 1);
  assert.equal(items[0]!.nextDate, '2026-11-30');
  assert.equal(items[0]!.amountCents, 1050);
  const leap = inferredSubscriptions(
    withHistory([payment('2024-02-29'), payment('2025-02-28')], '2026-02-01'),
  );
  assert.equal(leap[0]!.nextDate, '2026-02-28');
});

test('historical subscriptions require category reassignment and follow deletion', () => {
  const data = withHistory(
    ['2026-08-22', '2026-09-22', '2026-10-22'].map((date) => ({
      ...payment(date),
      categoryId: 'shopping',
    })),
  );
  data.events = [];
  data.spendingHistory = [];
  data.categories.find((item) => item.id === 'shopping')!.budgetCents = 0;
  assert.equal(financeReducer(data, { type: 'delete-category', id: 'shopping' }), data);
  const updated = financeReducer(data, {
    type: 'delete-category',
    id: 'shopping',
    reassignToId: 'uncategorized',
  });
  assert.equal(inferredSubscriptions(updated)[0]!.categoryId, 'uncategorized');
});
