/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLocalFinanceRepository } from '../features/finance/data/local-finance-repository';
import { financeReducer } from '../features/finance/domain/reducer';
import {
  billEvents,
  billPaymentProgress,
  billsByCategory,
  billMonthlyCents,
  billSuggestions,
  refreshBillEvents,
} from '../features/finance/domain/bills';
import { budgetSummary, categorySummary } from '../features/finance/domain/selectors';
import type { BillDraft, Bill, Transaction } from '../features/finance/domain/types';
const snapshot = () => createLocalFinanceRepository().readSnapshot();
const draft = (changes: Partial<BillDraft> = {}): BillDraft => ({
  name: 'Internet',
  color: 'purple',
  categoryId: 'home',
  amountCents: 6000,
  nextDate: '2026-11-17',
  frequency: 'monthly',
  kind: 'bill',
  ...changes,
});
const save = (changes: Partial<BillDraft> = {}) =>
  financeReducer(snapshot(), { type: 'save-bill', id: 'internet', draft: draft(changes) });

test('adding a bill schedules expenses without altering actual balances, purchase totals or debts', () => {
  const data = snapshot();
  const next = save();
  assert.equal(next.bills!.length, 3);
  assert.equal(next.bills!.find((item) => item.id === 'internet')!.name, 'Internet');
  assert.deepEqual(next.cash, data.cash);
  assert.deepEqual(next.transactions, data.transactions);
  assert.deepEqual(next.debts, data.debts);
  assert.deepEqual(next.funds, data.funds);
  assert.equal(budgetSummary(next).committedCents, budgetSummary(data).committedCents + 6000);
  assert.equal(
    categorySummary(next, 'home')!.committedCents,
    categorySummary(data, 'home')!.committedCents + 6000,
  );
  assert.equal(next.events.filter((event) => event.billId === 'internet').length, 3);
  assert.equal(budgetSummary(next).spentCents, budgetSummary(data).spentCents);
});

test('recurrence preserves month ends, leap days and weekly cadence; one-time expenses are not monthly costs', () => {
  const jan = save({ nextDate: '2027-01-31' });
  assert.deepEqual(
    billEvents(jan)
      .filter((event) => event.billId === 'internet')
      .map((event) => event.date),
    ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30'],
  );
  const once = save({ frequency: 'once', kind: 'expense' });
  assert.equal(billEvents(once).filter((event) => event.billId === 'internet').length, 1);
  assert.equal(
    billEvents(once).find((event) => event.billId === 'internet')!.certainty,
    'uncertain',
  );
  assert.equal(billMonthlyCents(once.bills!.find((bill) => bill.id === 'internet')!), 0);
  assert.equal(billMonthlyCents({ ...draft(), id: 'weekly', frequency: 'weekly' }), 26000);
  const weekly = save({ frequency: 'weekly' });
  assert.deepEqual(
    billEvents(weekly)
      .filter((event) => event.billId === 'internet')
      .slice(0, 3)
      .map((event) => event.date),
    ['2026-11-17', '2026-11-24', '2026-12-01'],
  );
  const yearly = save({ nextDate: '2028-02-29', frequency: 'yearly' });
  yearly.period.today = '2029-02-01';
  assert.ok(
    billEvents(yearly).some((event) => event.billId === 'internet' && event.date === '2029-02-28'),
  );
});

test('editing replaces generated charges and category/color changes reach forecasts; deletion preserves actual history', () => {
  const data = save();
  const next = financeReducer(data, {
    type: 'save-bill',
    id: 'internet',
    draft: draft({
      name: 'Home internet',
      amountCents: 7500,
      categoryId: 'shopping',
      color: 'rose',
      frequency: 'once',
      nextDate: '2026-11-20',
    }),
  });
  const events = next.events.filter((event) => event.billId === 'internet');
  assert.equal(events.length, 1);
  assert.equal(events[0]!.date, '2026-11-20');
  assert.equal(events[0]!.amountCents, 7500);
  assert.equal(events[0]!.categoryId, 'shopping');
  const deleted = financeReducer(next, { type: 'delete-bill', id: 'internet' });
  assert.equal(
    deleted.events.some((event) => event.billId === 'internet'),
    false,
  );
  assert.equal(
    deleted.bills!.some((bill) => bill.id === 'internet'),
    false,
  );
  assert.deepEqual(deleted.transactions, data.transactions);
});

