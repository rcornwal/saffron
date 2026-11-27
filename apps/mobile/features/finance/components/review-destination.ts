import type { FinanceSnapshot, ReviewClassification, Tone } from '../domain/types';
import { categoryInfo, categoryLabel } from '../domain/categories';
export function reviewDestination(
  data: FinanceSnapshot,
  selection: ReviewClassification,
): { label: string; type: string; icon: string; tone: Tone } {
  switch (selection.kind) {
    case 'category': {
      const category = categoryInfo(data, selection.categoryId);
      return {
        label: category ? categoryLabel(data, category.id) : 'Choose a category',
        type: 'Spending',
        icon: category?.icon ?? 'categories',
        tone: category?.color ?? 'purple',
      };
    }
    case 'split':
      return {
        label: `${selection.splits.length} allocations`,
        type: 'Split transaction',
        icon: 'split',
        tone: 'purple',
      };
    case 'debt': {
      const debt = data.debts.find((item) => item.id === selection.debtId);
      return {
        label: debt?.name ?? 'Choose a debt',
        type: 'Debt payment',
        icon: 'credit-card',
        tone: debt?.color ?? 'purple',
      };
    }
    case 'subscription': {
      const bill = data.bills?.find((item) => item.id === selection.billId);
      return {
        label: bill?.name ?? 'Choose a bill',
        type: 'Subscription or bill',
        icon: 'repeat',
        tone: bill?.color ?? 'purple',
      };
    }
    case 'income':
      return {
        label:
          data.incomeSources?.find((item) => item.id === selection.incomeSourceId)?.name ??
          'Choose a source',
        type: 'Income source',
        icon: 'income',
        tone: 'green',
      };
    case 'savings':
      return { label: 'Savings', type: 'Savings transfer', icon: 'sprout', tone: 'purple' };
  }
}
