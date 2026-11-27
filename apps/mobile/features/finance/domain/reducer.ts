import { reduceReview, reassignReviewCategory } from './review';
import { reduceAccounts } from './accounts';
import { reassignTransactionCategory } from './transaction-allocations';
import { reduceBills } from './bills';
import { reduceDebt } from './debts';
import { reduceIncome } from './income';
import { reassignSpendingHistory, validateBudgetUpdate } from './budgets';
import { reduceSavings } from './savings';
import type { FinanceAction, FinanceSnapshot } from './types';
import { validateCategorySave, validateCategoryDelete } from './categories';

export function financeReducer(state: FinanceSnapshot, action: FinanceAction): FinanceSnapshot {
  switch (action.type) {
    case 'add-account':
    case 'remove-account':
      return reduceAccounts(state, action);
    case 'accept-review':
    case 'save-review-draft':
      return reduceReview(state, action);
    case 'save-bill':
    case 'delete-bill':
    case 'dismiss-subscription':
    case 'restore-subscriptions':
    case 'pay-bill':
      return reduceBills(state, action);
    case 'save-debt':
    case 'delete-debt':
    case 'pay-off-debt':
    case 'record-debt-payment':
      return reduceDebt(state, action);
    case 'save-income-source':
    case 'delete-income-source':
      return reduceIncome(state, action);
    case 'save-fund':
    case 'delete-fund':
    case 'split-savings':
    case 'move-savings':
      return reduceSavings(state, action);
    case 'set-budgets': {
      if (validateBudgetUpdate(state, action)) return state;
      return {
        ...state,
        cash:
          action.minimumCashCents === undefined
            ? state.cash
            : { ...state.cash, reserveCents: action.minimumCashCents },
        categories: state.categories.map((category) => ({
          ...category,
          budgetCents: action.amounts[category.id] ?? category.budgetCents,
        })),
      };
    }
    case 'reset':
      return action.snapshot;
    case 'recategorize': {
      const category = state.categories.find((item) => item.id === action.categoryId);
      if (!category) return state;
      return {
        ...state,
        transactions: state.transactions.map((item) =>
          item.id === action.transactionId
            ? {
                ...item,
                categoryId: category.id,
                splits: item.splits?.some((part) => part.billId)
                  ? item.splits.map((part) => ({ ...part, categoryId: category.id }))
                  : undefined,
              }
            : item,
        ),
      };
    }
    case 'save-category': {
      if (validateCategorySave(state, action.id, action.draft)) return state;
      const existing = state.categories.find((item) => item.id === action.id);
      const parent = state.categories.find((item) => item.id === action.draft.parentId);
      const category = {
        ...(existing ?? {
          id: action.id,
          icon: 'categories',
          budgetCents: 0,
          kind: parent?.kind ?? ('flexible' as const),
        }),
        ...action.draft,
        name: action.draft.name.trim(),
      };
      return {
        ...state,
        categories: existing
          ? state.categories.map((item) => (item.id === action.id ? category : item))
          : [...state.categories, category],
      };
    }
    case 'delete-category': {
      if (validateCategoryDelete(state, action.id, action.reassignToId)) return state;
      const deleted = state.categories.find((item) => item.id === action.id)!;
      return {
        ...state,
        pendingReview: state.pendingReview?.map((item) => ({
          ...item,
          suggestion: reassignReviewCategory(
            item.suggestion,
            action.id,
            action.reassignToId ?? 'uncategorized',
          ),
          draft: item.draft
            ? reassignReviewCategory(item.draft, action.id, action.reassignToId ?? 'uncategorized')
            : undefined,
        })),
        bills: state.bills?.map((bill) =>
          bill.categoryId === action.id ? { ...bill, categoryId: action.reassignToId! } : bill,
        ),
        spendingHistory: reassignSpendingHistory(state, action.id, action.reassignToId),
        transactionHistory: state.transactionHistory?.map((item) =>
          reassignTransactionCategory(item, action.id, action.reassignToId!),
        ),
        categories: state.categories
          .filter((item) => item.id !== action.id)
          .map((item) => ({
            ...item,
            parentId: item.parentId === action.id ? action.reassignToId! : item.parentId,
            budgetCents:
              item.id === action.reassignToId
                ? item.budgetCents + deleted.budgetCents
                : item.budgetCents,
          })),
        transactions: state.transactions.map((item) =>
          reassignTransactionCategory(item, action.id, action.reassignToId!),
        ),
        events: state.events.map((item) =>
          item.categoryId === action.id ? { ...item, categoryId: action.reassignToId! } : item,
        ),
      };
    }
  }
}