test('detected payments require review, can be dismissed/restored and are not suggested twice', () => {
  const data = snapshot();
  assert.equal(billSuggestions(data).length, 4);
  const originalCash = budgetSummary(data).committedCents;
  const suggestion = billSuggestions(data)[0]!;
  let next = financeReducer(data, { type: 'dismiss-subscription', id: suggestion.id });
  assert.equal(billSuggestions(next).length, 3);
  assert.equal(budgetSummary(next).committedCents, originalCash);
  next = financeReducer(next, { type: 'restore-subscriptions' });
  assert.equal(billSuggestions(next).length, 4);
  next = financeReducer(next, {
    type: 'save-bill',
    id: 'detected',
    draft: draft({
      name: suggestion.name,
      detectedId: suggestion.id,
      matchName: suggestion.name,
      nextDate: suggestion.nextDate,
      frequency: suggestion.frequency,
      amountCents: suggestion.amountCents,
    }),
  });
  assert.equal(billSuggestions(next).length, 3);
  next = financeReducer(next, { type: 'delete-bill', id: 'detected' });
  assert.equal(billSuggestions(next).length, 3);
});

test('mark paid replaces one planned charge with one actual purchase and adjusts cash once', () => {
  const data = save({ frequency: 'once', nextDate: '2026-11-16' });
  const action = {
    type: 'pay-bill' as const,
    id: 'internet',
    transactionId: 'paid-internet',
    dueDate: '2026-11-16',
  };
  const next = financeReducer(data, action);
  assert.equal(next.cash.availableCents, data.cash.availableCents - 6000);
  assert.equal(budgetSummary(next).spentCents, budgetSummary(data).spentCents + 6000);
  assert.equal(budgetSummary(next).committedCents, budgetSummary(data).committedCents - 6000);
  assert.equal(
    next.events.some((event) => event.billId === 'internet'),
    false,
  );
  assert.equal(next.transactions.at(-1)!.categoryId, 'home');
  assert.equal(financeReducer(next, action), next);
  assert.equal(financeReducer(next, { ...action, transactionId: 'duplicate' }), next);
  const removed = financeReducer(next, { type: 'delete-bill', id: 'internet' });
  assert.ok(removed.transactions.some((item) => item.id === 'paid-internet'));
});

test('exact posted matches fulfill one occurrence; pending, wrong-amount and distant payments do not', () => {
  const data = save({ frequency: 'weekly', nextDate: '2026-11-16' });
  const payment: Transaction = {
    id: 'imported',
    name: 'INTERNET',
    amountCents: 6000,
    date: '2026-11-16',
    categoryId: 'home',
    kind: 'expense',
    status: 'posted',
    member: 'Alex',
    note: '',
  };
  const matched = refreshBillEvents({ ...data, transactions: [...data.transactions, payment] });
  assert.equal(
    matched.events.some((event) => event.billId === 'internet' && event.date === '2026-11-16'),
    false,
  );
  assert.equal(
    matched.events.filter((event) => event.billId === 'internet').length,
    data.events.filter((event) => event.billId === 'internet').length - 1,
  );
  for (const change of [
    { status: 'pending' as const },
    { amountCents: 6100 },
    { date: '2026-11-01' },
  ]) {
    assert.ok(
      billEvents({ ...data, transactions: [...data.transactions, { ...payment, ...change }] }).some(
        (event) => event.billId === 'internet' && event.date === '2026-11-16',
      ),
    );
  }
});

test('explicit payments remain fulfilled after edits and overdue bills stay reserved', () => {
  const data = save({ nextDate: '2026-11-16' });
  let next = financeReducer(data, {
    type: 'pay-bill',
    id: 'internet',
    transactionId: 'paid',
    dueDate: '2026-11-16',
  });
  next = financeReducer(next, {
    type: 'save-bill',
    id: 'internet',
    draft: draft({ nextDate: '2026-11-16', name: 'Renamed', amountCents: 7000 }),
  });
  assert.equal(
    next.events.some((event) => event.billId === 'internet' && event.date === '2026-11-16'),
    false,
  );
  const overdue = { ...data, period: { ...data.period, today: '2026-11-20' } };
  assert.ok(
    budgetSummary(overdue).commitments.some(
      (event) => event.billId === 'internet' && event.date === '2026-11-16',
    ),
  );
});

test('bill-only categories require reassignment and generated events follow it', () => {
  const data = save({ categoryId: 'shopping', nextDate: '2027-02-01' });
  data.events = [];
  data.transactions = [];
  data.spendingHistory = [];
  data.transactionHistory = [];
  data.categories.find((category) => category.id === 'shopping')!.budgetCents = 0;
  assert.equal(financeReducer(data, { type: 'delete-category', id: 'shopping' }), data);
  const next = financeReducer(data, {
    type: 'delete-category',
    id: 'shopping',
    reassignToId: 'uncategorized',
  });
  assert.equal(next.bills!.find((bill) => bill.id === 'internet')!.categoryId, 'uncategorized');
  assert.equal(
    billEvents(next).find((event) => event.billId === 'internet')!.categoryId,
    'uncategorized',
  );
});

