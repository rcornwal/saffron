import { View } from 'react-native';
import { Button } from './button';
import { Text } from './text';

export function FormActions({
  onCancel,
  onSave,
  saveLabel = 'Save changes',
  disabled = false,
}: {
  onCancel: () => void;
  onSave: () => void;
  saveLabel?: string;
  disabled?: boolean;
}) {
  return (
    <View className="w-full max-w-xl flex-row justify-end gap-3">
      <Button variant="outline" onPress={onCancel}>
        <Text>Cancel</Text>
      </Button>
      <Button onPress={onSave} disabled={disabled}>
        <Text>{saveLabel}</Text>
      </Button>
    </View>
  );
}
