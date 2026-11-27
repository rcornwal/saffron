import { useMemo } from 'react';
import { useFinance } from '../finance-provider';
import { categoryMembers, UNCATEGORIZED_ID } from '../domain/categories';
import { CategoryPicker } from './category-picker';
import { categoryPickerOptions } from './category-picker-options';

export function SpendabilityPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (id: string) => void;
}) {
  const { data } = useFinance();
  const options = useMemo(
    () => [
      {
        value: '',
        label: 'All categories',
        icon: 'users',
        tone: 'purple' as const,
        description: 'Household total',
      },
      ...categoryPickerOptions(
        data,
        data.categories
          .filter((category) => category.id !== UNCATEGORIZED_ID)
          .filter((category) =>
            categoryMembers(data, category.id).some((item) => item.kind === 'flexible'),
          ),
      ),
    ],
    [data],
  );
  return (
    <CategoryPicker
      value={value}
      onChange={onChange}
      options={options}
      label="Spending category"
      triggerLabel="Choose spending category"
    />
  );
}
