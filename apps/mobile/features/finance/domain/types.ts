import type { ColorName as Tone } from '../../../lib/palette';
export type { ColorName as Tone } from '../../../lib/palette';
export type ActivityKind = 'expense' | 'income' | 'debt-payment' | 'savings-transfer';
export interface ConnectedBank {
  id: string;
  name: string;
}
export interface ConnectedAccount {
  id: string;
  bankId: string;
  name: string;
  type: 'checking' | 'savings';
  ownerName: string;
  balanceCents: number;
}
export type AccountDraft = Omit<ConnectedAccount, 'id'>;
export interface Category {
  id: string;
  name: string;
  color: Tone;
  icon: string;
  budgetCents: number;
  kind: 'flexible' | 'scheduled';
  parentId: string | null;
}
export interface TransactionSplit {
  categoryId: string;
  amountCents: number;
  billId?: string;
  billDueDate?: string;
}
export type ReviewDestination =
  | { kind: 'category'; categoryId: string }
  | { kind: 'debt'; debtId: string }
  | { kind: 'subscription'; billId: string }
  | { kind: 'income'; incomeSourceId: string }
  | { kind: 'savings' };
// Unlabelled category parts retain the original mock format; other parts carry their type.
export type ReviewSplit = { amountCents: number } & (
  ReviewDestination | { kind?: undefined; categoryId: string }
);
export type ReviewClassification = ReviewDestination | { kind: 'split'; splits: ReviewSplit[] };
export interface ReviewTransaction {
  id: string;
  name: string;
  date: string;
  amountCents: number;
  direction: 'debit' | 'credit';
  account: string;
  accountKind: 'spending' | 'savings' | 'credit';
  member: string;
  bankStatus: 'posted' | 'pending';
  suggestion: ReviewClassification;
  draft?: ReviewClassification;
}
export interface ReviewedTransaction extends ReviewTransaction {
  classification: ReviewClassification;
}
export interface Transaction {
  id: string;
  name: string;
  date: string;
  amountCents: number;
  categoryId: string;
  kind: 'expense';
  originalAmountCents?: number;
  splits?: TransactionSplit[];
  billId?: string;
  billDueDate?: string;
  status: 'posted' | 'pending';
  member: string;
  note: string;
}
export interface PlannedEvent {
  id: string;
  name: string;
  date: string;
  amountCents: number;
  categoryId: string | null;
  kind: ActivityKind;
  certainty: 'confirmed' | 'uncertain';
  debtId?: string;
  billId?: string;
  incomeSourceId?: string;
  amountBasis?: 'fixed' | 'historical';
}
export interface Debt {
  id: string;
  name: string;
  startingCents: number;
  balanceCents: number;
  paymentCents: number;
  apr: number;
  priority: number;
  color: Tone;
  term: 'short' | 'long';
  trackedSince: string;
  nextPaymentDate: string | null;
}
export type DebtDraft = Pick<
  Debt,
  | 'name'
  | 'startingCents'
  | 'balanceCents'
  | 'paymentCents'
  | 'apr'
  | 'color'
  | 'term'
  | 'nextPaymentDate'
>;
export interface DebtPayment {
  id: string;
  debtId: string | null;
  debtName: string;
  date: string;
  amountCents: number;
  balanceAfterCents: number | null;
}
export interface SavingsFund {
  id: string;
  name: string;
  balanceCents: number;
  targetCents: number | null;
  color: Tone;
  icon: string;
  contributionPercent: number;
}
export type IncomeFrequency = 'once' | 'weekly' | 'fortnightly' | 'monthly' | 'yearly';
export interface IncomeSource {
  id: string;
  name: string;
  frequency: IncomeFrequency;
  nextDate: string;
  amountCents: number | null;
  matchText: string;
}
export type IncomeSourceDraft = Omit<IncomeSource, 'id'>;
export interface IncomeDeposit {
  id: string;
  name: string;
  date: string;
  amountCents: number;
  incomeSourceId?: string;
  kind?: 'income' | 'transfer' | 'refund';
}
export type BillFrequency = 'once' | 'weekly' | 'fortnightly' | 'monthly' | 'yearly';
export interface Bill {
  id: string;
  name: string;
  color: Tone;
  categoryId: string;
  amountCents: number;
  nextDate: string;
  frequency: BillFrequency;
  kind: 'bill' | 'expense';
  detectedId?: string;
  matchName?: string;
}
export type BillDraft = Omit<Bill, 'id'>;
export interface FinanceSnapshot {
  household: {
    name: string;
    members: string[];
    currency: string;
    locale: string;
    timeZone: string;
  };
  period: { month: string; today: string; label: string };
  cash: { availableCents: number; reserveCents: number };
  banks?: ConnectedBank[];
  accounts?: ConnectedAccount[];
  categories: Category[];
  transactions: Transaction[];
  pendingReview?: ReviewTransaction[];
  reviewedTransactions?: ReviewedTransaction[];
  transactionHistory?: Transaction[];
  events: PlannedEvent[];
  debts: Debt[];
  bills?: Bill[];
  dismissedSubscriptions?: string[];
  debtPayments?: DebtPayment[];
  funds: SavingsFund[];
  unallocatedSavingsCents: number;
  spendingHistory?: { month: string; categoryId: string; spentCents: number }[];
  receivedIncome: IncomeDeposit[];
  incomeHistory?: IncomeDeposit[];
  incomeSources?: IncomeSource[];
}
export interface FinanceRepository {
  readSnapshot(): FinanceSnapshot;
  saveSnapshot(snapshot: FinanceSnapshot): void;
  reset(): FinanceSnapshot;
}
export interface CategoryDraft {
  name: string;
  color: Tone;
  parentId: string | null;
}
export type CategoryMutationResult = { ok: true; id: string } | { ok: false; message: string };
export type FinanceAction =
  | import('./accounts').AccountAction
  | import('./review').ReviewAction
  | import('./bills').BillAction
  | import('./debts').DebtAction
  | import('./income').IncomeAction
  | import('./budgets').BudgetAction
  | import('./savings').SavingsAction
  | { type: 'recategorize'; transactionId: string; categoryId: string }
  | { type: 'reset'; snapshot: FinanceSnapshot }
  | { type: 'save-category'; id: string; draft: CategoryDraft }
  | { type: 'delete-category'; id: string; reassignToId?: string };
