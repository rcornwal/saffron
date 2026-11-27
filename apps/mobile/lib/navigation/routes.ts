import type { Href } from 'expo-router';
// Keep route construction at the navigation boundary, out of domain models.
const path = (value: string) => value as Href;
export const routes = {
  review: path('/review'),
  editReview: (id: string) => path(`/review/${encodeURIComponent(id)}/edit`),
  reviewCreate: (href: Href, id: string) =>
    path(
      `${String(href)}${String(href).includes('?') ? '&' : '?'}reviewFor=${encodeURIComponent(id)}`,
    ),
  budget: path('/budget'),
  editBudget: (categoryId?: string) =>
    path(`/budget/plan${categoryId ? `?category=${encodeURIComponent(categoryId)}` : ''}`),
  spending: path('/spending'),
  bills: path('/bills'),
  debt: path('/bills'),
  newBill: path('/bills/new'),
  bill: (id: string) => path(`/bills/${encodeURIComponent(id)}`),
  editBill: (id: string) => path(`/bills/${encodeURIComponent(id)}/edit`),
  reviewBill: (id: string) => path(`/bills/new?detected=${encodeURIComponent(id)}`),
  newDebt: path('/debt/new'),
  editDebt: (id: string) => path(`/debt/${encodeURIComponent(id)}/edit`),
  recordDebtPayment: (id: string) => path(`/debt/${encodeURIComponent(id)}/payment`),
  debtPayments: path('/debt/payments'),
  savings: path('/savings'),
  manageSavings: path('/savings/manage'),
  savingsSplit: path('/savings/split'),
  moveSavings: path('/savings/move'),
  newFund: path('/savings/new'),
  editFund: (id: string) => path(`/savings/${encodeURIComponent(id)}/edit`),
  transactions: path('/transactions'),
  income: path('/income'),
  newIncome: path('/income/new'),
  editIncome: (id: string) => path(`/income/${encodeURIComponent(id)}/edit`),
  categories: path('/categories'),
  settings: path('/settings'),
  profile: path('/profile'),
  accounts: path('/accounts'),
  subscriptions: path('/bills?view=subscriptions'),
  explanation: path('/spendability'),
  spendability: (categoryId?: string) =>
    path(`/spendability${categoryId ? `?category=${encodeURIComponent(categoryId)}` : ''}`),
  newCategory: (parentId?: string) =>
    path(`/categories/new${parentId ? `?parent=${encodeURIComponent(parentId)}` : ''}`),
  editCategory: (id: string) => path(`/categories/${encodeURIComponent(id)}/edit`),
  category: (id: string) => path(`/budget/${encodeURIComponent(id)}`),
  transaction: (id: string) => path(`/transaction/${encodeURIComponent(id)}`),
  debtDetail: (id: string) => path(`/debt/${encodeURIComponent(id)}`),
  fund: (id: string) => path(`/savings/${encodeURIComponent(id)}`),
};
