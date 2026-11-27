import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { routes } from '@/lib/navigation/routes';
import { money } from '@/lib/format';
import { useFinance } from '../finance-provider';
import { categorySummary } from '../domain/selectors';
import { categoryInfo, childCategories } from '../domain/categories';
import { RowLink, ToneIcon, Chevron } from './finance-ui';

export function CategoryListRow({
  id,
  nested = false,
  showSpent = false,
}: {
  id: string;
  nested?: boolean;
  showSpent?: boolean;
}) {
  const { data } = useFinance();
  const category = categoryInfo(data, id)!;
  const children = childCategories(data, id);
  return (
    <RowLink href={routes.category(id)} className={nested ? 'pl-10' : undefined}>
      <ToneIcon icon={category.icon} tone={category.color} />
      <View className="min-w-0 flex-1 gap-1">
        <Text className="text-sm font-medium">{category.name}</Text>
        <Text className="text-xs text-muted-foreground">
          {category.parentId
            ? 'Subcategory'
            : children.length
              ? `${children.length} ${children.length === 1 ? 'subcategory' : 'subcategories'} · totals included`
              : category.kind === 'flexible'
                ? 'Flexible spending'
                : 'Scheduled commitment'}
        </Text>
      </View>
      {showSpent && (
        <Text className="text-sm font-medium tabular-nums">
          {money(categorySummary(data, id)!.spentCents, true)}
        </Text>
      )}
      <Chevron />
    </RowLink>
  );
}
