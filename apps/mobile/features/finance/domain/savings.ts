import type { FinanceSnapshot, SavingsFund, Tone } from './types';
import { COLOR_NAMES } from '../../../lib/palette';

export type FundDraft = { name: string; color: Tone; targetCents: number | null };
export type SavingsAction =
  | { type: 'save-fund'; id: string; draft: FundDraft }
  | { type: 'delete-fund'; id: string }
  | { type: 'split-savings'; percentages: Record<string, number> }
  | { type: 'move-savings'; from: string; to: string; amountCents: number };

export function savingsBalance(data: FinanceSnapshot, id: string) {
  return id === ''
    ? data.unallocatedSavingsCents
    : data.funds.find((f) => f.id === id)?.balanceCents;
}
export function validateSavingsAction(data: FinanceSnapshot, action: SavingsAction): string | null {
  switch (action.type) {
    case 'save-fund': {
      const name = action.draft.name.trim();
      if (!name || name.length > 60) return 'Enter a fund name of up to 60 characters.';
      if (data.funds.some((f) => f.id !== action.id && f.name.toLowerCase() === name.toLowerCase()))
        return 'A fund with this name already exists.';
      if (!COLOR_NAMES.includes(action.draft.color)) return 'Choose a color.';
      const target = action.draft.targetCents;
      if (target !== null && (!Number.isSafeInteger(target) || target <= 0))
        return 'Enter a goal greater than $0, or leave it blank.';
      return null;
    }
    case 'delete-fund':
      return data.funds.some((f) => f.id === action.id) ? null : 'This fund no longer exists.';
    case 'split-savings': {
      const values = data.funds.map((f) => action.percentages[f.id] ?? NaN);
      if (
        Object.keys(action.percentages).length !== data.funds.length ||
        values.some((v) => !Number.isInteger(v) || v < 0 || v > 100)
      )
        return 'Enter a whole percentage from 0 to 100 for each fund.';
      return values.reduce((sum, value) => sum + value, 0) <= 100
        ? null
        : 'Your percentages add up to more than 100%.';
    }
    case 'move-savings': {
      const source = savingsBalance(data, action.from);
      if (source === undefined || savingsBalance(data, action.to) === undefined)
        return 'Choose where to move the money from and to.';
      if (action.from === action.to) return 'Choose two different places.';
      if (!Number.isSafeInteger(action.amountCents) || action.amountCents <= 0)
        return 'Enter an amount greater than $0.';
      return action.amountCents <= source ? null : 'This is more than the amount available.';
    }
  }
}
export function reduceSavings(data: FinanceSnapshot, action: SavingsAction): FinanceSnapshot {
  if (validateSavingsAction(data, action)) return data;
  switch (action.type) {
    case 'save-fund': {
      const existing = data.funds.find((f) => f.id === action.id);
      const fund: SavingsFund = {
        ...(existing ?? { id: action.id, balanceCents: 0, contributionPercent: 0, icon: 'sprout' }),
        ...action.draft,
        name: action.draft.name.trim(),
      };
      return {
        ...data,
        funds: existing
          ? data.funds.map((f) => (f.id === action.id ? fund : f))
          : [...data.funds, fund],
      };
    }
    case 'delete-fund':
      return {
        ...data,
        unallocatedSavingsCents: data.unallocatedSavingsCents + savingsBalance(data, action.id)!,
        funds: data.funds.filter((f) => f.id !== action.id),
      };
    case 'split-savings':
      return {
        ...data,
        funds: data.funds.map((f) => ({ ...f, contributionPercent: action.percentages[f.id]! })),
      };
    case 'move-savings': {
      const delta = (id: string) =>
        (id === action.to ? action.amountCents : 0) - (id === action.from ? action.amountCents : 0);
      return {
        ...data,
        unallocatedSavingsCents: data.unallocatedSavingsCents + delta(''),
        funds: data.funds.map((f) => ({ ...f, balanceCents: f.balanceCents + delta(f.id) })),
      };
    }
  }
}
export { parseMoney } from '../../../lib/money-input';
