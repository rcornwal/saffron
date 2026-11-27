/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLocalFinanceRepository } from '../features/finance/data/local-finance-repository';
import {
  spendabilitySummary,
  categoryPace,
  budgetSummary,
} from '../features/finance/domain/selectors';
import { financeReducer } from '../features/finance/domain/reducer';

const snapshot = () => createLocalFinanceRepository().readSnapshot();

test('household scope is a total and category scopes are capped by it', () => {
  const data = snapshot();
  data.period.today = '2026-11-29';
  data.events = data.events.filter((event) => !event.billId || event.date >= data.period.today);
  data.cash.availableCents = 60000;
  const household = spendabilitySummary(data)!;
  assert.equal(household.category, null);
  assert.equal(household.safeCents, 10000);
  assert.equal(spendabilitySummary(data, 'groceries')!.safeCents, 10000);
  const sumOfCategoryMaxima = data.categories
    .filter((item) => item.kind === 'flexible')
    .reduce((sum, item) => sum + spendabilitySummary(data, item.id)!.safeCents, 0);
  assert.ok(
    sumOfCategoryMaxima > household.safeCents,
    'category maxima are alternatives sharing the same cash, not separate allocations',
  );
  const lowCash = { ...data, cash: { ...data.cash, availableCents: 55000 } };
  assert.equal(spendabilitySummary(lowCash, 'groceries')!.safeCents, 5000);
  assert.equal(
    spendabilitySummary({ ...data, cash: { ...data.cash, availableCents: 0 } }, 'groceries')!
      .safeCents,
    0,
  );
});
test('parent category spendability includes eligible children once', () => {
  const data = snapshot();
  data.period.today = '2026-11-29';
  const original = data.categories.find((item) => item.id === 'groceries')!;
  const grouped = financeReducer(data, {
    type: 'save-category',
    id: 'groceries',
    draft: { name: original.name, color: original.color, parentId: 'dining' },
  });
  const parent = spendabilitySummary(grouped, 'dining')!;
  assert.equal(parent.budgetCents, 135000);
  assert.equal(parent.remainingCents, 44070);
  assert.equal(parent.safeCents, 44070);
  assert.equal(spendabilitySummary(grouped, 'groceries')!.safeCents, 27720);
  assert.equal(parent.household.safeCents, 65070);
});
test('unbudgeted, over-budget, missing and scheduled scopes do not invent available spending', () => {
  const data = snapshot();
  assert.equal(spendabilitySummary(data, 'uncategorized')!.safeCents, 0);
  assert.equal(spendabilitySummary(data, 'missing'), null);
  assert.equal(spendabilitySummary(data, 'home'), null);
  const over = {
    ...data,
    transactions: data.transactions.map((item) =>
      item.id === 'market-5' ? { ...item, amountCents: item.amountCents + 40000 } : item,
    ),
  };
  assert.equal(spendabilitySummary(over, 'groceries')!.safeCents, 0);
});
test('known category commitments are reserved from cash and the relevant budget', () => {
  const data = snapshot();
  data.categories.find((item) => item.id === 'groceries')!.budgetCents = 120000;
  const planned = {
    id: 'grocery-delivery',
    name: 'Grocery delivery',
    date: '2026-11-17',
    amountCents: 20000,
    categoryId: 'groceries',
    kind: 'expense' as const,
    certainty: 'confirmed' as const,
  };
  const forecast = { ...data, events: [...data.events, planned] };
  const scope = spendabilitySummary(forecast, 'groceries')!;
  assert.equal(scope.household.safeCents, 800);
  assert.equal(scope.reservedCents, 20000);
  assert.equal(scope.safeCents, 0);
  const later = { ...data, events: [...data.events, { ...planned, date: '2026-11-25' }] };
  assert.equal(
    spendabilitySummary(later, 'groceries')!.reservedCents,
    20000,
    'monthly budget reservations survive a payday boundary',
  );
  assert.equal(spendabilitySummary(later, 'groceries')!.safeCents, 8070);
  assert.equal(
    budgetSummary(later).availableCents,
    50000,
    'later payments are not incorrectly deducted from this cash horizon',
  );
});
test('uncertain income does not change the horizon or become current cash', () => {
  const data = snapshot();
  const forecast = {
    ...data,
    events: [
      ...data.events,
      {
        id: 'uncertain',
        name: 'Maybe',
        date: '2026-11-17',
        amountCents: 9999999,
        categoryId: null,
        kind: 'income' as const,
        certainty: 'uncertain' as const,
      },
    ],
  };
  assert.equal(spendabilitySummary(forecast)!.safeCents, 800);
  assert.equal(spendabilitySummary(forecast)!.household.horizonDate, '2026-11-18');
  const noPayday = { ...data, events: data.events.filter((item) => item.kind !== 'income') };
  assert.equal(budgetSummary(noPayday).horizonDate, '2026-11-30');
  const laterPayday = {
    ...data,
    events: data.events.map((item) =>
      item.kind === 'income' ? { ...item, date: '2026-12-04' } : item,
    ),
  };
  assert.equal(budgetSummary(laterPayday).horizonDate, '2026-11-30');
  assert.equal(budgetSummary(laterPayday).horizonIsPayday, false);
});
test('flexible category statuses compare spending with monthly pace', () => {
  const data = snapshot();
  assert.equal(categoryPace(data, 'groceries')!.label, 'Slow Down');
  assert.equal(categoryPace(data, 'transport')!.label, 'On Track');
  const under = {
    ...data,
    transactions: data.transactions.filter((item) => item.categoryId !== 'groceries'),
  };
  assert.equal(categoryPace(under, 'groceries')!.label, 'Underspending');
  assert.equal(categoryPace(data, 'uncategorized')!.label, 'No Budget');
  assert.equal(categoryPace(data, 'missing'), null);
});
test('scheduled obligations are checked against commitments, not elapsed-month pace', () => {
  const data = snapshot();
  assert.equal(categoryPace(data, 'savings')!.label, 'On Track');
  assert.equal(categoryPace(data, 'home')!.label, 'On Track');
  const over = {
    ...data,
    categories: data.categories.map((item) =>
      item.id === 'home' ? { ...item, budgetCents: 200000 } : item,
    ),
  };
  assert.equal(categoryPace(over, 'home')!.label, 'Slow Down');
});

