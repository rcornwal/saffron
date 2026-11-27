/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLocalFinanceRepository } from '../features/finance/data/local-finance-repository';
import {
  accountsSummary,
  validateAccountAction,
  type AccountAction,
} from '../features/finance/domain/accounts';
import { financeReducer } from '../features/finance/domain/reducer';
import { savingsSummary } from '../features/finance/domain/selectors';

test('mock accounts are grouped once per bank and reconcile to current cash and savings', () => {
  const data = createLocalFinanceRepository().readSnapshot();
  const { groups, totalCents } = accountsSummary(data);
  const accounts = groups.flatMap((group) => group.accounts);
  assert.equal(groups.length, 2);
  assert.equal(accounts.length, 4);
  assert.equal(new Set(accounts.map((account) => account.id)).size, accounts.length);
  for (const group of groups) {
    assert.ok(data.banks!.some((bank) => bank.id === group.bank.id));
    assert.ok(group.accounts.every((account) => account.bankId === group.bank.id));
  }
  for (const account of accounts) {
    assert.ok(data.household.members.includes(account.ownerName));
    assert.ok(account.name.trim());
    assert.ok(Number.isSafeInteger(account.balanceCents));
  }
  assert.equal(
    accounts
      .filter((account) => account.type === 'checking')
      .reduce((sum, account) => sum + account.balanceCents, 0),
    data.cash.availableCents,
  );
  assert.equal(
    accounts
      .filter((account) => account.type === 'savings')
      .reduce((sum, account) => sum + account.balanceCents, 0),
    savingsSummary(data).totalCents,
  );
  assert.equal(totalCents, data.cash.availableCents + savingsSummary(data).totalCents);
});

test('adding and removing accounts updates the register and exact totals without rewriting other finances', () => {
  const data = createLocalFinanceRepository().readSnapshot();
  const action: AccountAction = {
    type: 'add-account',
    id: 'new-checking',
    draft: {
      bankId: 'chase',
      name: '  New checking  ',
      type: 'checking',
      ownerName: 'Alex Morgan',
      balanceCents: 12345,
    },
  };
  assert.equal(validateAccountAction(data, action), null);
  const added = financeReducer(data, action);
  assert.equal(added.accounts!.at(-1)!.name, 'New checking');
  assert.equal(added.banks!.length, data.banks!.length);
  assert.equal(accountsSummary(added).totalCents, accountsSummary(data).totalCents + 12345);
  assert.equal(financeReducer(added, action), added);
  for (const key of [
    'cash',
    'funds',
    'unallocatedSavingsCents',
    'transactions',
    'pendingReview',
    'receivedIncome',
    'debts',
  ] as const)
    assert.deepEqual(added[key], data[key]);
  const removed = financeReducer(added, { type: 'remove-account', id: action.id });
  assert.deepEqual(removed.accounts, data.accounts);
  assert.equal(accountsSummary(removed).totalCents, accountsSummary(data).totalCents);
  assert.equal(financeReducer(removed, { type: 'remove-account', id: action.id }), removed);
});

test('adding a new bank is atomic, trimmed and reuses existing bank names', () => {
  const data = createLocalFinanceRepository().readSnapshot();
  const action: AccountAction = {
    type: 'add-account',
    id: 'local-savings',
    bank: { id: 'local', name: '  Local credit union  ' },
    draft: {
      bankId: 'local',
      name: 'Savings',
      type: 'savings',
      ownerName: 'Jamie Morgan',
      balanceCents: 0,
    },
  };
  const added = financeReducer(data, action);
  assert.equal(added.banks!.at(-1)!.name, 'Local credit union');
  assert.equal(accountsSummary(added).groups.at(-1)!.bank.id, 'local');
  const reused = financeReducer(added, {
    ...action,
    id: 'second-savings',
    bank: { id: 'another', name: 'LOCAL CREDIT UNION' },
    draft: { ...action.draft, bankId: 'another' },
  });
  assert.equal(reused.banks!.length, added.banks!.length);
  assert.equal(reused.accounts!.at(-1)!.bankId, 'local');
  const invalid = { ...action, bank: { id: 'local', name: '' } };
  assert.equal(financeReducer(data, invalid), data);
  assert.deepEqual(data.accounts!.length, 4);
});

test('invalid account details are rejected and removing the last account leaves an empty register', () => {
  const data = createLocalFinanceRepository().readSnapshot();
  const draft = {
    bankId: 'chase',
    name: 'Checking',
    type: 'checking' as const,
    ownerName: 'Alex Morgan',
    balanceCents: 0,
  };
  for (const changes of [
    { name: '' },
    { ownerName: 'Unknown' },
    { bankId: 'missing' },
    { balanceCents: NaN },
    { balanceCents: 1.5 },
    { balanceCents: Number.MAX_SAFE_INTEGER },
  ]) {
    const action: AccountAction = {
      type: 'add-account',
      id: 'invalid',
      draft: { ...draft, ...changes },
    };
    assert.ok(validateAccountAction(data, action));
    assert.equal(financeReducer(data, action), data);
  }
  const empty = data.accounts!.reduce(
    (state, account) => financeReducer(state, { type: 'remove-account', id: account.id }),
    data,
  );
  assert.deepEqual(accountsSummary(empty), { groups: [], totalCents: 0 });
  assert.deepEqual(empty.transactions, data.transactions);
  assert.deepEqual(empty.funds, data.funds);
});

test('missing bank details preserve accounts, cents and overdrafts; empty accounts total zero', () => {
  const data = createLocalFinanceRepository().readSnapshot();
  const account = data.accounts![0]!;
  const summary = accountsSummary({
    ...data,
    banks: [],
    accounts: [{ ...account, balanceCents: -12345 }],
  });
  assert.equal(summary.groups[0]!.bank.name, 'Bank unavailable');
  assert.equal(summary.groups[0]!.accounts.length, 1);
  assert.equal(summary.totalCents, -12345);
  assert.deepEqual(accountsSummary({ ...data, accounts: undefined }), {
    groups: [],
    totalCents: 0,
  });
});
