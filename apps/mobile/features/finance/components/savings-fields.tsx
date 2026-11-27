import { Text } from '@/components/ui/text';
export { FormField as SavingsField } from '@/components/ui/form-field';
export function SavingsError({ message }: { message: string | null }) {
  return message ? (
    <Text role="alert" className="text-sm leading-6 text-destructive">
      {message}
    </Text>
  ) : null;
}
