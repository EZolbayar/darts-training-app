import type { ComponentProps, ReactNode, Ref } from 'react';
import { StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';

import { Text } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';

/** A labelled text input with an optional hint, trailing control and error line. */
export function Field({
  label,
  hint,
  error,
  trailing,
  ref,
  ...input
}: {
  label: string;
  hint?: string;
  error?: string;
  trailing?: ReactNode;
  ref?: Ref<TextInputInstance>;
} & ComponentProps<typeof TextInput>) {
  return (
    <View style={styles.field}>
      <View style={styles.labelRow}>
        <Text variant="label">{label}</Text>
        {hint ? <Text variant="caption">{hint}</Text> : null}
      </View>
      <View style={[styles.inputBox, error ? styles.inputBoxError : null]}>
        <TextInput
          ref={ref}
          autoCapitalize="none"
          autoCorrect={false}
          placeholderTextColor={Colors.textFaint}
          style={styles.input}
          aria-invalid={!!error}
          {...input}
        />
        {trailing}
      </View>
      {error ? (
        <Text variant="caption" color={Colors.miss}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: Spacing.xs },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  inputBoxError: { borderColor: Colors.miss },
  input: { flex: 1, alignSelf: 'stretch', color: Colors.text, fontSize: 16, paddingHorizontal: Spacing.md },
});
