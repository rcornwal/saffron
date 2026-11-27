import { MotionView } from '@/components/ui/motion-view';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Screen } from '@/components/layout/screen';
import { SegmentedControl } from '../components/finance-ui';
import { DebtContent } from './debt-screen';
import { SubscriptionsContent } from './subscriptions-screen';
export default function BillsScreen({
  initialView = 'debt',
}: {
  initialView?: 'debt' | 'subscriptions';
}) {
  const { view } = useLocalSearchParams<{ view?: string }>();
  const router = useRouter();
  const selected =
    view === 'subscriptions' || (!view && initialView === 'subscriptions')
      ? 'subscriptions'
      : 'debt';
  return (
    <Screen title="Bills">
      <SegmentedControl
        value={selected}
        onChange={(value) => router.setParams({ view: value })}
        options={[
          { value: 'debt', label: 'Debt' },
          { value: 'subscriptions', label: 'Subscriptions' },
        ]}
      />
      <MotionView key={selected} subtle className="gap-6">
        {selected === 'debt' ? <DebtContent /> : <SubscriptionsContent />}
      </MotionView>
    </Screen>
  );
}
