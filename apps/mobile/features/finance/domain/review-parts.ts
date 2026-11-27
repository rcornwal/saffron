import type { ReviewClassification, ReviewDestination, ReviewSplit } from './types';
export function splitDestination(part: ReviewSplit): ReviewDestination {
  if (!part.kind) return { kind: 'category', categoryId: part.categoryId };
  const { amountCents, ...destination } = part;
  return destination;
}
export function destinationId(destination: ReviewDestination) {
  switch (destination.kind) {
    case 'category':
      return destination.categoryId;
    case 'debt':
      return destination.debtId;
    case 'subscription':
      return destination.billId;
    case 'income':
      return destination.incomeSourceId;
    case 'savings':
      return '';
  }
}
export function destinationFromTarget(
  kind: ReviewDestination['kind'],
  id: string,
): ReviewDestination {
  switch (kind) {
    case 'category':
      return { kind, categoryId: id };
    case 'debt':
      return { kind, debtId: id };
    case 'subscription':
      return { kind, billId: id };
    case 'income':
      return { kind, incomeSourceId: id };
    case 'savings':
      return { kind };
  }
}
export const destinationKey = (destination: ReviewDestination) =>
  `${destination.kind}:${destinationId(destination)}`;
export function reviewPart(destination: ReviewDestination, amountCents: number): ReviewSplit {
  return destination.kind === 'category'
    ? { categoryId: destination.categoryId, amountCents }
    : { ...destination, amountCents };
}
export const reviewParts = (selection: ReviewClassification, amountCents: number): ReviewSplit[] =>
  selection.kind === 'split' ? selection.splits : [reviewPart(selection, amountCents)];
export function mergeReviewParts(parts: ReviewSplit[]): ReviewClassification {
  const groups = new Map<string, { destination: ReviewDestination; amountCents: number }>();
  for (const part of parts) {
    const destination = splitDestination(part);
    const key = destinationKey(destination);
    const existing = groups.get(key);
    groups.set(key, { destination, amountCents: (existing?.amountCents ?? 0) + part.amountCents });
  }
  const values = [...groups.values()];
  return values.length === 1
    ? values[0]!.destination
    : {
        kind: 'split',
        splits: values.map((entry) => reviewPart(entry.destination, entry.amountCents)),
      };
}
