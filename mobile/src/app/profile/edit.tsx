import { Stack } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';

import { Field } from '@/components/field';
import { Button, Card, Screen, Text } from '@/components/ui';
import { Colors } from '@/constants/theme';
import { api } from '@/lib/api';
import type { User } from '@/lib/types';
import { normalizeUsername, USERNAME, USERNAME_RULE } from '@/lib/username';
import { useAuth } from '@/state/auth';
import { useSocial } from '@/state/social';

/** Same length rule as the server's. */
const MIN_PASSWORD = 8;

type Message = { ok: boolean; text: string } | null;

export default function EditProfileScreen() {
  const { state } = useAuth();
  if (state.status !== 'signedIn') {
    return (
      <Screen edges={[]}>
        <Stack.Screen options={{ title: 'Профайл засах' }} />
        <Text variant="body" color={Colors.textMuted}>
          {state.status === 'loading' ? 'Ачаалж байна…' : 'Нэвтэрнэ үү.'}
        </Text>
      </Screen>
    );
  }
  // A form per account, filled from it once the saved sign-in has been read.
  return <ProfileForm key={state.user.id} user={state.user} />;
}

function ProfileForm({ user }: { user: User }) {
  const { setUser } = useAuth();
  const { call } = useSocial();

  const [name, setName] = useState(user.name ?? '');
  const [username, setUsername] = useState(user.username ?? '');
  const [saving, setSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState<Message>(null);

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [changing, setChanging] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<Message>(null);

  const usernameError = username.trim() && !USERNAME.test(username.trim()) ? USERNAME_RULE : undefined;

  async function saveProfile() {
    if (!USERNAME.test(username.trim())) {
      setProfileMessage({ ok: false, text: username.trim() ? USERNAME_RULE : 'Хэрэглэгчийн нэрээ оруулна уу' });
      return;
    }
    setSaving(true);
    setProfileMessage(null);
    try {
      const updated = await call((t) =>
        api.updateMe(t, { name: name.trim() || null, username: normalizeUsername(username) }),
      );
      await setUser(updated);
      setUsername(updated.username ?? '');
      setProfileMessage({ ok: true, text: 'Хадгаллаа' });
    } catch (e) {
      setProfileMessage({ ok: false, text: e instanceof Error ? e.message : 'Алдаа гарлаа' });
    } finally {
      setSaving(false);
    }
  }

  async function changePassword() {
    if (!current) return setPasswordMessage({ ok: false, text: 'Одоогийн нууц үгээ оруулна уу' });
    if (next.length < MIN_PASSWORD) {
      return setPasswordMessage({ ok: false, text: `Шинэ нууц үг хамгийн багадаа ${MIN_PASSWORD} тэмдэгт байна` });
    }
    if (next !== confirm) return setPasswordMessage({ ok: false, text: 'Шинэ нууц үг таарахгүй байна' });
    setChanging(true);
    setPasswordMessage(null);
    try {
      await call((t) => api.changePassword(t, current, next));
      setCurrent('');
      setNext('');
      setConfirm('');
      setPasswordMessage({ ok: true, text: 'Нууц үг солигдлоо' });
    } catch (e) {
      setPasswordMessage({ ok: false, text: e instanceof Error ? e.message : 'Алдаа гарлаа' });
    } finally {
      setChanging(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen edges={[]}>
        <Stack.Screen options={{ title: 'Профайл засах' }} />
        <Card>
          <Text variant="subheading">Профайл</Text>
          <Field
            label="Нэр"
            hint="Найзуудад харагдана"
            value={name}
            onChangeText={setName}
            placeholder="Таны нэр"
            autoCapitalize="words"
            autoComplete="name"
          />
          <Field
            label="Хэрэглэгчийн нэр"
            hint="Найзууд тань үүгээр хайж олно"
            value={username}
            onChangeText={setUsername}
            error={usernameError}
            placeholder="@darts_player"
            autoComplete="username"
          />
          <Text variant="caption">Имэйл: {user.email}</Text>
          <MessageLine message={profileMessage} />
          <Button title="Хадгалах" icon="check" loading={saving} onPress={() => void saveProfile()} />
        </Card>

        <Card>
          <Text variant="subheading">Нууц үг солих</Text>
          <Field
            label="Одоогийн нууц үг"
            value={current}
            onChangeText={setCurrent}
            secureTextEntry
            autoComplete="current-password"
            textContentType="password"
          />
          <Field
            label="Шинэ нууц үг"
            value={next}
            onChangeText={setNext}
            secureTextEntry
            placeholder={`Хамгийн багадаа ${MIN_PASSWORD} тэмдэгт`}
            autoComplete="new-password"
            textContentType="newPassword"
          />
          <Field
            label="Шинэ нууц үг давтах"
            value={confirm}
            onChangeText={setConfirm}
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
          />
          <MessageLine message={passwordMessage} />
          <Button
            title="Нууц үг солих"
            variant="secondary"
            loading={changing}
            onPress={() => void changePassword()}
          />
        </Card>
      </Screen>
    </KeyboardAvoidingView>
  );
}

function MessageLine({ message }: { message: Message }) {
  if (!message) return null;
  return (
    <View accessibilityLiveRegion="polite">
      <Text variant="body" color={message.ok ? Colors.hit : Colors.miss}>
        {message.text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: Colors.background },
});
