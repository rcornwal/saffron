/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLocalFinanceRepository } from '../features/finance/data/local-finance-repository';
import { financeReducer } from '../features/finance/domain/reducer';
import {
  debtSummary,
  debtProgress,
  debtPaymentStatus,
  debtPayoffLabel,
  debtPaymentEvents,
} from '../features/finance/domain/debts';
import { budgetSummary } from '../features/finance/domain/selectors';
import type { DebtDraft, Debt } from '../features/finance/domain/types';
const snapshot = () => createLocalFinanceRepository().readSnapshot();
const draft = (changes: Partial<DebtDraft> = {}): DebtDraft => ({
  name: 'New card',
  term: 'short',
  startingCents: 100000,
  balanceCents: 80000,
  paymentCents: 10000,
  apr: 0,
  color: 'coral',
  nextPaymentDate: '2026-11-20',
  ...changes,
});
test('debt creation stores an independent source, schedules payments and preserves actual money and purchases', () => {
  const data = snapshot();
  const next = financeReducer(data, { type: 'save-debt', id: 'new', draft: draft() });
  const debt = next.debts.find((d) => d.id === 'new')!;
  assert.equal(debt.trackedSince, data.period.today);
  assert.equal(debt.term, 'short');
  assert.equal(debt.color, 'coral');
  assert.ok(next.events.some((e) => e.debtId === 'new' && e.amountCents === 10000));
  assert.deepEqual(next.cash, data.cash);
  assert.deepEqual(next.transactions, data.transactions);
  assert.equal(budgetSummary(next).spentCents, budgetSummary(data).spentCents);
});
test('short-term, long-term and all summaries reconcile and exclude paid-off monthly payments', () => {
  const data = snapshot();
  assert.equal(debtSummary(data, 'short').balanceCents, 326000);
  assert.equal(debtSummary(data, 'long').balanceCents, 680000);
  assert.equal(debtSummary(data, 'all').balanceCents, 1006000);
  assert.equal(debtSummary(data, 'short').paymentCents, 33000);
  assert.equal(debtSummary(data, 'long').paymentCents, 32000);
  assert.equal(debtSummary({ ...data, debts: [] }, 'short').ratio, 0);
  const next = financeReducer(data, {
    type: 'save-debt',
    id: 'everyday',
    draft: { ...data.debts.find((d) => d.id === 'everyday')!, term: 'long' },
  });
  assert.equal(debtSummary(next, 'short').balanceCents, 78000);
  assert.equal(debtSummary(next, 'long').balanceCents, 928000);
});
test('payoff progress is bounded and paid-off status does not mistake increased debt for progress', () => {
  const debt = snapshot().debts[0]!;
  assert.deepEqual(debtProgress({ ...debt, startingCents: 10000, balanceCents: 2500 }), {
    paidCents: 7500,
    ratio: 0.75,
    percent: 75,
  });
  assert.equal(debtProgress({ ...debt, balanceCents: 0 }).ratio, 1);
  assert.equal(debtProgress({ ...debt, balanceCents: debt.startingCents + 1 }).ratio, 0);
  assert.equal(debtPayoffLabel({ ...debt, balanceCents: 0 }), 'Paid off');
  assert.equal(debtPayoffLabel({ ...debt, paymentCents: 0 }), 'Set a monthly payment');
  assert.equal(debtPayoffLabel({ ...debt, paymentCents: 1 }), 'Payment isn’t reducing the balance');
});
test('actual payments drive the 30-day warning; scheduled payments and paid-off records do not', () => {
  const data = snapshot();
  const personal = data.debts.find((d) => d.id === 'personal')!;
  assert.equal(debtPaymentStatus(data, personal).needsAttention, true);
  assert.ok(data.events.some((e) => e.debtId === 'personal'));
  assert.equal(
    debtPaymentStatus(
      data,
      data.debts.find((d) => d.id === 'everyday')!,
    ).needsAttention,
    false,
  );
  assert.equal(
    debtPaymentStatus(
      { ...data, debtPayments: [] },
      data.debts.find((d) => d.id === 'laptop')!,
    ).needsAttention,
    false,
  );
  const created = financeReducer(data, { type: 'save-debt', id: 'new', draft: draft() });
  const debt = created.debts.find((d) => d.id === 'new')!;
  assert.equal(debtPaymentStatus(created, debt).needsAttention, false);
  assert.equal(
    debtPaymentStatus({ ...created, period: { ...created.period, today: '2026-12-15' } }, debt)
      .needsAttention,
    false,
  );
  assert.equal(
    debtPaymentStatus({ ...created, period: { ...created.period, today: '2026-12-16' } }, debt)
      .needsAttention,
    true,
  );
});
test('recording a payment clears the warning without assuming that all money reduced principal', () => {
  const data = snapshot();
  const before = data.debts.find((d) => d.id === 'personal')!;
  const next = financeReducer(data, {
    type: 'record-debt-payment',
    id: 'received',
    debtId: 'personal',
    date: data.period.today,
    amountCents: 32000,
    balanceAfterCents: null,
  });
  assert.equal(debtPaymentStatus(next, before).needsAttention, false);
  assert.equal(next.debts.find((d) => d.id === 'personal')!.balanceCents, before.balanceCents);
  assert.equal(next.debtPayments!.length, data.debtPayments!.length + 1);
  assert.deepEqual(next.cash, data.cash);
  assert.deepEqual(next.transactions, data.transactions);
});
test('a lender balance updates progress and zero balance completes a debt and cancels future payments', () => {
  const data = snapshot();
  const next = financeReducer(data, {
    type: 'record-debt-payment',
    id: 'last',
    debtId: 'bicycle',
    date: data.period.today,
    amountCents: 78000,
    balanceAfterCents: 0,
  });
  assert.equal(next.debts.find((d) => d.id === 'bicycle')!.balanceCents, 0);
  assert.ok(next.events.every((e) => e.debtId !== 'bicycle'));
  assert.equal(debtSummary(next, 'short').paymentCents, 20000);
  assert.equal(debtProgress(next.debts.find((d) => d.id === 'bicycle')!).percent, 100);
});
test('marking paid off makes no fake payment and supports reopening with an edited balance', () => {
  const data = snapshot();
  let next = financeReducer(data, { type: 'pay-off-debt', id: 'everyday' });
  assert.equal(next.debts.find((d) => d.id === 'everyday')!.balanceCents, 0);
  assert.deepEqual(next.debtPayments, data.debtPayments);
  assert.ok(next.events.every((e) => e.debtId !== 'everyday'));
  next = financeReducer(next, {
    type: 'save-debt',
    id: 'everyday',
    draft: { ...next.debts.find((d) => d.id === 'everyday')!, balanceCents: 50000 },
  });
  assert.ok(next.events.some((e) => e.debtId === 'everyday'));
  assert.equal(debtProgress(next.debts.find((d) => d.id === 'everyday')!).percent, 84);
});
test('editing a debt replaces scheduled events, including partial final payments and month-end anchors', () => {
  const data = snapshot();
  const debt: Debt = {
    ...data.debts[0]!,
    ...draft({ balanceCents: 25000, paymentCents: 20000, apr: 0, nextPaymentDate: '2026-11-30' }),
  };
  const schedule = debtPaymentEvents(data, debt);
  assert.deepEqual(
    schedule.map((e) => e.amountCents),
    [20000, 5000],
  );
  assert.deepEqual(
    schedule.map((e) => e.date),
    ['2026-11-30', '2026-12-30'],
  );
  const leap = { ...data, period: { ...data.period, today: '2027-01-01' } };
  assert.deepEqual(
    debtPaymentEvents(leap, { ...debt, balanceCents: 100000, nextPaymentDate: '2027-01-31' }).map(
      (e) => e.date,
    ),
    ['2027-01-31', '2027-02-28', '2027-03-31'],
  );
  let next = financeReducer(data, {
    type: 'save-debt',
    id: 'everyday',
    draft: draft({ name: 'Everyday card' }),
  });
  const count = next.events.length;
  next = financeReducer(next, {
    type: 'save-debt',
    id: 'everyday',
    draft: draft({ name: 'Everyday card' }),
  });
  assert.equal(next.events.length, count);
});
test('early and partial payments reduce the nearest due payment without hiding an unrelated monthly payment', () => {
  const data = snapshot();
  const debt = data.debts.find((d) => d.id === 'everyday')!;
  const next = financeReducer(data, {
    type: 'record-debt-payment',
    id: 'early',
    debtId: debt.id,
    date: data.period.today,
    amountCents: 10000,
    balanceAfterCents: 240000,
  });
  assert.equal(
    next.events.find((e) => e.debtId === debt.id && e.date === '2026-11-17')?.amountCents,
    10000,
  );
  const done = financeReducer(next, {
    type: 'record-debt-payment',
    id: 'remaining',
    debtId: debt.id,
    date: data.period.today,
    amountCents: 10000,
    balanceAfterCents: null,
  });
  assert.ok(done.events.every((e) => e.debtId !== debt.id || e.date !== '2026-11-17'));
  assert.ok(done.events.some((e) => e.debtId === debt.id && e.date === '2026-12-17'));
  assert.ok(
    debtPaymentEvents(
      data,
      data.debts.find((d) => d.id === 'bicycle')!,
    ).some((e) => e.date === '2026-11-28'),
  );
});
test('deleting debt removes its plans but archives recorded payments and leaves budgets unchanged', () => {
  const data = snapshot();
  const next = financeReducer(data, { type: 'delete-debt', id: 'personal' });
  assert.ok(next.debts.every((d) => d.id !== 'personal'));
  assert.ok(next.events.every((e) => e.debtId !== 'personal'));
  assert.equal(next.debtPayments!.length, data.debtPayments!.length);
  assert.equal(next.debtPayments!.find((p) => p.id === 'personal-oct')!.debtId, null);
  assert.equal(next.debtPayments!.find((p) => p.id === 'personal-oct')!.debtName, 'Personal loan');
  assert.deepEqual(next.cash, data.cash);
  assert.deepEqual(next.categories, data.categories);
});
test('invalid edits and payment records fail atomically, including duplicates and stale balance updates', () => {
  const data = snapshot();
  for (const change of [
    { name: '' },
    { name: 'Personal loan' },
    { startingCents: 0 },
    { startingCents: 1.5 },
    { balanceCents: -1 },
    { paymentCents: -1 },
    { apr: NaN },
    { apr: -1 },
    { apr: 1001 },
    { nextPaymentDate: '2026-02-30' },
  ]) {
    assert.equal(
      financeReducer(data, { type: 'save-debt', id: 'new', draft: draft(change) }),
      data,
    );
  }
  for (const change of [
    { id: 'personal-oct' },
    { debtId: 'missing' },
    { date: '2026-11-17' },
    { date: '2026-02-30' },
    { amountCents: 0 },
    { amountCents: 0.1 },
    { balanceAfterCents: -1 },
    { date: '2026-10-01', balanceAfterCents: 1000 },
  ]) {
    assert.equal(
      financeReducer(data, {
        type: 'record-debt-payment',
        id: 'new-payment',
        debtId: 'personal',
        date: data.period.today,
        amountCents: 1000,
        balanceAfterCents: null,
        ...change,
      }),
      data,
    );
  }
  assert.equal(financeReducer(data, { type: 'delete-debt', id: 'missing' }), data);
  assert.equal(financeReducer(data, { type: 'pay-off-debt', id: 'missing' }), data);
});
