import { Screen } from '@/components/layout/screen';
import { useFinance } from '../finance-provider';
import { DebtPaymentList } from '../components/debt-ui';
export default function DebtPaymentsScreen() {
  const { data } = useFinance();
  return (
    <Screen title="Debt payments">
      <DebtPaymentList payments={data.debtPayments ?? []} showNames />
    </Screen>
  );
}
