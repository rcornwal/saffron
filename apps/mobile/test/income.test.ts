/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLocalFinanceRepository } from '../features/finance/data/local-finance-repository';
import { financeReducer } from '../features/finance/domain/reducer';
import { budgetSummary } from '../features/finance/domain/selectors';
import {
  bestIncomeDepositMatch,
  incomeDepositDescriptions,
  incomeDate,
  incomeDates,
  incomeEstimate,
  sourceAmount,
  sourceEvents,
} from '../features/finance/domain/income';
import type {
  IncomeSource,
  IncomeSourceDraft,
  IncomeDeposit,
} from '../features/finance/domain/types';
const snapshot = () => createLocalFinanceRepository().readSnapshot();
const source = (changes: Partial<IncomeSource> = {}): IncomeSource => ({
  id: 'new',
  name: 'Northstar Studio',
  frequency: 'monthly',
  nextDate: '2026-11-20',
  amountCents: null,
  matchText: '',
  ...changes,
});
test('fixed and unknown one-time sources save without inventing amounts or received cash', () => {
  const data = snapshot();
  const fixed = source({ frequency: 'once', amountCents: 12345 });
  const next = financeReducer(data, { type: 'save-income-source', id: fixed.id, draft: fixed });
  assert.equal(next.events.filter((e) => e.incomeSourceId === fixed.id).length, 1);
  assert.equal(next.events.find((e) => e.incomeSourceId === fixed.id)?.amountCents, 12345);
  assert.deepEqual(next.cash, data.cash);
  assert.deepEqual(next.receivedIncome, data.receivedIncome);
  const unknown = financeReducer(data, {
    type: 'save-income-source',
    id: 'new',
    draft: source({ frequency: 'once' }),
  });
  assert.equal(unknown.incomeSources?.at(-1)?.amountCents, null);
  assert.equal(unknown.events.filter((e) => e.incomeSourceId === 'new').length, 0);
});
test('variable income matches normalized descriptions over three completed months and labels estimates uncertain', () => {
  const data = snapshot();
  const draft = source({ name: 'Contract work', matchText: '  NORTHSTAR - STUDIO ' });
  const estimate = incomeEstimate(data, draft)!;
  assert.equal(estimate.amountCents, 80000);
  assert.equal(estimate.monthlyAverageCents, 80000);
  assert.equal(estimate.months, 3);
  assert.equal(estimate.matches.length, 3);
  const next = financeReducer(data, { type: 'save-income-source', id: draft.id, draft });
  const events = next.events.filter((e) => e.incomeSourceId === draft.id);
  assert.ok(events.length > 1);
  assert.ok(
    events.every(
      (e) =>
        e.certainty === 'uncertain' && e.amountBasis === 'historical' && e.amountCents === 80000,
    ),
  );
  assert.equal(budgetSummary(next).safeCents, budgetSummary(data).safeCents);
});
test('historical monthly average and payment average differ when several deposits arrive each month', () => {
  const data = snapshot();
  const salary = data.incomeSources!.find((s) => s.id === 'salary')!;
  const variable = { ...salary, amountCents: null };
  const estimate = incomeEstimate(data, variable)!;
  assert.equal(estimate.amountCents, 320000);
  assert.equal(estimate.monthlyAverageCents, 640000);
  assert.equal(estimate.matches.length, 6);
});
test('unmatched, transferred, refunded, claimed, current, future and old deposits do not inflate an estimate', () => {
  const data = snapshot();
  const base: IncomeDeposit = {
    id: 'candidate',
    name: 'Northstar Studio',
    date: '2026-10-01',
    amountCents: 999999,
  };
  data.incomeHistory!.push(
    { ...base, kind: 'transfer' },
    { ...base, id: 'refund', kind: 'refund' },
    { ...base, id: 'claimed', incomeSourceId: 'salary' },
    { ...base, id: 'current', date: '2026-11-01' },
    { ...base, id: 'future', date: '2026-12-01' },
    { ...base, id: 'old', date: '2026-07-31' },
    { ...base, id: 'unrelated', name: 'Northstar payroll other' },
  );
  assert.equal(incomeEstimate(data, source())?.amountCents, 80000);
  assert.equal(incomeEstimate(data, source({ name: 'Unknown' })), null);
  const duplicate = { ...data.incomeHistory![0]! };
  data.incomeHistory!.push(duplicate);
  assert.equal(incomeEstimate(data, source({ id: 'salary', name: 'Salary' }))?.matches.length, 6);
  const competing = {
    ...data,
    incomeSources: [...data.incomeSources!, source({ id: 'competing' })],
  };
  assert.equal(incomeEstimate(competing, source()), null);
});
test('one or two historical months can estimate income; missing history remains unknown', () => {
  const data = snapshot();
  data.incomeHistory = data.incomeHistory!.filter((d) => d.date.startsWith('2026-10'));
  assert.equal(incomeEstimate(data, source())?.months, 1);
  assert.equal(sourceAmount(data, source()), 80000);
  assert.equal(sourceAmount({ ...data, incomeHistory: [] }, source()), null);
  assert.equal(sourceAmount(data, source({ frequency: 'once' })), null);
});
test('recurrence preserves month-end and leap-year anchors and supports weekly and fortnightly dates', () => {
  assert.deepEqual(incomeDates(source({ nextDate: '2027-01-31' }), '2027-01-01', 100), [
    '2027-01-31',
    '2027-02-28',
    '2027-03-31',
  ]);
  assert.deepEqual(
    incomeDates(source({ frequency: 'weekly', nextDate: '2026-11-17' }), '2026-11-16', 15),
    ['2026-11-17', '2026-11-24', '2026-12-01'],
  );
  assert.deepEqual(
    incomeDates(source({ frequency: 'fortnightly', nextDate: '2026-11-17' }), '2026-11-16', 30),
    ['2026-11-17', '2026-12-01', '2026-12-15'],
  );
  assert.deepEqual(
    incomeDates(source({ frequency: 'yearly', nextDate: '2024-02-29' }), '2025-01-01', 60),
    ['2025-02-28'],
  );
  assert.equal(incomeDate('2026-02-30'), null);
});
test('editing replaces expectations rather than duplicating them and can change fixed to variable or unknown', () => {
  const data = snapshot();
  const original = data.incomeSources!.find((s) => s.id === 'salary')!;
  let next = financeReducer(data, {
    type: 'save-income-source',
    id: 'salary',
    draft: { ...original, amountCents: 350000 },
  });
  assert.ok(
    next.events.filter((e) => e.incomeSourceId === 'salary').every((e) => e.amountCents === 350000),
  );
  const count = next.events.length;
  next = financeReducer(next, {
    type: 'save-income-source',
    id: 'salary',
    draft: { ...original, amountCents: 350000 },
  });
  assert.equal(next.events.length, count);
  next = financeReducer(next, {
    type: 'save-income-source',
    id: 'salary',
    draft: { ...original, amountCents: null },
  });
  assert.ok(
    next.events
      .filter((e) => e.incomeSourceId === 'salary')
      .every((e) => e.amountCents === 320000 && e.certainty === 'uncertain'),
  );
  const unmatched = source({ id: 'unmatched', name: 'No deposits' });
  next = financeReducer(next, { type: 'save-income-source', id: unmatched.id, draft: unmatched });
  assert.equal(next.events.filter((e) => e.incomeSourceId === unmatched.id).length, 0);
});
test('deleting a source removes future expectations but preserves received income and history amounts', () => {
  const data = snapshot();
  const next = financeReducer(data, { type: 'delete-income-source', id: 'salary' });
  assert.ok(next.incomeSources!.every((s) => s.id !== 'salary'));
  assert.ok(next.events.every((e) => e.incomeSourceId !== 'salary'));
  assert.equal(next.receivedIncome.length, data.receivedIncome.length);
  assert.deepEqual(
    next.receivedIncome.map((d) => d.amountCents),
    data.receivedIncome.map((d) => d.amountCents),
  );
  assert.deepEqual(
    next.incomeHistory!.map((d) => d.amountCents),
    data.incomeHistory!.map((d) => d.amountCents),
  );
  assert.equal(financeReducer(data, { type: 'delete-income-source', id: 'missing' }), data);
});
test('invalid source edits fail atomically', () => {
  const data = snapshot();
  const changes: Partial<IncomeSourceDraft>[] = [
    { name: '' },
    { name: 'Alex · Salary' },
    { amountCents: -1 },
    { amountCents: 0 },
    { amountCents: NaN },
    { amountCents: 0.1 },
    { nextDate: '2026-02-30' },
    { frequency: 'once', nextDate: '2026-01-01' },
  ];
  for (const change of changes) {
    const draft = source(change);
    assert.equal(financeReducer(data, { type: 'save-income-source', id: draft.id, draft }), data);
  }
});
test('an already received payment is not also expected on the same day', () => {
  const data = snapshot();
  const draft = source({ nextDate: data.period.today, amountCents: 10000 });
  data.receivedIncome.push({
    id: 'today',
    name: draft.name,
    date: data.period.today,
    amountCents: 10000,
  });
  assert.ok(sourceEvents(data, draft).every((e) => e.date !== data.period.today));
});

