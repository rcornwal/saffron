import { parseMoney } from '../../lib/money-input';
import type { ReviewClassification, ReviewDestination, ReviewTransaction } from './domain/types';
import { reviewSelection } from './domain/review';
import {
  destinationFromTarget,
  destinationId,
  reviewParts,
  reviewPart,
  splitDestination,
} from './domain/review-parts';
export interface ReviewEditorPart {
  key: string;
  kind: ReviewDestination['kind'];
  targetId: string;
  amount: string;
}
export interface ReviewEditorDraft {
  kind: ReviewClassification['kind'];
  targetId: string;
  splits: ReviewEditorPart[];
  newPartKey?: string;
  quickCreate?: boolean;
  createdTarget?: boolean;
}
export function initialReviewEditor(item: ReviewTransaction): ReviewEditorDraft {
  const selection = reviewSelection(item);
  return {
    kind: selection.kind,
    targetId: selection.kind === 'split' ? '' : destinationId(selection),
    splits: reviewParts(selection, item.amountCents).map((part, index) => {
      const destination = splitDestination(part);
      return {
        key: `split-${index}`,
        kind: destination.kind,
        targetId: destinationId(destination),
        amount: String(part.amountCents / 100),
      };
    }),
  };
}
export function reviewEditorClassification(
  draft: ReviewEditorDraft,
  totalCents: number,
): ReviewClassification {
  if (draft.kind !== 'split') return destinationFromTarget(draft.kind, draft.targetId);
  if (draft.splits.length === 1 && parseMoney(draft.splits[0]!.amount) === totalCents)
    return destinationFromTarget(draft.splits[0]!.kind, draft.splits[0]!.targetId);
  return {
    kind: 'split',
    splits: draft.splits.map((part) =>
      reviewPart(destinationFromTarget(part.kind, part.targetId), parseMoney(part.amount) ?? NaN),
    ),
  };
}
export function splitEditorValidAmounts(draft: ReviewEditorDraft, totalCents: number) {
  return (
    draft.splits.length > 0 &&
    draft.splits.every((part) => {
      const amount = parseMoney(part.amount);
      return amount !== null && amount > 0;
    }) &&
    draft.splits.reduce((total, part) => total + (parseMoney(part.amount) ?? 0), 0) === totalCents
  );
}

export function updateReviewEditorPart(
  draft: ReviewEditorDraft,
  next: ReviewEditorPart,
  totalCents: number,
): ReviewEditorDraft {
  const previous = draft.splits.find((part) => part.key === next.key);
  if (!previous) return draft;
  const amount = parseMoney(next.amount);
  const linked =
    draft.splits.length === 2 &&
    previous.amount !== next.amount &&
    amount !== null &&
    amount <= totalCents;
  return {
    ...draft,
    splits: draft.splits.map((part) =>
      part.key === next.key
        ? next
        : linked
          ? { ...part, amount: ((totalCents - amount!) / 100).toFixed(2) }
          : part,
    ),
  };
}
