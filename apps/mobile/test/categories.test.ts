/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLocalFinanceRepository } from '../features/finance/data/local-finance-repository';
import { financeReducer } from '../features/finance/domain/reducer';
import { categorySummary, budgetSummary, sum } from '../features/finance/domain/selectors';
import {
  categoryInfo,
  categoryLabel,
  rootCategories,
  validateCategorySave,
  validateCategoryDelete,
  categoryDeletionImpact,
  UNCATEGORIZED_ID,
} from '../features/finance/domain/categories';
import type { CategoryDraft, FinanceSnapshot } from '../features/finance/domain/types';

const snapshot = () => createLocalFinanceRepository().readSnapshot();
const draft = (
  data: FinanceSnapshot,
  id: string,
  changes: Partial<CategoryDraft> = {},
): CategoryDraft => {
  const item = data.categories.find((item) => item.id === id)!;
  return { name: item.name, color: item.color, parentId: item.parentId, ...changes };
};
const groupGroceries = (data = snapshot()) =>
  financeReducer(data, {
    type: 'save-category',
    id: 'groceries',
    draft: draft(data, 'groceries', { parentId: 'dining' }),
  });
const assertNoOrphans = (data: FinanceSnapshot) => {
  for (const item of data.transactions)
    assert.ok(data.categories.some((category) => category.id === item.categoryId));
  for (const item of data.events)
    if (item.categoryId)
      assert.ok(data.categories.some((category) => category.id === item.categoryId));
  for (const item of data.categories)
    if (item.parentId)
      assert.equal(
        data.categories.find((category) => category.id === item.parentId)?.parentId,
        null,
      );
};

