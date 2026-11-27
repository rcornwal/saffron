import { validateReview, type ReviewAction } from './domain/review';
import { validateAccountAction, type AccountAction } from './domain/accounts';
import { validateBillAction, type BillAction } from './domain/bills';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type PropsWithChildren,
} from 'react';
import { createLocalFinanceRepository } from './data/local-finance-repository';
import { financeReducer } from './domain/reducer';
import { validateCategorySave, validateCategoryDelete } from './domain/categories';
import type {
  CategoryDraft,
  CategoryMutationResult,
  FinanceRepository,
  FinanceSnapshot,
} from './domain/types';

import { validateSavingsAction, type SavingsAction } from './domain/savings';

import { validateBudgetUpdate } from './domain/budgets';

import { validateIncomeAction, type IncomeAction } from './domain/income';

import { validateDebtAction, type DebtAction } from './domain/debts';

const FinanceContext = createContext<{
  data: FinanceSnapshot;
  updateAccount: (action: AccountAction) => string | null;
  updateReview: (action: ReviewAction) => string | null;
  updateBill: (action: BillAction) => string | null;
  updateDebt: (action: DebtAction) => string | null;
  updateIncome: (action: IncomeAction) => string | null;
  setBudgets: (
    amounts: Record<string, number>,
    month: string,
    minimumCashCents?: number,
  ) => string | null;
  updateSavings: (action: SavingsAction) => string | null;
  recategorize: (transactionId: string, categoryId: string) => void;
  reset: () => void;
  saveCategory: (id: string, draft: CategoryDraft) => CategoryMutationResult;
  deleteCategory: (id: string, reassignToId?: string) => CategoryMutationResult;
} | null>(null);

export function FinanceProvider({
  children,
  repository,
}: PropsWithChildren<{ repository?: FinanceRepository }>) {
  const source = useMemo(() => repository ?? createLocalFinanceRepository(), [repository]);
  const [data, dispatch] = useReducer(financeReducer, source, (source) => source.readSnapshot());
  useEffect(() => {
    source.saveSnapshot(data);
  }, [data, source]);
  return (
    <FinanceContext.Provider
      value={{
        data,
        updateAccount: (action) => {
          const error = validateAccountAction(data, action);
          if (!error) dispatch(action);
          return error;
        },
        updateReview: (action) => {
          const error = validateReview(data, action.id, action.classification);
          if (!error) dispatch(action);
          return error;
        },
        updateBill: (action) => {
          const error = validateBillAction(data, action);
          if (!error) dispatch(action);
          return error;
        },
        updateDebt: (action) => {
          const error = validateDebtAction(data, action);
          if (!error) dispatch(action);
          return error;
        },
        updateIncome: (action) => {
          const error = validateIncomeAction(data, action);
          if (!error) dispatch(action);
          return error;
        },
        setBudgets: (amounts, month, minimumCashCents) => {
          const action = { type: 'set-budgets' as const, amounts, month, minimumCashCents };
          const error = validateBudgetUpdate(data, action);
          if (!error) dispatch(action);
          return error;
        },
        updateSavings: (action) => {
          const error = validateSavingsAction(data, action);
          if (!error) dispatch(action);
          return error;
        },
        recategorize: (transactionId, categoryId) =>
          dispatch({ type: 'recategorize', transactionId, categoryId }),
        reset: () => dispatch({ type: 'reset', snapshot: source.reset() }),
        saveCategory: (id, draft) => {
          const message = validateCategorySave(data, id, draft);
          if (message) return { ok: false, message };
          dispatch({ type: 'save-category', id, draft });
          return { ok: true, id };
        },
        deleteCategory: (id, reassignToId) => {
          const message = validateCategoryDelete(data, id, reassignToId);
          if (message) return { ok: false, message };
          dispatch({ type: 'delete-category', id, reassignToId });
          return { ok: true, id };
        },
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
}
export function useFinance() {
  const value = useContext(FinanceContext);
  if (!value) throw new Error('useFinance requires FinanceProvider');
  return value;
}