test('Over Budget is red for actual overspending, including parent rollups, but not forecast-only excess', () => {
  const data = snapshot();
  const spent = data.transactions
    .filter((item) => item.categoryId === 'groceries')
    .reduce((sum, item) => sum + item.amountCents, 0);
  const withBudget = (cents: number) => ({
    ...data,
    categories: data.categories.map((item) =>
      item.id === 'groceries' ? { ...item, budgetCents: cents } : item,
    ),
  });
  const over = withBudget(spent - 1);
  assert.equal(categoryPace(over, 'groceries')!.label, 'Over Budget');
  assert.equal(categoryPace(over, 'groceries')!.tone, 'red');
  assert.equal(categoryPace(withBudget(spent), 'groceries')!.label, 'Slow Down');
  assert.equal(categoryPace(withBudget(0), 'groceries')!.label, 'No Budget');
  const parentOver = {
    ...over,
    categories: over.categories.map((item) =>
      item.id === 'dining' ? { ...item, budgetCents: 0 } : item,
    ),
  };
  assert.equal(categoryPace(parentOver, 'dining')!.label, 'Over Budget');
  const scheduled = {
    ...data,
    categories: data.categories.map((item) =>
      item.id === 'home' ? { ...item, budgetCents: 179999 } : item,
    ),
  };
  assert.equal(categoryPace(scheduled, 'home')!.label, 'Over Budget');
});

