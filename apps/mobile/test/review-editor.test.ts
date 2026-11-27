/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLocalFinanceRepository } from '../features/finance/data/local-finance-repository';
import {
  initialReviewEditor,
  reviewEditorClassification,
  splitEditorValidAmounts,
  updateReviewEditorPart,
} from '../features/finance/review-editor-model';
import { validateReview } from '../features/finance/domain/review';

test('split editing starts with one complete allocation and keeps the original destination type', () => {
  const data = createLocalFinanceRepository().readSnapshot();
  for (const item of data.pendingReview!) {
    const draft = initialReviewEditor(item);
    assert.equal(draft.splits.length, 1);
    assert.equal(Number(draft.splits[0]!.amount) * 100, item.amountCents);
    draft.kind = 'split';
    assert.ok(splitEditorValidAmounts(draft, item.amountCents));
    assert.equal(
      validateReview(data, item.id, reviewEditorClassification(draft, item.amountCents)),
      null,
    );
    assert.deepEqual(reviewEditorClassification(draft, item.amountCents), item.suggestion);
  }
});
test('unfinished, over-allocated, zero and invalid amounts cannot save, while exact mixed allocations can', () => {
  const data = createLocalFinanceRepository().readSnapshot();
  const item = data.pendingReview![0]!;
  const draft = initialReviewEditor(item);
  draft.kind = 'split';
  draft.splits.push({ key: 'new', kind: 'savings', targetId: '', amount: '0' });
  assert.equal(splitEditorValidAmounts(draft, item.amountCents), false);
  draft.splits[0]!.amount = '4';
  draft.splits[1]!.amount = '4.65';
  assert.equal(splitEditorValidAmounts(draft, item.amountCents), true);
  assert.equal(
    validateReview(data, item.id, reviewEditorClassification(draft, item.amountCents)),
    null,
  );
  for (const amount of ['4.66', '', 'abc', '-1', '0']) {
    draft.splits[1]!.amount = amount;
    assert.equal(splitEditorValidAmounts(draft, item.amountCents), false);
  }
  draft.splits.splice(1);
  draft.splits[0]!.amount = '4';
  assert.equal(splitEditorValidAmounts(draft, item.amountCents), false);
  assert.ok(validateReview(data, item.id, reviewEditorClassification(draft, item.amountCents)));
});

test('two allocations share the total when either amount changes, preserving exact cents and the typed value', () => {
  const data = createLocalFinanceRepository().readSnapshot();
  const item = data.pendingReview![0]!;
  let draft = initialReviewEditor(item);
  draft.kind = 'split';
  draft.splits.push({ key: 'second', kind: 'savings', targetId: '', amount: '0.00' });
  draft = updateReviewEditorPart(draft, { ...draft.splits[1]!, amount: '3.01' }, item.amountCents);
  assert.equal(draft.splits[0]!.amount, '5.64');
  assert.equal(draft.splits[1]!.amount, '3.01');
  draft = updateReviewEditorPart(draft, { ...draft.splits[0]!, amount: '6' }, item.amountCents);
  assert.equal(draft.splits[0]!.amount, '6');
  assert.equal(draft.splits[1]!.amount, '2.65');
  assert.ok(splitEditorValidAmounts(draft, item.amountCents));
  draft = updateReviewEditorPart(draft, { ...draft.splits[0]!, amount: '0.00' }, item.amountCents);
  assert.equal(draft.splits[1]!.amount, '8.65');
  assert.equal(splitEditorValidAmounts(draft, item.amountCents), false);
});

test('destination changes, incomplete or oversized amounts, and three-way splits do not redistribute other allocations', () => {
  const data = createLocalFinanceRepository().readSnapshot();
  const item = data.pendingReview![0]!;
  const draft = initialReviewEditor(item);
  draft.kind = 'split';
  draft.splits[0]!.amount = '4.00';
  draft.splits.push({ key: 'second', kind: 'savings', targetId: '', amount: '4.65' });
  for (const amount of ['', '9', 'abc']) {
    const next = updateReviewEditorPart(draft, { ...draft.splits[0]!, amount }, item.amountCents);
    assert.equal(next.splits[1]!.amount, '4.65');
  }
  const changed = updateReviewEditorPart(
    draft,
    { ...draft.splits[0]!, targetId: 'shopping' },
    item.amountCents,
  );
  assert.equal(changed.splits[1]!.amount, '4.65');
  const three = {
    ...draft,
    splits: [
      ...draft.splits,
      { key: 'third', kind: 'category' as const, targetId: 'shopping', amount: '1.00' },
    ],
  };
  const next = updateReviewEditorPart(
    three,
    { ...three.splits[0]!, amount: '2.00' },
    item.amountCents,
  );
  assert.equal(next.splits[1]!.amount, '4.65');
  assert.equal(next.splits[2]!.amount, '1.00');
});
