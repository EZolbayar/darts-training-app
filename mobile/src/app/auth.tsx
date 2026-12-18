import { router } from 'expo-router';
import { useRef, useState, type ComponentProps, type ReactNode, type Ref } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type TextInputInstance,
} from 'react-native';

import { Icon } from '@/components/icon';
import { Button, Screen, Text, tap } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/state/auth';

type Mode = 'login' | 'register';
type FieldName = 'email' | 'password' | 'confirm';

/** Same length rule as the server's sign-up. */
const MIN_PASSWORD = 8;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(mode: Mode, email: string, password: string, confirm: string): Partial<Record<FieldName, string>> {
  const errors: Partial<Record<FieldName, string>> = {};
  if (!EMAIL.test(email.trim())) errors.email = email.trim() ? 'Имэйл хаяг буруу байна' : 'Имэйлээ оруулна уу';
  if (!password) errors.password = 'Нууц үгээ оруулна уу';
  else if (mode === 'register' && password.length < MIN_PASSWORD)
    errors.password = `Нууц үг хамгийн багадаа ${MIN_PASSWORD} тэмдэгт байна`;
  if (mode === 'register' && confirm !== password) errors.confirm = confirm ? 'Нууц үг таарахгүй байна' : 'Нууц үгээ давтана уу';
  return errors;
}

export default function AuthScreen() {
  const { signIn, notice } = useAuth();
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  // A field's error shows once it has been left, or after a submit attempt.
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const confirmRef = useRef<TextInputInstance>(null);

  const register = mode === 'register';
  const errors = validate(mode, email, password, confirm);
  const shown = (field: FieldName) => (submitted || touched[field] ? errors[field] : undefined);
  const touch = (field: FieldName) => () => setTouched((t) => ({ ...t, [field]: true }));

  function switchMode(next: Mode) {
    if (next === mode) return;
    tap();
    setMode(next);
    setConfirm('');
    setTouched({});
    setSubmitted(false);
    setError(null);
  }

  async function submit() {
    setSubmitted(true);
    if (busy || Object.keys(errors).length) return;
    setBusy(true);
    setError(null);
    try {
      await signIn(mode, email.trim(), password, register ? name.trim() || undefined : undefined);
      if (router.canGoBack()) router.back();
      else router.replace('/');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Алдаа гарлаа');
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen edges={[]}>
        <View style={styles.segment} accessibilityRole="tablist">
          {(['login', 'register'] as const).map((m) => (
            <Pressable
              key={m}
              accessibilityRole="tab"
              accessibilityState={{ selected: mode === m }}
              onPress={() => switchMode(m)}
              style={[styles.segmentItem, mode === m && styles.segmentActive]}>
              <Text variant="subheading" color={mode === m ? Colors.primaryText : Colors.textMuted}>
                {m === 'login' ? 'Нэвтрэх' : 'Бүртгүүлэх'}
              </Text>
            </Pressable>
          ))}
        </View>

        {notice ? (
          <View style={[styles.banner, styles.noticeBanner]}>
            <Text variant="body" color={Colors.primary}>
              {notice}
            </Text>
          </View>
        ) : null}

        {register ? (
          <Field
            label="Нэр"
            hint="Заавал биш"
            value={name}
            onChangeText={setName}
            placeholder="Таны нэр"
            autoComplete="name"
            textContentType="name"
            autoCapitalize="words"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => emailRef.current?.focus()}
          />
        ) : null}
        <Field
          ref={emailRef}
          label="Имэйл"
          value={email}
          onChangeText={setEmail}
          onBlur={touch('email')}
          error={shown('email')}
          placeholder="name@example.com"
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordRef.current?.focus()}
        />
        <Field
          ref={passwordRef}
          label="Нууц үг"
          value={password}
          onChangeText={setPassword}
          onBlur={touch('password')}
          error={shown('password')}
          placeholder={register ? `Хамгийн багадаа ${MIN_PASSWORD} тэмдэгт` : ''}
          secureTextEntry={!showPassword}
          autoComplete={register ? 'new-password' : 'current-password'}
          textContentType={register ? 'newPassword' : 'password'}
          returnKeyType={register ? 'next' : 'go'}
          submitBehavior={register ? 'submit' : 'blurAndSubmit'}
          onSubmitEditing={() => (register ? confirmRef.current?.focus() : void submit())}
          trailing={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={showPassword ? 'Нууц үгийг нуух' : 'Нууц үгийг харуулах'}
              hitSlop={12}
              onPress={() => setShowPassword((v) => !v)}
              style={styles.trailing}>
              <Icon name={showPassword ? 'eyeOff' : 'eye'} size={20} color={Colors.textMuted} />
            </Pressable>
          }
        />
        {register ? (
          <Field
            ref={confirmRef}
            label="Нууц үг давтах"
            value={confirm}
            onChangeText={setConfirm}
            onBlur={touch('confirm')}
            error={shown('confirm')}
            secureTextEntry={!showPassword}
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="go"
            onSubmitEditing={() => void submit()}
          />
        ) : null}

        {error ? (
          <View style={[styles.banner, styles.errorBanner]} accessibilityLiveRegion="polite">
            <Text variant="body" color={Colors.miss}>
              {error}
            </Text>
          </View>
        ) : null}

        <Button title={register ? 'Бүртгүүлэх' : 'Нэвтрэх'} onPress={() => void submit()} loading={busy} />

        <Pressable onPress={() => switchMode(register ? 'login' : 'register')} hitSlop={8} style={styles.switch}>
          <Text variant="body" color={Colors.textMuted}>
            {register ? 'Бүртгэлтэй юу? ' : 'Бүртгэлгүй юу? '}
            <Text variant="body" color={Colors.primary}>
              {register ? 'Нэвтрэх' : 'Бүртгүүлэх'}
            </Text>
          </Text>
        </Pressable>
      </Screen>
    </KeyboardAvoidingView>
  );
}

function Field({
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
  banner: { borderRadius: Radius.md, borderWidth: 1, padding: Spacing.md },
  noticeBanner: { borderColor: Colors.primary, backgroundColor: Colors.surface },
  errorBanner: { borderColor: Colors.miss, backgroundColor: Colors.missSoft },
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
  trailing: { paddingHorizontal: Spacing.md, alignSelf: 'stretch', justifyContent: 'center' },
  switch: { alignSelf: 'center', paddingVertical: Spacing.sm },
});