test('warnings pause recommendations even when cash and monthly budget remain', () => {
  const data = snapshot();
  const household = budgetSummary(data);
  assert.equal(household.availableCents, 50000);
  assert.equal(household.safeCents, 800);
  assert.equal(spendabilitySummary(data, 'groceries')!.pause?.label, 'Slow Down');
  assert.equal(spendabilitySummary(data, 'groceries')!.safeCents, 0);
  assert.equal(spendabilitySummary(data, 'transport')!.safeCents, 800);
  data.cash.availableCents = 9999999;
  assert.equal(spendabilitySummary(data, 'groceries')!.safeCents, 0);
  assert.equal(budgetSummary(data).safeCents, 800);
  data.categories.find((item) => item.id === 'groceries')!.budgetCents = 50000;
  assert.equal(spendabilitySummary(data, 'groceries')!.pause?.label, 'Over Budget');
  assert.equal(spendabilitySummary(data, 'groceries')!.safeCents, 0);
});

test('parent warnings constrain healthy children and a child overspend keeps its stronger warning', () => {
  const data = snapshot();
  data.categories.find((item) => item.id === 'groceries')!.budgetCents = 120000;
  data.categories.find((item) => item.id === 'dining')!.budgetCents = 30000;
  assert.equal(categoryPace(data, 'groceries')!.label, 'On Track');
  assert.equal(categoryPace(data, 'dining')!.label, 'Slow Down');
  assert.equal(spendabilitySummary(data, 'groceries')!.safeCents, 0);
  assert.equal(spendabilitySummary(data, 'groceries')!.pause?.id, 'dining');
  data.categories.find((item) => item.id === 'groceries')!.budgetCents = 50000;
  data.categories.find((item) => item.id === 'dining')!.budgetCents = 85000;
  assert.equal(categoryPace(data, 'dining')!.label, 'Slow Down');
  assert.equal(spendabilitySummary(data, 'groceries')!.pause?.label, 'Over Budget');
});

test('a healthy parent excludes an ahead-of-pace child and counts eligible room once', () => {
  const data = snapshot();
  data.categories.find((item) => item.id === 'dining')!.budgetCents = 100000;
  assert.equal(categoryPace(data, 'dining')!.label, 'Underspending');
  assert.equal(spendabilitySummary(data, 'groceries')!.safeCents, 0);
  const parent = spendabilitySummary(data, 'dining')!;
  assert.equal(parent.paceRoomCents, 23070);
  assert.equal(budgetSummary(data).paceAvailableCents, parent.paceRoomCents + 800);
});

test('recommendations recover when time catches up and stay within the displayed horizon', () => {
  const data = snapshot();
  assert.equal(spendabilitySummary(data, 'groceries')!.safeCents, 0);
  data.period.today = '2026-11-29';
  const scope = spendabilitySummary(data, 'groceries')!;
  assert.equal(scope.pause, null);
  assert.equal(scope.household.horizonDate, '2026-11-30');
  assert.equal(scope.safeCents, 27720);
});

test('other months cannot change current spending, statuses, or recommendations', () => {
  const data = snapshot();
  const original = budgetSummary(data);
  for (const month of ['2026-10', '2026-12']) {
    data.transactions.push({
      ...data.transactions[0]!,
      id: month,
      categoryId: 'transport',
      date: `${month}-17`,
      amountCents: 999999,
    });
    data.events.push({
      id: `${month}-bill`,
      name: 'Other month',
      date: `${month}-17`,
      amountCents: 999999,
      categoryId: 'transport',
      kind: 'expense',
      certainty: 'confirmed',
    });
  }
  assert.deepEqual(budgetSummary(data), original);
  assert.equal(categoryPace(data, 'transport')!.label, 'On Track');
});

test('payments due today reduce recommendations and amounts never go negative', () => {
  const data = snapshot();
  data.events.push({
    id: 'today',
    name: 'Transport today',
    date: data.period.today,
    amountCents: 1000,
    categoryId: 'transport',
    kind: 'expense',
    certainty: 'confirmed',
  });
  assert.equal(budgetSummary(data).committedCents, 63000);
  assert.equal(spendabilitySummary(data, 'transport')!.safeCents, 0);
  assert.equal(budgetSummary(data).safeCents, 0);
});