test('invalid edits and stale operations fail atomically', () => {
  const data = snapshot();
  const invalid: Partial<BillDraft>[] = [
    { name: ' ' },
    { name: 'Utilities' },
    { amountCents: 0 },
    { amountCents: -1 },
    { amountCents: NaN },
    { amountCents: 1.5 },
    { color: 'invalid' as Bill['color'] },
    { categoryId: 'missing' },
    { categoryId: 'debt' },
    { categoryId: 'savings' },
    { nextDate: '2026-02-30' },
    { nextDate: '2026-11-01' },
    { frequency: 'invalid' as Bill['frequency'] },
    { kind: 'invalid' as Bill['kind'] },
  ];
  for (const change of invalid)
    assert.equal(
      financeReducer(data, { type: 'save-bill', id: 'internet', draft: draft(change) }),
      data,
    );
  assert.equal(financeReducer(data, { type: 'delete-bill', id: 'missing' }), data);
  assert.equal(financeReducer(data, { type: 'dismiss-subscription', id: 'missing' }), data);
});

test('category bill totals include children once, normalize recurring costs and keep one-time dues separate', () => {
  let data = save({ categoryId: 'groceries', frequency: 'yearly', amountCents: 12000 });
  data = financeReducer(data, {
    type: 'save-bill',
    id: 'dining-expense',
    draft: draft({ name: 'Dinner', categoryId: 'dining', frequency: 'once', amountCents: 8000 }),
  });
  const groups = billsByCategory(data);
  const food = groups.find((group) => group.category.id === 'dining')!;
  assert.equal(food.bills.length, 2);
  assert.equal(food.monthlyCents, 1000);
  assert.equal(food.remainingCents, 20000);
  assert.equal(
    groups.reduce((total, group) => total + group.bills.length, 0),
    data.bills!.length,
  );
  assert.equal(
    groups.reduce((total, group) => total + group.monthlyCents, 0),
    data.bills!.reduce((total, bill) => total + billMonthlyCents(bill), 0),
  );
  data = financeReducer(data, {
    type: 'pay-bill',
    id: 'dining-expense',
    transactionId: 'dinner-paid',
    dueDate: '2026-11-17',
  });
  assert.equal(
    billsByCategory(data).find((group) => group.category.id === 'dining')!.remainingCents,
    12000,
  );
  data = financeReducer(data, {
    type: 'delete-category',
    id: 'groceries',
    reassignToId: 'uncategorized',
  });
  assert.equal(
    billsByCategory(data).find((group) => group.category.id === 'uncategorized')!.monthlyCents,
    1000,
  );
});

test('monthly payment progress uses actual occurrences, including one-time bills, rather than normalized monthly costs', () => {
  const data = save({ frequency: 'yearly', amountCents: 12000 });
  const next = financeReducer(data, {
    type: 'save-bill',
    id: 'one-time',
    draft: draft({ name: 'Repair', frequency: 'once', amountCents: 8000 }),
  });
  const paid = financeReducer(next, {
    type: 'pay-bill',
    id: 'one-time',
    transactionId: 'repair-paid',
    dueDate: '2026-11-17',
  });
  const progress = billPaymentProgress(paid);
  assert.equal(progress.paidCents, 8000);
  assert.equal(progress.remainingCents, 55800);
  assert.equal(progress.totalCents, 63800);
  assert.equal(progress.paidRatio, 8000 / 63800);
  const category = billsByCategory(paid).find((group) => group.category.id === 'home')!;
  assert.equal(category.monthlyCents, 44800);
  assert.equal(category.totalCents, progress.totalCents);
  const edited = financeReducer(paid, {
    type: 'save-bill',
    id: 'one-time',
    draft: draft({ name: 'Repair', frequency: 'once', amountCents: 10000 }),
  });
  assert.equal(billPaymentProgress(edited).paidCents, 8000);
  const future = { ...paid, period: { ...paid.period, month: '2027-04', today: '2027-04-01' } };
  const yearlyOnly = new Set(['internet']);
  assert.equal(billPaymentProgress(future, yearlyOnly).totalCents, 0);
  const onlyPaid = new Set(['one-time']);
  assert.equal(billPaymentProgress(paid, onlyPaid).paidRatio, 1);
});