test('creating a category stores a trimmed name, chosen color and zero direct budget', () => {
  const state = snapshot();
  const updated = financeReducer(state, {
    type: 'save-category',
    id: 'pets',
    draft: { name: '  Pets  ', color: 'teal', parentId: null },
  });
  const created = updated.categories.find((item) => item.id === 'pets')!;
  assert.equal(created.name, 'Pets');
  assert.equal(created.color, 'teal');
  assert.equal(created.budgetCents, 0);
  for (const key of [
    'plannedCents',
    'spentCents',
    'remainingCents',
    'availableCents',
    'safeCents',
  ] as const) {
    assert.equal(budgetSummary(updated)[key], budgetSummary(state)[key]);
  }
  assert.equal(budgetSummary(updated).categoryPaceRooms.pets, 0);
});
test('rejects blank names, sibling duplicates, cycles and third-level nesting', () => {
  const state = snapshot();
  const grouped = groupGroceries(state);
  assert.ok(validateCategorySave(state, 'new', { name: ' ', color: 'purple', parentId: null }));
  assert.ok(
    validateCategorySave(state, 'new', { name: 'groceries', color: 'purple', parentId: 'dining' }),
  );
  assert.ok(
    validateCategorySave(state, 'groceries', draft(state, 'groceries', { parentId: 'groceries' })),
  );
  assert.ok(
    validateCategorySave(grouped, 'new', { name: 'Coffee', color: 'blue', parentId: 'groceries' }),
  );
  assert.ok(
    validateCategorySave(grouped, 'dining', draft(grouped, 'dining', { parentId: 'shopping' })),
  );
  assert.equal(
    financeReducer(grouped, {
      type: 'save-category',
      id: 'dining',
      draft: draft(grouped, 'dining', { parentId: 'groceries' }),
    }),
    grouped,
  );
  assertNoOrphans(grouped);
});
test('parent summaries include direct and child spending and budgets once', () => {
  const state = snapshot();
  const grouped = groupGroceries(state);
  const parent = categorySummary(grouped, 'dining')!;
  assert.equal(parent.spentCents, 28650 + 62280);
  assert.equal(parent.budgetCents, 45000 + 90000);
  assert.equal(parent.directBudgetCents, 45000);
  assert.equal(categorySummary(grouped, 'groceries')!.budgetCents, 90000);
  assert.equal(
    parent.transactions.length,
    new Set(parent.transactions.map((item) => item.id)).size,
  );
  assert.equal(
    sum(rootCategories(grouped).map((item) => categorySummary(grouped, item.id)!.spentCents)),
    budgetSummary(grouped).spentCents,
  );
  assert.equal(
    sum(rootCategories(grouped).map((item) => categorySummary(grouped, item.id)!.budgetCents)),
    budgetSummary(grouped).plannedCents,
  );
  assert.deepEqual(budgetSummary(grouped), budgetSummary(state));
});
test('children inherit parent colors dynamically while keeping their own icons', () => {
  const grouped = groupGroceries();
  assert.equal(categoryInfo(grouped, 'groceries')!.color, 'orange');
  const recolored = financeReducer(grouped, {
    type: 'save-category',
    id: 'dining',
    draft: draft(grouped, 'dining', { color: 'rose' }),
  });
  assert.equal(categoryInfo(recolored, 'groceries')!.color, 'rose');
  assert.equal(categoryInfo(recolored, 'groceries')!.icon, 'basket');
  assert.equal(categoryInfo(recolored, 'dining')!.icon, 'coffee');
  assert.equal(categoryLabel(recolored, 'groceries'), 'Food & drink / Groceries');
});
test('moving a child out restores a separate rollup without altering household totals', () => {
  const grouped = groupGroceries();
  const detached = financeReducer(grouped, {
    type: 'save-category',
    id: 'groceries',
    draft: draft(grouped, 'groceries', { parentId: null, color: 'green' }),
  });
  assert.equal(categorySummary(detached, 'dining')!.spentCents, 28650);
  assert.equal(categorySummary(detached, 'groceries')!.spentCents, 62280);
  assert.deepEqual(budgetSummary(detached), budgetSummary(grouped));
  assertNoOrphans(detached);
});
test('expected purchase rollups do not count debt payments as purchases', () => {
  const state = snapshot();
  const grouped = financeReducer(state, {
    type: 'save-category',
    id: 'debt',
    draft: draft(state, 'debt', { parentId: 'home' }),
  });
  assert.equal(categorySummary(grouped, 'home')!.expectedPurchaseCents, 43800);
  assert.equal(categorySummary(grouped, 'home')!.committedCents, 43800 + 65000);
  assert.deepEqual(budgetSummary(grouped), budgetSummary(state));
});
test('deleting an in-use category requires an explicit valid destination', () => {
  const state = snapshot();
  assert.ok(categoryDeletionImpact(state, 'groceries').requiresDestination);
  for (const target of [undefined, 'missing', 'groceries']) {
    assert.ok(validateCategoryDelete(state, 'groceries', target));
    assert.equal(
      financeReducer(state, { type: 'delete-category', id: 'groceries', reassignToId: target }),
      state,
    );
  }
});
test('deletion moves direct activity and budget and safely reparents children', () => {
  const state = groupGroceries();
  const before = budgetSummary(state);
  const updated = financeReducer(state, {
    type: 'delete-category',
    id: 'dining',
    reassignToId: 'shopping',
  });
  assert.equal(
    updated.categories.some((item) => item.id === 'dining'),
    false,
  );
  assert.equal(updated.categories.find((item) => item.id === 'groceries')!.parentId, 'shopping');
  assert.equal(
    updated.categories.find((item) => item.id === 'shopping')!.budgetCents,
    30000 + 45000,
  );
  assert.equal(categorySummary(updated, 'shopping')!.budgetCents, 30000 + 45000 + 90000);
  assert.equal(updated.transactions.filter((item) => item.categoryId === 'shopping').length, 5);
  assert.equal(budgetSummary(updated).plannedCents, before.plannedCents);
  assert.equal(budgetSummary(updated).spentCents, before.spentCents);
  assert.equal(categoryInfo(updated, 'groceries')!.color, 'purple');
  assertNoOrphans(updated);
});
test('Uncategorized is a reassignment destination and is protected from editing/deletion', () => {
  const state = snapshot();
  const updated = financeReducer(state, {
    type: 'delete-category',
    id: 'home',
    reassignToId: UNCATEGORIZED_ID,
  });
  assert.equal(
    updated.transactions.find((item) => item.id === 'rent')!.categoryId,
    UNCATEGORIZED_ID,
  );
  assert.equal(
    updated.events.find((item) => item.id === 'utilities')!.categoryId,
    UNCATEGORIZED_ID,
  );
  assert.equal(
    updated.categories.find((item) => item.id === UNCATEGORIZED_ID)!.budgetCents,
    230000,
  );
  assert.equal(budgetSummary(updated).plannedCents, budgetSummary(state).plannedCents);
  assert.ok(validateCategoryDelete(updated, UNCATEGORIZED_ID, 'groceries'));
  assert.ok(
    validateCategorySave(
      updated,
      UNCATEGORIZED_ID,
      draft(updated, UNCATEGORIZED_ID, { name: 'Other' }),
    ),
  );
  assertNoOrphans(updated);
});
test('deletion cannot create a third level or duplicate sibling names', () => {
  let state = groupGroceries();
  state = financeReducer(state, {
    type: 'save-category',
    id: 'other-groceries',
    draft: { name: 'Groceries', color: 'blue', parentId: 'shopping' },
  });
  assert.ok(validateCategoryDelete(state, 'dining', 'groceries'));
  assert.ok(validateCategoryDelete(state, 'dining', 'shopping'));
  assert.equal(
    financeReducer(state, { type: 'delete-category', id: 'dining', reassignToId: 'shopping' }),
    state,
  );
});
test('empty categories can be deleted without a destination, while budget-only categories cannot', () => {
  const state = financeReducer(snapshot(), {
    type: 'save-category',
    id: 'empty',
    draft: { name: 'Empty', color: 'blue', parentId: null },
  });
  assert.equal(validateCategoryDelete(state, 'empty'), null);
  assert.equal(
    financeReducer(state, { type: 'delete-category', id: 'empty' }).categories.some(
      (item) => item.id === 'empty',
    ),
    false,
  );
  assert.ok(validateCategoryDelete(state, 'savings'));
});
test('purchase recategorization supports new children under scheduled categories', () => {
  const state = financeReducer(snapshot(), {
    type: 'save-category',
    id: 'repairs',
    draft: { name: 'Repairs', color: 'blue', parentId: 'home' },
  });
  const updated = financeReducer(state, {
    type: 'recategorize',
    transactionId: 'home-store',
    categoryId: 'repairs',
  });
  assert.equal(
    updated.transactions.find((item) => item.id === 'home-store')!.categoryId,
    'repairs',
  );
  assert.equal(categorySummary(updated, 'home')!.spentCents, 180000 + 19800);
});
