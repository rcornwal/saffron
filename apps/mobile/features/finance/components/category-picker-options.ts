import type { Category, FinanceSnapshot } from '../domain/types';
import { categoryInfo, categoryLabel } from '../domain/categories';
import type { CategoryPickerOption } from './category-picker';

// Keep selection IDs and full context, while showing children beneath their parent in menus.
export function categoryPickerOptions(
  data: FinanceSnapshot,
  categories: Category[] = data.categories,
): CategoryPickerOption[] {
  const included = new Set(categories.map((category) => category.id));
  const roots = categories.filter(
    (category) => !category.parentId || !included.has(category.parentId),
  );
  return roots
    .flatMap((root) => [root, ...categories.filter((category) => category.parentId === root.id)])
    .map((category) => {
      const nested = !!category.parentId && included.has(category.parentId);
      const fullLabel = categoryLabel(data, category.id);
      return {
        value: category.id,
        label: nested || !category.parentId ? category.name : fullLabel,
        selectedLabel: fullLabel,
        accessibilityLabel: fullLabel,
        depth: nested ? 1 : 0,
        icon: category.icon,
        tone: categoryInfo(data, category.id)!.color,
      };
    });
}
