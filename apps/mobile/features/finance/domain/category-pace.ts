import type { FinanceSnapshot, Tone } from './types';
import { categorySummary } from './category-metrics';
import { monthProgress } from './monthly';
export type CategoryPaceLabel =
  'On Track' | 'Slow Down' | 'Over Budget' | 'Underspending' | 'No Budget';
export function categoryPace(
  data: FinanceSnapshot,
  id: string,
  includeChildren = true,
): { label: CategoryPaceLabel; tone: Tone; description: string } | null {
  const category = categorySummary(data, id, includeChildren);
  if (!category) return null;
  if (category.budgetCents <= 0)
    return {
      label: 'No Budget',
      tone: 'gray',
      description: 'This category has no monthly budget.',
    };
  if (category.spentCents > category.budgetCents)
    return {
      label: 'Over Budget',
      tone: 'red',
      description: 'Spending has passed the monthly plan.',
    };
  if (!category.isFlexible) {
    return category.spentCents + category.committedCents > category.budgetCents
      ? {
          label: 'Slow Down',
          tone: 'rose',
          description: 'Spending and known commitments exceed the monthly plan.',
        }
      : {
          label: 'On Track',
          tone: 'green',
          description: 'The monthly plan covers spending and known commitments.',
        };
  }
  const delta = category.spentCents / category.budgetCents - monthProgress(data);
  if (delta > 0.05)
    return {
      label: 'Slow Down',
      tone: 'rose',
      description: 'Spending is ahead of this month’s pace.',
    };
  if (delta < -0.05)
    return {
      label: 'Underspending',
      tone: 'blue',
      description: 'Spending is below this month’s pace.',
    };
  return {
    label: 'On Track',
    tone: 'green',
    description: 'Spending is close to this month’s pace.',
  };
}
