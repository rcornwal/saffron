/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLocalFinanceRepository } from '../features/finance/data/local-finance-repository';
import { financeReducer } from '../features/finance/domain/reducer';
import {
  validateReview,
  reviewSelection,
  contributionSplit,
} from '../features/finance/domain/review';
import {
  budgetSummary,
  categorySummary,
  savingsSummary,
} from '../features/finance/domain/selectors';
import { billPaymentProgress } from '../features/finance/domain/bills';
import { rootCategories } from '../features/finance/domain/categories';
import type { FinanceSnapshot, ReviewClassification } from '../features/finance/domain/types';
const snapshot = () => createLocalFinanceRepository().readSnapshot();
const accept = (data: FinanceSnapshot, id: string, classification?: ReviewClassification) =>
  financeReducer(data, {
    type: 'accept-review',
    id,
    classification:
      classification ?? reviewSelection(data.pendingReview!.find((item) => item.id === id)!),
  });

test('mock queue is separate from bank posting status and has valid fixed recommendations', () => {
  const data = snapshot();
  assert.equal(data.pendingReview!.length, 6);
  assert.equal(new Set(data.pendingReview!.map((item) => item.id)).size, 6);
  for (const item of data.pendingReview!) {
    assert.equal(validateReview(data, item.id, item.suggestion), null);
    assert.equal(
      data.transactions.some((transaction) => transaction.id === item.id),
      false,
    );
  }
});
test('editing a suggestion changes no financial data and accepting applies it exactly once without changing observed cash', () => {
  const data = snapshot();
  const classification: ReviewClassification = { kind: 'category', categoryId: 'shopping' };
  const edited = financeReducer(data, {
    type: 'save-review-draft',
    id: 'review-coffee',
    classification,
  });
  assert.deepEqual(edited.cash, data.cash);
  assert.deepEqual(edited.transactions, data.transactions);
  assert.equal(edited.pendingReview!.length, 6);
  assert.deepEqual(reviewSelection(edited.pendingReview![0]!), classification);
  const next = accept(edited, 'review-coffee');
  assert.equal(next.pendingReview!.length, 5);
  assert.equal(next.reviewedTransactions!.length, 1);
  assert.equal(next.transactions.at(-1)!.categoryId, 'shopping');
  assert.equal(budgetSummary(next).spentCents, budgetSummary(data).spentCents + 865);
  assert.deepEqual(next.cash, data.cash);
  assert.equal(
    financeReducer(next, { type: 'accept-review', id: 'review-coffee', classification }),
    next,
  );
  assert.equal(data.pendingReview![0]!.draft, undefined);
});
test('splits remain one purchase, update direct and parent totals once, and survive recategorization/deletion', () => {
  const data = snapshot();
  const next = accept(data, 'review-market', {
    kind: 'split',
    splits: [
      { categoryId: 'groceries', amountCents: 10000 },
      { categoryId: 'shopping', amountCents: 2648 },
    ],
  });
  assert.equal(next.transactions.length, data.transactions.length + 1);
  assert.equal(next.transactions.at(-1)!.amountCents, 12648);
  assert.equal(
    categorySummary(next, 'groceries')!.spentCents,
    categorySummary(data, 'groceries')!.spentCents + 10000,
  );
  assert.equal(
    categorySummary(next, 'dining')!.spentCents,
    categorySummary(data, 'dining')!.spentCents + 10000,
  );
  assert.equal(
    categorySummary(next, 'shopping')!.spentCents,
    categorySummary(data, 'shopping')!.spentCents + 2648,
  );
  assert.equal(
    rootCategories(next).reduce(
      (total, category) => total + categorySummary(next, category.id)!.spentCents,
      0,
    ),
    budgetSummary(next).spentCents,
  );
  const deleted = financeReducer(next, {
    type: 'delete-category',
    id: 'groceries',
    reassignToId: 'shopping',
  });
  assert.equal(deleted.transactions.at(-1)!.splits, undefined);
  assert.equal(deleted.transactions.at(-1)!.categoryId, 'shopping');
  assert.equal(budgetSummary(deleted).spentCents, budgetSummary(next).spentCents);
  const single = financeReducer(next, {
    type: 'recategorize',
    transactionId: 'review-market',
    categoryId: 'dining',
  });
  assert.equal(single.transactions.at(-1)!.splits, undefined);
  assert.equal(budgetSummary(single).spentCents, budgetSummary(next).spentCents);
  const sibling = accept(data, 'review-market', {
    kind: 'split',
    splits: [
      { categoryId: 'groceries', amountCents: 10000 },
      { categoryId: 'dining', amountCents: 2648 },
    ],
  });
  assert.equal(
    categorySummary(sibling, 'dining')!.spentCents,
    categorySummary(data, 'dining')!.spentCents + 12648,
  );
});
test('invalid splits, missing destinations, wrong direction and stale references fail atomically', () => {
  const data = snapshot();
  const invalid: ReviewClassification[] = [
    { kind: 'category', categoryId: 'missing' },
    { kind: 'category', categoryId: 'debt' },
    { kind: 'debt', debtId: 'missing' },
    { kind: 'subscription', billId: 'missing' },
    { kind: 'income', incomeSourceId: 'salary' },
    { kind: 'split', splits: [] },
    { kind: 'split', splits: [{ categoryId: 'groceries', amountCents: 12648 }] },
    {
      kind: 'split',
      splits: [
        { categoryId: 'groceries', amountCents: 10000 },
        { categoryId: 'shopping', amountCents: 2649 },
      ],
    },
    {
      kind: 'split',
      splits: [
        { categoryId: 'groceries', amountCents: 10000 },
        { categoryId: 'groceries', amountCents: 2648 },
      ],
    },
    {
      kind: 'split',
      splits: [
        { categoryId: 'groceries', amountCents: 12648 },
        { categoryId: 'shopping', amountCents: 0 },
      ],
    },
    {
      kind: 'split',
      splits: [
        { categoryId: 'groceries', amountCents: 10000.5 },
        { categoryId: 'shopping', amountCents: 2647.5 },
      ],
    },
  ];
  for (const classification of invalid) {
    assert.ok(validateReview(data, 'review-market', classification));
    assert.equal(accept(data, 'review-market', classification), data);
  }
  assert.ok(validateReview(data, 'review-payroll', { kind: 'category', categoryId: 'groceries' }));
  const duplicate = {
    ...data,
    transactions: [...data.transactions, { ...data.transactions[0]!, id: 'review-market' }],
  };
  assert.equal(accept(duplicate, 'review-market'), duplicate);
});
test('debt acceptance records the payment and fulfills its expected occurrence without treating it as a purchase or assuming principal', () => {
  const data = snapshot();
  const next = accept(data, 'review-debt');
  assert.equal(next.debtPayments!.find((item) => item.id === 'review-debt')!.amountCents, 20000);
  assert.deepEqual(next.transactions, data.transactions);
  assert.deepEqual(next.cash, data.cash);
  assert.deepEqual(next.debts, data.debts);
  assert.equal(
    next.events.some((event) => event.debtId === 'everyday' && event.date === '2026-11-17'),
    false,
  );
  assert.equal(budgetSummary(next).spentCents, budgetSummary(data).spentCents);
});
test('explicitly reviewed subscription fulfills its bill even with an early payment, keeps the category, and never debits cash twice', () => {
  const data = snapshot();
  const next = accept(data, 'review-stream');
  const purchase = next.transactions.find((item) => item.id === 'review-stream')!;
  assert.equal(purchase.billId, 'streaming');
  assert.equal(purchase.billDueDate, '2026-11-22');
  assert.equal(purchase.categoryId, 'home');
  assert.equal(
    next.events.some((event) => event.billId === 'streaming' && event.date === '2026-11-22'),
    false,
  );
  assert.equal(billPaymentProgress(next).paidCents, 1800);
  assert.deepEqual(next.cash, data.cash);
  assert.equal(budgetSummary(next).spentCents, budgetSummary(data).spentCents + 1800);
});
test('reviewed income is received under the selected source and fulfills nearby expected income despite a different deposit description', () => {
  const data = snapshot();
  const next = accept(data, 'review-payroll');
  const deposit = next.receivedIncome.find((item) => item.id === 'review-payroll')!;
  assert.equal(deposit.incomeSourceId, 'salary');
  assert.equal(deposit.amountCents, 320000);
  assert.equal(deposit.name, 'ACME Payroll');
  assert.equal(
    next.events.some((event) => event.incomeSourceId === 'salary' && event.date === '2026-11-18'),
    false,
  );
  assert.deepEqual(next.cash, data.cash);
  assert.deepEqual(next.transactions, data.transactions);
  const source = next.incomeSources!.find((source) => source.id === 'salary')!;
  const edited = financeReducer(next, {
    type: 'save-income-source',
    id: 'salary',
    draft: { ...source, name: 'Paycheck' },
  });
  assert.equal(
    edited.events.some((event) => event.incomeSourceId === 'salary' && event.date === '2026-11-18'),
    false,
  );
});
test('savings review applies configured contributions once, conserves cents and handles an unassigned share', () => {
  const data = snapshot();
  const next = accept(data, 'review-savings');
  assert.equal(savingsSummary(next).totalCents, savingsSummary(data).totalCents + 25000);
  assert.equal(next.funds[0]!.balanceCents, data.funds[0]!.balanceCents + 15000);
  assert.equal(next.funds[1]!.balanceCents, data.funds[1]!.balanceCents + 7500);
  assert.equal(next.funds[2]!.balanceCents, data.funds[2]!.balanceCents + 2500);
  assert.deepEqual(next.cash, data.cash);
  assert.deepEqual(next.transactions, data.transactions);
  assert.deepEqual(next.receivedIncome, data.receivedIncome);
  const partial = {
    ...data,
    funds: data.funds.map((fund, index) => ({ ...fund, contributionPercent: [50, 25, 0][index]! })),
  };
  const portions = contributionSplit(partial, 101);
  assert.equal(
    portions.reduce((sum, part) => sum + part.amountCents, 0),
    101,
  );
  assert.equal(portions.find((part) => part.fundId === '')!.amountCents, 25);
  const withdrawal = {
    ...data,
    pendingReview: data.pendingReview!.map((item) =>
      item.id === 'review-savings'
        ? { ...item, account: 'Savings account', accountKind: 'savings' as const }
        : item,
    ),
  };
  assert.equal(
    savingsSummary(accept(withdrawal, 'review-savings')).totalCents,
    savingsSummary(data).totalCents - 25000,
  );
  const empty = {
    ...withdrawal,
    funds: withdrawal.funds.map((fund) => ({ ...fund, balanceCents: 0 })),
    unallocatedSavingsCents: 0,
  };
  assert.equal(accept(empty, 'review-savings'), empty);
});
test('a deposit assigned to Savings increases funds even when it arrives in checking with no existing savings', () => {
  const initial = snapshot();
  for (const accountKind of ['spending', 'savings'] as const) {
    const data: FinanceSnapshot = {
      ...initial,
      funds: initial.funds.map((fund) => ({ ...fund, balanceCents: 0 })),
      unallocatedSavingsCents: 0,
      pendingReview: initial.pendingReview!.map((item) =>
        item.id === 'review-payroll' ? { ...item, accountKind } : item,
      ),
    };
    assert.equal(validateReview(data, 'review-payroll', { kind: 'savings' }), null);
    const next = accept(data, 'review-payroll', { kind: 'savings' });
    assert.equal(savingsSummary(next).totalCents, 320000);
    for (const portion of contributionSplit(data, 320000)) {
      assert.equal(
        portion.fundId
          ? next.funds.find((fund) => fund.id === portion.fundId)!.balanceCents
          : next.unallocatedSavingsCents,
        portion.amountCents,
      );
    }
    assert.deepEqual(next.cash, data.cash);
    assert.deepEqual(next.receivedIncome, data.receivedIncome);
    assert.deepEqual(next.transactions, data.transactions);
    assert.equal(accept(next, 'review-payroll', { kind: 'savings' }), next);
  }
});
test('a deposit split between income and Savings increases only the assigned fund amount', () => {
  const data = snapshot();
  const next = accept(data, 'review-payroll', {
    kind: 'split',
    splits: [
      { kind: 'income', incomeSourceId: 'salary', amountCents: 270000 },
      { kind: 'savings', amountCents: 50000 },
    ],
  });
  assert.equal(savingsSummary(next).totalCents, savingsSummary(data).totalCents + 50000);
  assert.equal(next.receivedIncome.at(-1)!.amountCents, 270000);
  assert.deepEqual(next.cash, data.cash);
  assert.deepEqual(next.transactions, data.transactions);
});
test('category deletion also reassigns outstanding review suggestions and saved split decisions', () => {
  const data = financeReducer(snapshot(), {
    type: 'save-review-draft',
    id: 'review-market',
    classification: {
      kind: 'split',
      splits: [
        { categoryId: 'groceries', amountCents: 10000 },
        { categoryId: 'shopping', amountCents: 2648 },
      ],
    },
  });
  const next = financeReducer(data, {
    type: 'delete-category',
    id: 'groceries',
    reassignToId: 'shopping',
  });
  const item = next.pendingReview!.find((item) => item.id === 'review-market')!;
  assert.deepEqual(item.suggestion, { kind: 'category', categoryId: 'shopping' });
  assert.deepEqual(item.draft, { kind: 'category', categoryId: 'shopping' });
  assert.equal(validateReview(next, item.id, reviewSelection(item)), null);
});
test('pending bank postings can be classified separately from confirming received money', () => {
  const data = snapshot();
  data.pendingReview = data.pendingReview!.map((item) =>
    item.id === 'review-payroll' ? { ...item, bankStatus: 'pending' } : item,
  );
  const next = accept(data, 'review-payroll');
  assert.equal(
    next.pendingReview!.some((item) => item.id === 'review-payroll'),
    false,
  );
  assert.deepEqual(next.receivedIncome, data.receivedIncome);
  assert.equal(next.reviewedTransactions!.at(-1)!.bankStatus, 'pending');
});

