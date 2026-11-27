import type {
  FinanceSnapshot,
  ReviewTransaction,
  ReviewClassification,
  ReviewDestination,
  Transaction,
  TransactionSplit,
} from './types';
import { parseDateOnly } from '../../../lib/date-only';
import { reduceDebt } from './debts';
import { sourceEvents } from './income';
import { billEvents, refreshBillEvents } from './bills';
import {
  destinationKey,
  mergeReviewParts,
  reviewPart,
  reviewParts,
  splitDestination,
} from './review-parts';
export type ReviewAction =
  | { type: 'accept-review'; id: string; classification: ReviewClassification }
  | { type: 'save-review-draft'; id: string; classification: ReviewClassification };
export const reviewSelection = (item: ReviewTransaction) => item.draft ?? item.suggestion;
// A deposit assigned to Savings adds to funds, as does an outgoing transfer from spending.
// Only money leaving a savings account reduces the existing fund balances.
export const savingsMovement = (item: ReviewTransaction) =>
  item.accountKind === 'savings' && item.direction === 'debit' ? -1 : 1;
export function validateReviewDestination(
  data: FinanceSnapshot,
  item: ReviewTransaction,
  selection: ReviewDestination,
  amountCents: number,
): string | null {
  if (!Number.isSafeInteger(amountCents) || amountCents <= 0)
    return 'Enter an amount greater than $0 for each allocation.';
  if (
    selection.kind !== 'savings' &&
    (item.direction === 'credit') !== (selection.kind === 'income')
  )
    return item.direction === 'credit'
      ? 'Choose an income source or Savings for a deposit.'
      : 'Choose Spending, a debt, a subscription, or Savings.';
  switch (selection.kind) {
    case 'category':
      return data.categories.some(
        (category) =>
          category.id === selection.categoryId &&
          !['debt', 'savings'].includes(category.id) &&
          !['debt', 'savings'].includes(category.parentId ?? ''),
      )
        ? null
        : 'Choose a spending category.';
    case 'debt':
      return data.debts.some((debt) => debt.id === selection.debtId)
        ? null
        : 'Choose an existing debt.';
    case 'subscription':
      return data.bills?.some((bill) => bill.id === selection.billId)
        ? null
        : 'Choose an existing subscription or bill.';
    case 'income':
      return data.incomeSources?.some((source) => source.id === selection.incomeSourceId)
        ? null
        : 'Choose an income source.';
    case 'savings': {
      if (
        data.funds.some(
          (fund) =>
            !Number.isInteger(fund.contributionPercent) ||
            fund.contributionPercent < 0 ||
            fund.contributionPercent > 100,
        ) ||
        data.funds.reduce((total, fund) => total + fund.contributionPercent, 0) > 100
      )
        return 'Adjust your savings distribution before reviewing this transfer.';
      if (savingsMovement(item) > 0)
        return Number.isSafeInteger(
          data.unallocatedSavingsCents +
            amountCents +
            data.funds.reduce((total, fund) => total + fund.balanceCents, 0),
        )
          ? null
          : 'This amount is too large.';
      return contributionSplit(data, amountCents).some(
        (part) =>
          part.amountCents >
          (part.fundId
            ? data.funds.find((fund) => fund.id === part.fundId)!.balanceCents
            : data.unallocatedSavingsCents),
      )
        ? 'Your savings distribution cannot cover this withdrawal. Adjust your funds before reviewing it.'
        : null;
    }
    default:
      return 'Choose where this allocation belongs.';
  }
}
export function validateReview(
  data: FinanceSnapshot,
  id: string,
  selection: ReviewClassification,
): string | null {
  const item = data.pendingReview?.find((item) => item.id === id);
  if (!item) return 'This transaction has already been reviewed.';
  const recorded = [
    ...data.transactions,
    ...(data.transactionHistory ?? []),
    ...data.receivedIncome,
    ...(data.incomeHistory ?? []),
    ...(data.debtPayments ?? []),
    ...(data.reviewedTransactions ?? []),
  ];
  if (recorded.some((entry) => entry.id === id))
    return 'This transaction has already been recorded.';
  if (
    !Number.isSafeInteger(item.amountCents) ||
    item.amountCents <= 0 ||
    !parseDateOnly(item.date) ||
    item.date > data.period.today
  )
    return 'This transaction has invalid details.';
  if (selection.kind === 'split') {
    if (selection.splits.length < 2) return 'Add at least two allocations for a split.';
    if (selection.splits.reduce((total, part) => total + part.amountCents, 0) !== item.amountCents)
      return 'The split amounts must add up to the transaction total.';
    const keys = selection.splits.map((part) => destinationKey(splitDestination(part)));
    if (new Set(keys).size !== keys.length) return 'Use each destination once in the split.';
  }
  const parts = reviewParts(selection, item.amountCents);
  for (const [index, part] of parts.entries()) {
    if (selection.kind === 'split' && recorded.some((entry) => entry.id === `${id}:part:${index}`))
      return 'An allocation from this transaction has already been recorded.';
    const error = validateReviewDestination(data, item, splitDestination(part), part.amountCents);
    if (error) return error;
  }
  return null;
}
// Preserve every cent, including the unassigned share. Uses contribution percentages, not guesses about goals.
export function contributionSplit(
  data: FinanceSnapshot,
  amountCents: number,
): { fundId: string; amountCents: number }[] {
  const shares = data.funds.map((fund) => ({
    fundId: fund.id,
    percent: fund.contributionPercent,
  }));
  shares.push({
    fundId: '',
    percent: Math.max(0, 100 - shares.reduce((sum, share) => sum + share.percent, 0)),
  });
  const parts = shares.map((share) => ({
    fundId: share.fundId,
    amountCents:
      Math.floor(amountCents / 100) * share.percent +
      Math.floor(((amountCents % 100) * share.percent) / 100),
    remainder: ((amountCents % 100) * share.percent) % 100,
  }));
  let remaining = amountCents - parts.reduce((sum, part) => sum + part.amountCents, 0);
  for (const part of [...parts].sort((a, b) => b.remainder - a.remainder)) {
    if (!remaining) break;
    part.amountCents++;
    remaining--;
  }
  return parts.map(({ fundId, amountCents }) => ({ fundId, amountCents }));
}
export function reduceReview(data: FinanceSnapshot, action: ReviewAction): FinanceSnapshot {
  if (validateReview(data, action.id, action.classification)) return data;
  const item = data.pendingReview!.find((item) => item.id === action.id)!;
  const selection = action.classification;
  if (action.type === 'save-review-draft')
    return {
      ...data,
      pendingReview: data.pendingReview!.map((entry) =>
        entry.id === item.id ? { ...entry, draft: selection } : entry,
      ),
    };
  let next = data;
  const purchases: TransactionSplit[] = [];
  for (const [index, part] of reviewParts(selection, item.amountCents).entries()) {
    const destination = splitDestination(part);
    const amountCents = part.amountCents;
    const recordId = selection.kind === 'split' ? `${item.id}:part:${index}` : item.id;
    if (destination.kind === 'category')
      purchases.push({ categoryId: destination.categoryId, amountCents });
    else if (destination.kind === 'subscription') {
      const bill = next.bills!.find((bill) => bill.id === destination.billId)!;
      const due = billEvents(next)
        .filter(
          (event) =>
            event.billId === bill.id &&
            Math.abs(Date.parse(event.date) - Date.parse(item.date)) <= 14 * 86400000,
        )
        .sort(
          (a, b) =>
            Math.abs(Date.parse(a.date) - Date.parse(item.date)) -
            Math.abs(Date.parse(b.date) - Date.parse(item.date)),
        )[0];
      purchases.push({
        categoryId: bill.categoryId,
        amountCents,
        billId: bill.id,
        billDueDate: due?.date,
      });
    } else if (destination.kind === 'debt' && item.bankStatus === 'posted') {
      const updated = reduceDebt(next, {
        type: 'record-debt-payment',
        id: recordId,
        debtId: destination.debtId,
        date: item.date,
        amountCents,
        balanceAfterCents: null,
      });
      if (updated === next) return data;
      next = updated;
    } else if (destination.kind === 'income' && item.bankStatus === 'posted') {
      const source = next.incomeSources!.find(
        (source) => source.id === destination.incomeSourceId,
      )!;
      next = {
        ...next,
        receivedIncome: [
          ...next.receivedIncome,
          {
            id: recordId,
            name: item.name,
            date: item.date,
            amountCents,
            incomeSourceId: source.id,
            kind: 'income',
          },
        ],
      };
      next = {
        ...next,
        events: [
          ...next.events.filter((event) => event.incomeSourceId !== source.id),
          ...sourceEvents(next, source),
        ],
      };
    } else if (destination.kind === 'savings' && item.bankStatus === 'posted') {
      const sign = savingsMovement(item);
      const portions = contributionSplit(next, amountCents);
      next = {
        ...next,
        funds: next.funds.map((fund) => ({
          ...fund,
          balanceCents:
            fund.balanceCents +
            sign * portions.find((portion) => portion.fundId === fund.id)!.amountCents,
        })),
        unallocatedSavingsCents:
          next.unallocatedSavingsCents +
          sign * portions.find((portion) => portion.fundId === '')!.amountCents,
      };
    }
  }
  if (purchases.length) {
    const amountCents = purchases.reduce((total, part) => total + part.amountCents, 0);
    const first = purchases[0]!;
    const transaction: Transaction = {
      id: item.id,
      name: item.name,
      date: item.date,
      amountCents,
      originalAmountCents: amountCents !== item.amountCents ? item.amountCents : undefined,
      categoryId: first.categoryId,
      splits: selection.kind === 'split' ? purchases : undefined,
      billId: selection.kind === 'subscription' ? first.billId : undefined,
      billDueDate: selection.kind === 'subscription' ? first.billDueDate : undefined,
      kind: 'expense',
      status: item.bankStatus,
      member: item.member,
      note: '',
    };
    next = refreshBillEvents({ ...next, transactions: [...next.transactions, transaction] });
  }
  // The bank movement is observed once. The expense ledger contains only its purchase allocations.
  return {
    ...next,
    pendingReview: data.pendingReview!.filter((entry) => entry.id !== item.id),
    reviewedTransactions: [
      ...(data.reviewedTransactions ?? []),
      { ...item, classification: selection },
    ],
  };
}
export function reassignReviewCategory(
  selection: ReviewClassification,
  from: string,
  to: string,
): ReviewClassification {
  if (selection.kind === 'category')
    return selection.categoryId === from ? { kind: 'category', categoryId: to } : selection;
  if (selection.kind !== 'split') return selection;
  return mergeReviewParts(
    selection.splits.map((part) => {
      const destination = splitDestination(part);
      return reviewPart(
        destination.kind === 'category' && destination.categoryId === from
          ? { kind: 'category', categoryId: to }
          : destination,
        part.amountCents,
      );
    }),
  );
}
