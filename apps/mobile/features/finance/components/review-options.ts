import type { FinanceSnapshot, ReviewDestination } from '../domain/types';
import type { CategoryPickerOption } from './category-picker';
import { categoryPickerOptions } from './category-picker-options';
import { routes } from '@/lib/navigation/routes';
export const destinationLabels = {
  category: 'Spending',
  debt: 'Debt source',
  subscription: 'Subscription or bill',
  income: 'Income source',
  savings: 'Savings',
};
export const createLabels = {
  category: 'Create category',
  debt: 'Create debt',
  subscription: 'Create bill',
  income: 'Create income source',
  savings: '',
};
export function reviewTypeOptions(direction: 'debit' | 'credit'): CategoryPickerOption[] {
  return direction === 'credit'
    ? [
        { value: 'income', label: 'Income', icon: 'income', tone: 'green' },
        { value: 'savings', label: 'Savings', icon: 'sprout', tone: 'purple' },
      ]
    : [
        { value: 'category', label: 'Spending', icon: 'categories', tone: 'purple' },
        { value: 'debt', label: 'Debt payment', icon: 'credit-card', tone: 'purple' },
        { value: 'subscription', label: 'Subscription or bill', icon: 'repeat', tone: 'purple' },
        { value: 'savings', label: 'Savings', icon: 'sprout', tone: 'purple' },
      ];
}
export function reviewDestinationOptions(
  data: FinanceSnapshot,
  kind: ReviewDestination['kind'],
): CategoryPickerOption[] {
  switch (kind) {
    case 'category':
      return categoryPickerOptions(
        data,
        data.categories.filter(
          (category) =>
            !['debt', 'savings'].includes(category.id) &&
            !['debt', 'savings'].includes(category.parentId ?? ''),
        ),
      );
    case 'debt':
      return data.debts.map((debt) => ({
        value: debt.id,
        label: debt.name,
        icon: 'credit-card',
        tone: debt.color,
      }));
    case 'subscription':
      return (data.bills ?? []).map((bill) => ({
        value: bill.id,
        label: bill.name,
        icon: 'repeat',
        tone: bill.color,
      }));
    case 'income':
      return (data.incomeSources ?? []).map((source) => ({
        value: source.id,
        label: source.name,
        icon: 'income',
        tone: 'green',
      }));
    case 'savings':
      return [];
  }
}
export const createDestinationRoute = (kind: ReviewDestination['kind']) =>
  kind === 'category'
    ? routes.newCategory()
    : kind === 'debt'
      ? routes.newDebt
      : kind === 'subscription'
        ? routes.newBill
        : routes.newIncome;
export const editDestinationRoute = (kind: ReviewDestination['kind'], id: string) =>
  kind === 'category'
    ? routes.editCategory(id)
    : kind === 'debt'
      ? routes.editDebt(id)
      : kind === 'subscription'
        ? routes.editBill(id)
        : routes.editIncome(id);