test('mixed spending, bill, debt and savings allocations are applied once and only purchase portions count as spending', () => {
  const data = snapshot();
  const classification: ReviewClassification = {
    kind: 'split',
    splits: [
      { categoryId: 'groceries', amountCents: 5000 },
      { kind: 'debt', debtId: 'everyday', amountCents: 4000 },
      { kind: 'subscription', billId: 'streaming', amountCents: 1800 },
      { kind: 'savings', amountCents: 1848 },
    ],
  };
  const next = accept(data, 'review-market', classification);
  const purchase = next.transactions.find((item) => item.id === 'review-market')!;
  assert.equal(next.reviewedTransactions!.length, 1);
  assert.equal(next.reviewedTransactions![0]!.amountCents, 12648);
  assert.equal(purchase.amountCents, 6800);
  assert.equal(purchase.originalAmountCents, 12648);
  assert.equal(
    purchase.splits!.reduce((sum, part) => sum + part.amountCents, 0),
    6800,
  );
  assert.equal(budgetSummary(next).spentCents, budgetSummary(data).spentCents + 6800);
  assert.equal(
    categorySummary(next, 'groceries')!.spentCents,
    categorySummary(data, 'groceries')!.spentCents + 5000,
  );
  assert.equal(
    next.debtPayments!.find((payment) => payment.id === 'review-market:part:1')!.amountCents,
    4000,
  );
  assert.deepEqual(next.debts, data.debts);
  assert.equal(savingsSummary(next).totalCents, savingsSummary(data).totalCents + 1848);
  assert.equal(billPaymentProgress(next).paidCents, 1800);
  assert.deepEqual(next.cash, data.cash);
  assert.equal(accept(next, 'review-market', classification), next);
  const reassigned = financeReducer(next, {
    type: 'recategorize',
    transactionId: 'review-market',
    categoryId: 'shopping',
  });
  assert.equal(billPaymentProgress(reassigned).paidCents, 1800);
  const deleted = financeReducer(next, {
    type: 'delete-category',
    id: 'home',
    reassignToId: 'shopping',
  });
  assert.equal(billPaymentProgress(deleted).paidCents, 1800);
  assert.equal(budgetSummary(deleted).spentCents, budgetSummary(next).spentCents);
});

