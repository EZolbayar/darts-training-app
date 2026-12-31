import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View, type TextInputInstance } from 'react-native';

import { Field } from '@/components/field';
import { Icon } from '@/components/icon';
import { Button, Screen, Text, tap } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { normalizeUsername, USERNAME, USERNAME_RULE } from '@/lib/username';
import { useAuth } from '@/state/auth';

type Mode = 'login' | 'register';
type FieldName = 'login' | 'email' | 'username' | 'password' | 'confirm';

/** Same rules as the server's sign-up. */
const MIN_PASSWORD = 8;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface Values {
  login: string;
  email: string;
  username: string;
  password: string;
  confirm: string;
}

function validate(mode: Mode, { login, email, username, password, confirm }: Values) {
  const errors: Partial<Record<FieldName, string>> = {};
  if (mode === 'login' && !login.trim()) errors.login = 'Имэйл эсвэл хэрэглэгчийн нэрээ оруулна уу';
  if (mode === 'register' && !EMAIL.test(email.trim())) {
    errors.email = email.trim() ? 'Имэйл хаяг буруу байна' : 'Имэйлээ оруулна уу';
  }
  if (mode === 'register' && !USERNAME.test(username.trim())) {
    errors.username = username.trim() ? USERNAME_RULE : 'Хэрэглэгчийн нэрээ оруулна уу';
  }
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
  const [login, setLogin] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  // A field's error shows once it has been left, or after a submit attempt.
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const emailRef = useRef<TextInputInstance>(null);
  const usernameRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const confirmRef = useRef<TextInputInstance>(null);

  const register = mode === 'register';
  const errors = validate(mode, { login, email, username, password, confirm });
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
      if (register) {
        await signIn('register', email.trim(), password, {
          username: normalizeUsername(username),
          name: name.trim() || undefined,
        });
      } else {
        await signIn('login', login.trim(), password);
      }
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
        {register ? (
          <>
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
              onSubmitEditing={() => usernameRef.current?.focus()}
            />
            <Field
              ref={usernameRef}
              label="Хэрэглэгчийн нэр"
              hint="Найзууд тань үүгээр хайж олно"
              value={username}
              onChangeText={setUsername}
              onBlur={touch('username')}
              error={shown('username')}
              placeholder="@darts_player"
              autoComplete="username-new"
              textContentType="username"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => passwordRef.current?.focus()}
            />
          </>
        ) : (
          <Field
            ref={emailRef}
            label="Имэйл эсвэл хэрэглэгчийн нэр"
            value={login}
            onChangeText={setLogin}
            onBlur={touch('login')}
            error={shown('login')}
            placeholder="name@example.com эсвэл @нэр"
            keyboardType="email-address"
            autoComplete="username"
            textContentType="username"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => passwordRef.current?.focus()}
          />
        )}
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
  trailing: { paddingHorizontal: Spacing.md, alignSelf: 'stretch', justifyContent: 'center' },
  switch: { alignSelf: 'center', paddingVertical: Spacing.sm },
});
