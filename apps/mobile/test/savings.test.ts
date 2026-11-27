/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLocalFinanceRepository } from '../features/finance/data/local-finance-repository';
import { financeReducer } from '../features/finance/domain/reducer';
import { savingsSummary } from '../features/finance/domain/selectors';
import {
  parseMoney,
  validateSavingsAction,
  type SavingsAction,
} from '../features/finance/domain/savings';
const snapshot = () => createLocalFinanceRepository().readSnapshot();
test('fund creation and edits preserve overall savings and existing contributions', () => {
  const data = snapshot();
  const created = financeReducer(data, {
    type: 'save-fund',
    id: 'new',
    draft: { name: ' Holiday ', color: 'teal', targetCents: null },
  });
  assert.equal(created.funds.at(-1)?.name, 'Holiday');
  assert.equal(created.funds.at(-1)?.balanceCents, 0);
  assert.equal(created.funds.at(-1)?.contributionPercent, 0);
  assert.equal(savingsSummary(created).totalCents, savingsSummary(data).totalCents);
  const updated = financeReducer(created, {
    type: 'save-fund',
    id: 'emergency',
    draft: { name: 'Rainy day', color: 'green', targetCents: 1000000 },
  });
  assert.equal(updated.funds[0]?.balanceCents, data.funds[0]?.balanceCents);
  assert.equal(updated.funds[0]?.contributionPercent, 60);
  assert.equal(updated.funds[0]?.targetCents, 1000000);
});
test('invalid names, duplicate names, and invalid goals are rejected', () => {
  const data = snapshot();
  for (const draft of [
    { name: ' ', color: 'teal' as const, targetCents: null },
    { name: 'travel', color: 'teal' as const, targetCents: null },
    ...[-1, 0, 1.5, Infinity, NaN].map((targetCents) => ({
      name: 'New',
      color: 'blue' as const,
      targetCents,
    })),
  ]) {
    assert.equal(financeReducer(data, { type: 'save-fund', id: 'new', draft }), data);
  }
});
test('splits affect future contributions only and can leave a percentage unassigned', () => {
  const data = snapshot();
  const updated = financeReducer(data, {
    type: 'split-savings',
    percentages: { emergency: 40, travel: 20, 'home-projects': 10 },
  });
  assert.deepEqual(
    updated.funds.map((f) => f.balanceCents),
    data.funds.map((f) => f.balanceCents),
  );
  assert.equal(
    updated.funds.reduce((sum, f) => sum + f.contributionPercent, 0),
    70,
  );
  const invalidSplits: Record<string, number>[] = [
    { emergency: 80, travel: 30, 'home-projects': 10 },
    { emergency: 40, travel: 20 },
    { emergency: 40, travel: 20, 'home-projects': -1 },
    { emergency: 40, travel: 20, 'home-projects': 1.5 },
    { emergency: 40, travel: 20, 'home-projects': 10, unknown: 0 },
  ];
  for (const percentages of invalidSplits) {
    assert.equal(financeReducer(data, { type: 'split-savings', percentages }), data);
  }
});
test('moving savings between funds and unassigned preserves totals exactly, including cents', () => {
  const data = snapshot();
  let updated = financeReducer(data, {
    type: 'move-savings',
    from: '',
    to: 'travel',
    amountCents: 12345,
  });
  assert.equal(updated.unallocatedSavingsCents, 37655);
  assert.equal(updated.funds.find((f) => f.id === 'travel')?.balanceCents, 247345);
  updated = financeReducer(updated, {
    type: 'move-savings',
    from: 'emergency',
    to: 'travel',
    amountCents: 10001,
  });
  updated = financeReducer(updated, {
    type: 'move-savings',
    from: 'travel',
    to: '',
    amountCents: 257346,
  });
  assert.equal(updated.funds.find((f) => f.id === 'travel')?.balanceCents, 0);
  assert.equal(savingsSummary(updated).totalCents, savingsSummary(data).totalCents);
  assert.deepEqual(
    updated.funds.map((f) => f.contributionPercent),
    data.funds.map((f) => f.contributionPercent),
  );
  assert.equal(data.unallocatedSavingsCents, 50000);
});
test('invalid moves cannot overdraw or create money', () => {
  const data = snapshot();
  const actions: SavingsAction[] = [
    ...[0, -1, 0.1, Infinity, NaN, 50001].map((amountCents) => ({
      type: 'move-savings' as const,
      from: '',
      to: 'travel',
      amountCents,
    })),
    { type: 'move-savings', from: 'travel', to: 'travel', amountCents: 1 },
    { type: 'move-savings', from: 'missing', to: '', amountCents: 1 },
    { type: 'move-savings', from: '', to: 'missing', amountCents: 1 },
  ];
  for (const action of actions) {
    assert.ok(validateSavingsAction(data, action));
    assert.equal(financeReducer(data, action), data);
  }
});
test('deleting funds preserves all money and releases the future split without redistributing it', () => {
  const data = snapshot();
  let updated = financeReducer(data, { type: 'delete-fund', id: 'emergency' });
  assert.equal(updated.unallocatedSavingsCents, 830000);
  assert.deepEqual(
    updated.funds.map((f) => f.contributionPercent),
    [30, 10],
  );
  for (const f of updated.funds)
    updated = financeReducer(updated, { type: 'delete-fund', id: f.id });
  assert.equal(updated.funds.length, 0);
  assert.equal(updated.unallocatedSavingsCents, savingsSummary(data).totalCents);
  assert.equal(financeReducer(updated, { type: 'delete-fund', id: 'missing' }), updated);
});
test('money input accepts exact cents and rejects ambiguous or invalid amounts', () => {
  assert.equal(parseMoney('123.45'), 12345);
  assert.equal(parseMoney(' 12 '), 1200);
  for (const value of ['', '-1', '1.234', '1e3', '1,000', 'NaN', 'Infinity'])
    assert.equal(parseMoney(value), null);
});
