import type { Transaction } from './types';
export const transactionAllocations = (transaction: Transaction) =>
  transaction.splits ?? [
    { categoryId: transaction.categoryId, amountCents: transaction.amountCents },
  ];
export const transactionCategoryAmount = (transaction: Transaction, ids: Set<string>) =>
  transactionAllocations(transaction).reduce(
    (total, split) => total + (ids.has(split.categoryId) ? split.amountCents : 0),
    0,
  );
export function reassignTransactionCategory(
  transaction: Transaction,
  from: string,
  to: string,
): Transaction {
  if (!transaction.splits)
    return transaction.categoryId === from ? { ...transaction, categoryId: to } : transaction;
  const amounts = new Map<string, NonNullable<Transaction['splits']>[number]>();
  for (const split of transaction.splits) {
    const categoryId = split.categoryId === from ? to : split.categoryId;
    const key = JSON.stringify([categoryId, split.billId, split.billDueDate]);
    const existing = amounts.get(key);
    amounts.set(key, {
      ...split,
      categoryId,
      amountCents: (existing?.amountCents ?? 0) + split.amountCents,
    });
  }
  const splits = [...amounts.values()];
  return {
    ...transaction,
    categoryId: splits[0]!.categoryId,
    splits: splits.length > 1 || splits[0]!.billId ? splits : undefined,
  };
}
