import type { AccountDraft, ConnectedAccount, ConnectedBank, FinanceSnapshot } from './types';

export type AccountAction =
  | { type: 'add-account'; id: string; draft: AccountDraft; bank?: ConnectedBank }
  | { type: 'remove-account'; id: string };

const normalizedName = (name: string) => name.trim().normalize('NFKC').toLocaleLowerCase('en-US');

export function validateAccountAction(data: FinanceSnapshot, action: AccountAction): string | null {
  const existing = data.accounts?.find((account) => account.id === action.id);
  if (action.type === 'remove-account')
    return existing ? null : 'This account has already been removed.';
  if (!action.id || existing) return 'This account has already been added.';
  const { draft, bank } = action;
  if (!draft.name.trim() || draft.name.trim().length > 60)
    return 'Enter an account name between 1 and 60 characters.';
  if (!data.banks?.some((item) => item.id === draft.bankId)) {
    if (!bank || !bank.id || bank.id !== draft.bankId) return 'Choose a bank.';
    if (!bank.name.trim() || bank.name.trim().length > 60)
      return 'Enter a bank name between 1 and 60 characters.';
  }
  if (!['checking', 'savings'].includes(draft.type)) return 'Choose Checking or Savings.';
  if (!data.household.members.includes(draft.ownerName.trim())) return 'Choose an account owner.';
  if (
    !Number.isSafeInteger(draft.balanceCents) ||
    !Number.isSafeInteger(accountsSummary(data).totalCents + draft.balanceCents)
  )
    return 'Enter a valid balance.';
  return null;
}

export function reduceAccounts(data: FinanceSnapshot, action: AccountAction): FinanceSnapshot {
  if (validateAccountAction(data, action)) return data;
  if (action.type === 'remove-account')
    return {
      ...data,
      accounts: data.accounts!.filter((account) => account.id !== action.id),
    };
  const banks = data.banks ?? [];
  const bank = banks.find((item) => item.id === action.draft.bankId) ??
    banks.find((item) => normalizedName(item.name) === normalizedName(action.bank!.name)) ?? {
      ...action.bank!,
      name: action.bank!.name.trim(),
    };
  return {
    ...data,
    banks: banks.some((item) => item.id === bank.id) ? banks : [...banks, bank],
    accounts: [
      ...(data.accounts ?? []),
      {
        ...action.draft,
        id: action.id,
        bankId: bank.id,
        name: action.draft.name.trim(),
        ownerName: action.draft.ownerName.trim(),
      },
    ],
  };
}

export function accountsSummary(data: FinanceSnapshot) {
  const groups = new Map<string, { bank: ConnectedBank; accounts: ConnectedAccount[] }>();
  let totalCents = 0;
  for (const account of data.accounts ?? []) {
    let group = groups.get(account.bankId);
    if (!group) {
      group = {
        bank: data.banks?.find((bank) => bank.id === account.bankId) ?? {
          id: account.bankId,
          name: 'Bank unavailable',
        },
        accounts: [],
      };
      groups.set(account.bankId, group);
    }
    group.accounts.push(account);
    totalCents += account.balanceCents;
  }
  return { groups: [...groups.values()], totalCents };
}
