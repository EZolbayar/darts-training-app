import { router } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Button, Screen, Text, tap } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/state/auth';

type Mode = 'login' | 'register';

export default function AuthScreen() {
  const { signIn } = useAuth();
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const valid = email.includes('@') && password.length >= (mode === 'register' ? 8 : 1);

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await signIn(mode, email.trim(), password, mode === 'register' ? name.trim() || undefined : undefined);
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Алдаа гарлаа');
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen edges={[]}>
        <View style={styles.segment}>
          {(['login', 'register'] as const).map((m) => (
            <Pressable
              key={m}
              onPress={() => {
                tap();
                setMode(m);
                setError(null);
              }}
              style={[styles.segmentItem, mode === m && styles.segmentActive]}>
              <Text variant="subheading" color={mode === m ? Colors.primaryText : Colors.textMuted}>
                {m === 'login' ? 'Нэвтрэх' : 'Бүртгүүлэх'}
              </Text>
            </Pressable>
          ))}
        </View>

        {mode === 'register' ? (
          <Field label="Нэр" value={name} onChangeText={setName} placeholder="Таны нэр" autoComplete="name" />
        ) : null}
        <Field
          label="Имэйл"
          value={email}
          onChangeText={setEmail}
          placeholder="name@example.com"
          keyboardType="email-address"
          autoComplete="email"
        />
        <Field
          label="Нууц үг"
          value={password}
          onChangeText={setPassword}
          placeholder={mode === 'register' ? 'Хамгийн багадаа 8 тэмдэгт' : ''}
          secureTextEntry
          autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
        />

        {error ? (
          <Text variant="body" color={Colors.miss}>
            {error}
          </Text>
        ) : null}

        <Button
          title={mode === 'login' ? 'Нэвтрэх' : 'Бүртгүүлэх'}
          onPress={() => void submit()}
          disabled={!valid}
          loading={busy}
        />
      </Screen>
    </KeyboardAvoidingView>
  );
}

function Field({
  label,
  ...input
}: { label: string } & ComponentProps<typeof TextInput>) {
  return (
    <View style={styles.field}>
      <Text variant="label">{label}</Text>
      <TextInput
        autoCapitalize="none"
        autoCorrect={false}
        placeholderTextColor={Colors.textFaint}
        style={styles.input}
        {...input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: Colors.background },
  segment: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    padding: 4,
    gap: 4,
  },
  segmentItem: { flex: 1, alignItems: 'center', paddingVertical: Spacing.sm, borderRadius: Radius.sm },
  segmentActive: { backgroundColor: Colors.primary },
  field: { gap: Spacing.xs },
  input: {
    minHeight: 48,
    color: Colors.text,
    fontSize: 16,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
  },
});