test('best-match suggestions support partial names and typos, but leave weak and ambiguous guesses empty', () => {
  const data = snapshot();
  assert.equal(bestIncomeDepositMatch(data, 'Northstar'), 'Northstar Studio');
  assert.equal(bestIncomeDepositMatch(data, 'Nortstar Studios'), 'Northstar Studio');
  assert.equal(bestIncomeDepositMatch(data, 'Harbor'), 'Harbor Consulting');
  assert.equal(bestIncomeDepositMatch(data, 'Unrelated work'), null);
  assert.equal(bestIncomeDepositMatch(data, ''), null);
  assert.equal(bestIncomeDepositMatch(data, 'Alex Salary'), null);
  assert.equal(bestIncomeDepositMatch(data, 'Salary', 'salary'), 'Alex · Salary');
  data.incomeHistory!.push({
    id: 'other-studio',
    name: 'Oak Studio',
    date: '2026-10-20',
    amountCents: 12345,
  });
  assert.equal(bestIncomeDepositMatch(data, 'Studio'), null);
});
test('manual deposit selection overrides the suggestion and estimates only that deposit group', () => {
  const data = snapshot();
  assert.equal(incomeEstimate(data, source({ name: 'Northstar' }))?.amountCents, 80000);
  assert.equal(
    incomeEstimate(data, source({ name: 'Northstar', matchText: 'Harbor Consulting' }))
      ?.amountCents,
    60000,
  );
  assert.equal(incomeEstimate(data, source({ name: 'Harbor' }))?.amountCents, 60000);
  const descriptions = incomeDepositDescriptions(data);
  assert.ok(descriptions.includes('Northstar Studio'));
  assert.ok(descriptions.includes('Harbor Consulting'));
  assert.ok(!descriptions.includes('Alex · Salary'));
  data.incomeHistory!.push({
    id: 'transfer-only',
    name: 'Account transfer',
    date: '2026-10-20',
    amountCents: 12345,
    kind: 'transfer',
  });
  assert.ok(!incomeDepositDescriptions(data).includes('Account transfer'));
  data.incomeHistory!.push({
    id: 'short-name',
    name: 'VA',
    date: '2026-10-20',
    amountCents: 50000,
  });
  assert.equal(incomeEstimate(data, source({ matchText: 'VA' }))?.amountCents, 50000);
});
