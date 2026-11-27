import { transactionAllocations } from './transaction-allocations';
import { COLOR_NAMES } from '../../../lib/palette';
import type { CategoryDraft, FinanceSnapshot } from './types';

export const UNCATEGORIZED_ID = 'uncategorized';
export const CATEGORY_COLORS = COLOR_NAMES;
const normalizedName = (name: string) => name.trim().normalize('NFKC').toLocaleLowerCase('en-US');
export const rootCategories = (data: FinanceSnapshot) =>
  data.categories.filter((category) => !category.parentId);
export const childCategories = (data: FinanceSnapshot, id: string) =>
  data.categories.filter((category) => category.parentId === id);
export function categoryInfo(data: FinanceSnapshot, id: string) {
  const category = data.categories.find((item) => item.id === id);
  if (!category) return null;
  const parent = data.categories.find((item) => item.id === category.parentId);
  return { ...category, color: parent?.color ?? category.color };
}
export function categoryLabel(data: FinanceSnapshot, id: string) {
  const category = data.categories.find((item) => item.id === id);
  const parent = data.categories.find((item) => item.id === category?.parentId);
  return category ? `${parent ? `${parent.name} / ` : ''}${category.name}` : 'Uncategorized';
}
export function categoryMembers(data: FinanceSnapshot, id: string) {
  return data.categories.filter((item) => item.id === id || item.parentId === id);
}
export function validateCategorySave(
  data: FinanceSnapshot,
  id: string,
  draft: CategoryDraft,
): string | null {
  if (!id || id === UNCATEGORIZED_ID)
    return 'Uncategorized is kept as the fallback category and cannot be edited.';
  const name = draft.name.trim();
  if (!name || name.length > 60) return 'Enter a category name between 1 and 60 characters.';
  if (!CATEGORY_COLORS.includes(draft.color)) return 'Choose a category color.';
  if (
    data.categories.some(
      (item) =>
        item.id !== id &&
        item.parentId === draft.parentId &&
        normalizedName(item.name) === normalizedName(name),
    )
  )
    return 'A category with this name already exists in this group.';
  if (draft.parentId) {
    if (draft.parentId === id) return 'A category cannot be its own parent.';
    const parent = data.categories.find((item) => item.id === draft.parentId);
    if (!parent) return 'Choose an existing parent category.';
    if (parent.parentId) return 'Only one level of subcategory is supported.';
    if (childCategories(data, id).length)
      return 'Move this category’s subcategories first. Only one level is supported.';
  }
  return null;
}
export function categoryDeletionImpact(data: FinanceSnapshot, id: string) {
  const category = data.categories.find((item) => item.id === id);
  const transactionCount = data.transactions.filter((item) =>
    transactionAllocations(item).some((split) => split.categoryId === id),
  ).length;
  const billCount = data.bills?.filter((item) => item.categoryId === id).length ?? 0;
  const eventCount = data.events.filter((item) => item.categoryId === id).length;
  const children = childCategories(data, id);
  const budgetCents = category?.budgetCents ?? 0;
  const historicalMonthCount =
    data.spendingHistory?.filter((item) => item.categoryId === id).length ?? 0;
  const historicalTransactionCount =
    data.transactionHistory?.filter((item) =>
      transactionAllocations(item).some((split) => split.categoryId === id),
    ).length ?? 0;
  return {
    transactionCount,
    historicalMonthCount,
    historicalTransactionCount,
    eventCount,
    billCount,
    children,
    budgetCents,
    requiresDestination: !!(
      transactionCount ||
      eventCount ||
      billCount ||
      children.length ||
      budgetCents ||
      historicalMonthCount ||
      historicalTransactionCount
    ),
  };
}
export function validateCategoryDelete(
  data: FinanceSnapshot,
  id: string,
  reassignToId?: string,
): string | null {
  const category = data.categories.find((item) => item.id === id);
  if (!category) return 'This category no longer exists.';
  if (id === UNCATEGORIZED_ID)
    return 'Uncategorized is kept as the fallback category and cannot be deleted.';
  const impact = categoryDeletionImpact(data, id);
  if (impact.requiresDestination && !reassignToId)
    return 'Choose where to move this category’s activity, budget, and subcategories.';
  if (!reassignToId) return null;
  const destination = data.categories.find((item) => item.id === reassignToId);
  if (!destination || destination.id === id) return 'Choose another existing category.';
  if (impact.children.length) {
    if (destination.parentId)
      return 'Choose a top-level category so its new subcategories stay one level deep.';
    const destinationChildren = childCategories(data, destination.id);
    if (
      impact.children.some((child) =>
        destinationChildren.some(
          (other) => normalizedName(child.name) === normalizedName(other.name),
        ),
      )
    )
      return 'The destination already has a subcategory with the same name. Rename one before moving it.';
  }
  return null;
}
