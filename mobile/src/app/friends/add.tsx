import { router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Icon } from '@/components/icon';
import { PlayerRow } from '@/components/social';
import { Button, Card, Pill, Screen, Text } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { api } from '@/lib/api';
import type { UserSearchResult } from '@/lib/types';
import { normalizeUsername } from '@/lib/username';
import { useSocial } from '@/state/social';

/** Waits this long after the last key before searching. */
const DEBOUNCE_MS = 300;

export default function AddFriendScreen() {
  const { call, refresh } = useSocial();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<UserSearchResult[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const prefix = normalizeUsername(query);

  useEffect(() => {
    if (!prefix) return;
    let current = true;
    const timer = setTimeout(() => {
      setSearching(true);
      call((t) => api.searchUsers(t, prefix))
        .then((found) => {
          if (!current) return;
          setResults(found);
          setError(null);
        })
        .catch((e: unknown) => current && setError(e instanceof Error ? e.message : 'Алдаа гарлаа'))
        .finally(() => current && setSearching(false));
    }, DEBOUNCE_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
    // `call` changes with every render; the search depends on the text alone.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefix]);

  function update(userId: string, change: Partial<UserSearchResult>) {
    setResults((list) => list?.map((r) => (r.user.id === userId ? { ...r, ...change } : r)) ?? null);
  }

  async function act(result: UserSearchResult) {
    setBusy(result.user.id);
    setError(null);
    try {
      if (result.relation === 'incoming' && result.requestId) {
        const requestId = result.requestId;
        await call((t) => api.acceptFriendRequest(t, requestId));
        update(result.user.id, { relation: 'friend', requestId: null });
      } else {
        const sent = await call((t) => api.sendFriendRequest(t, result.user.username ?? ''));
        update(result.user.id, {
          relation: sent.status === 'accepted' ? 'friend' : 'outgoing',
          requestId: sent.status === 'accepted' ? null : sent.id,
        });
      }
      void refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Алдаа гарлаа');
    } finally {
      setBusy(null);
    }
  }

  const shown = prefix ? results : null;

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: 'Найз нэмэх' }} />
      <View style={styles.searchBox}>
        <Icon name="search" size={20} color={Colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="@хэрэглэгчийн нэр"
          placeholderTextColor={Colors.textFaint}
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
          style={styles.input}
          accessibilityLabel="Хэрэглэгчийн нэрээр хайх"
        />
      </View>
      <Text variant="caption">Найзынхаа @нэрийн эхний үсгүүдийг бичнэ үү. Хүсэлтийг тань зөвшөөрөхөд найз болно.</Text>

      {error ? (
        <Text variant="body" color={Colors.miss}>
          {error}
        </Text>
      ) : null}

      {shown ? (
        <Card>
          {shown.length === 0 ? (
            <Text variant="body" color={Colors.textMuted}>
              {searching ? 'Хайж байна…' : `"${prefix}" гэсэн нэртэй тоглогч олдсонгүй.`}
            </Text>
          ) : (
            shown.map((result) => (
              <PlayerRow
                key={result.user.id}
                user={result.user}
                right={<Action result={result} busy={busy === result.user.id} onPress={() => void act(result)} />}
              />
            ))
          )}
        </Card>
      ) : null}
    </Screen>
  );
}

function Action({ result, busy, onPress }: { result: UserSearchResult; busy: boolean; onPress: () => void }) {
  switch (result.relation) {
    case 'friend':
      return (
        <Button
          title="Профайл"
          variant="ghost"
          onPress={() => router.push({ pathname: '/user/[id]', params: { id: result.user.id } })}
        />
      );
    case 'outgoing':
      return <Pill label="Илгээсэн" />;
    case 'incoming':
      return <Button title="Зөвшөөрөх" icon="check" loading={busy} onPress={onPress} />;
    default:
      return <Button title="Нэмэх" icon="personAdd" variant="secondary" loading={busy} onPress={onPress} />;
  }
}

const styles = StyleSheet.create({
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: 48,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  input: { flex: 1, alignSelf: 'stretch', color: Colors.text, fontSize: 16 },
});
