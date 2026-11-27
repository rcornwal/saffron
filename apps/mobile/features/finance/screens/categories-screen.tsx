import { View } from 'react-native';
import { Screen } from '@/components/layout/screen';
import { Card } from '@/components/ui/card';
import { routes } from '@/lib/navigation/routes';
import { useFinance } from '../finance-provider';
import { rootCategories, childCategories } from '../domain/categories';
import { Divider, TextLink } from '../components/finance-ui';
import { CategoryListRow } from '../components/category-list-row';

export default function CategoriesScreen() {
  const { data } = useFinance();
  return (
    <Screen
      title="Spending categories"
      action={<TextLink href={routes.newCategory()}>New category</TextLink>}
    >
      <Card>
        {rootCategories(data).map((category, index) => (
          <View key={category.id}>
            {index > 0 && <Divider />}
            <CategoryListRow id={category.id} />
            {childCategories(data, category.id).map((child) => (
              <View key={child.id}>
                <Divider />
                <CategoryListRow id={child.id} nested />
              </View>
            ))}
          </View>
        ))}
      </Card>
    </Screen>
  );
}