test('mixed non-purchase allocations do not create an expense and invalid later destinations cannot partially apply', () => {
  const data = snapshot();
  const classification: ReviewClassification = {
    kind: 'split',
    splits: [
      { kind: 'debt', debtId: 'everyday', amountCents: 400 },
      { kind: 'savings', amountCents: 465 },
    ],
  };
  const next = accept(data, 'review-coffee', classification);
  assert.deepEqual(next.transactions, data.transactions);
  assert.equal(next.debtPayments!.at(-1)!.amountCents, 400);
  assert.equal(savingsSummary(next).totalCents, savingsSummary(data).totalCents + 465);
  assert.deepEqual(next.cash, data.cash);
  assert.equal(
    accept(data, 'review-coffee', {
      kind: 'split',
      splits: [
        { kind: 'debt', debtId: 'everyday', amountCents: 400 },
        { kind: 'subscription', billId: 'missing', amountCents: 465 },
      ],
    }),
    data,
  );
  assert.equal(
    accept(data, 'review-coffee', {
      kind: 'split',
      splits: [
        { kind: 'debt', debtId: 'everyday', amountCents: 400 },
        { kind: 'debt', debtId: 'everyday', amountCents: 465 },
      ],
    }),
    data,
  );
});

test('an incoming deposit can be split between income sources without increasing cash or purchase totals', () => {
  const data = snapshot();
  const next = accept(data, 'review-payroll', {
    kind: 'split',
    splits: [
      { kind: 'income', incomeSourceId: 'salary', amountCents: 200000 },
      { kind: 'income', incomeSourceId: 'design', amountCents: 120000 },
    ],
  });
  const deposits = next.receivedIncome.filter((item) => item.id.startsWith('review-payroll:part:'));
  assert.equal(deposits.length, 2);
  assert.equal(
    deposits.reduce((total, item) => total + item.amountCents, 0),
    320000,
  );
  assert.deepEqual(next.cash, data.cash);
  assert.deepEqual(next.transactions, data.transactions);
  assert.equal(
    accept(data, 'review-payroll', {
      kind: 'split',
      splits: [
        { kind: 'income', incomeSourceId: 'salary', amountCents: 200000 },
        { categoryId: 'groceries', amountCents: 120000 },
      ],
    }),
    data,
  );
});
