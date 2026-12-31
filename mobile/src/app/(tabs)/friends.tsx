import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ChallengeRow, PlayerRow } from '@/components/social';
import { Button, Card, Row, Screen, SectionTitle, Text } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { challengeState } from '@/lib/challenges';
import { api } from '@/lib/api';
import { useAuth } from '@/state/auth';
import { findAnyExercise, usePrograms } from '@/state/program';
import { useOnFocus, useSocial } from '@/state/social';

/** Finished challenges shown before the list is cut. */
const RECENT_DONE = 8;

export default function FriendsScreen() {
  const { state: auth } = useAuth();
  const programs = usePrograms();
  const { friends, challenges, loading, error, refresh, call } = useSocial();
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useOnFocus(() => void refresh());

  if (auth.status !== 'signedIn') {
    return (
      <Screen>
        <Header />
        <Card>
          <Text variant="subheading">Нэвтэрнэ үү</Text>
          <Text variant="body" color={Colors.textMuted}>
            Найзаа нэмж, сорилт илгээхийн тулд нэвтэрсэн байх хэрэгтэй.
          </Text>
          <Button title="Нэвтрэх / Бүртгүүлэх" onPress={() => router.push('/auth')} />
        </Card>
      </Screen>
    );
  }

  const me = auth.user;
  if (!me.username) {
    return (
      <Screen>
        <Header />
        <Card>
          <Text variant="subheading">Хэрэглэгчийн нэрээ сонгоно уу</Text>
          <Text variant="body" color={Colors.textMuted}>
            Найзууд тань таныг @нэрээр чинь хайж олно. Профайлаасаа нэрээ сонгоорой.
          </Text>
          <Button title="Нэр сонгох" icon="edit" onPress={() => router.push('/profile/edit')} />
        </Card>
      </Screen>
    );
  }

  async function act(key: string, fn: (token: string) => Promise<void>) {
    setBusy(key);
    setActionError(null);
    try {
      await call(fn);
      await refresh();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Алдаа гарлаа');
    } finally {
      setBusy(null);
    }
  }

  const exerciseOf = (id: string) => findAnyExercise(programs, id);
  const list = challenges ?? [];
  const yourTurn = list.filter((c) => challengeState(c, me.id) === 'yourTurn');
  const waiting = list.filter((c) => challengeState(c, me.id) === 'waiting');
  const done = list.filter((c) => c.status !== 'open').slice(0, RECENT_DONE);
  const hasFriends = (friends?.friends.length ?? 0) > 0;

  return (
    <Screen>
      <Header
        right={
          <Button title="Найз нэмэх" icon="personAdd" variant="secondary" onPress={() => router.push('/friends/add')} />
        }
      />

      {error && !friends ? (
        <Card>
          <Text variant="body" color={Colors.miss}>
            {error}
          </Text>
          <Button title="Дахин оролдох" variant="secondary" icon="sync" loading={loading} onPress={() => void refresh()} />
        </Card>
      ) : null}
      {actionError ? (
        <Text variant="body" color={Colors.miss}>
          {actionError}
        </Text>
      ) : null}

      {friends?.incoming.length ? (
        <View style={styles.section}>
          <SectionTitle title={`Найзын хүсэлт · ${friends.incoming.length}`} />
          <Card>
            {friends.incoming.map((request) => (
              <View key={request.id} style={styles.request}>
                <PlayerRow user={request.user} />
                <Row gap={Spacing.sm}>
                  <Button
                    title="Татгалзах"
                    variant="secondary"
                    style={styles.flex}
                    disabled={busy !== null}
                    onPress={() => void act(request.id, (t) => api.removeFriendRequest(t, request.id))}
                  />
                  <Button
                    title="Зөвшөөрөх"
                    icon="check"
                    style={styles.flex}
                    loading={busy === request.id}
                    disabled={busy !== null}
                    onPress={() => void act(request.id, (t) => api.acceptFriendRequest(t, request.id))}
                  />
                </Row>
              </View>
            ))}
          </Card>
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionTitle
          title="Сорилтууд"
          right={
            hasFriends ? (
              <Button title="Сорилт илгээх" icon="send" variant="ghost" onPress={() => router.push('/challenge/new')} />
            ) : null
          }
        />
        {yourTurn.length + waiting.length + done.length === 0 ? (
          <Card>
            <Text variant="body" color={Colors.textMuted}>
              {hasFriends
                ? 'Сорилт алга. Найздаа дасгал сонгоод сорилт илгээгээрэй: хоёулаа өөрийн цагаар тоглож, оноогоо харьцуулна.'
                : 'Эхлээд найзаа нэмээрэй. Дараа нь сорилт илгээж өрсөлдөнө.'}
            </Text>
          </Card>
        ) : null}
        {yourTurn.length ? (
          <Card>
            <Text variant="label" color={Colors.primary}>
              Таны ээлж
            </Text>
            {yourTurn.map((c) => (
              <ChallengeRow key={c.id} challenge={c} userId={me.id} exercise={exerciseOf(c.exerciseId)} />
            ))}
          </Card>
        ) : null}
        {waiting.length ? (
          <Card>
            <Text variant="label">Найзын ээлж</Text>
            {waiting.map((c) => (
              <ChallengeRow key={c.id} challenge={c} userId={me.id} exercise={exerciseOf(c.exerciseId)} />
            ))}
          </Card>
        ) : null}
        {done.length ? (
          <Card>
            <Text variant="label">Дууссан</Text>
            {done.map((c) => (
              <ChallengeRow key={c.id} challenge={c} userId={me.id} exercise={exerciseOf(c.exerciseId)} />
            ))}
          </Card>
        ) : null}
      </View>

      <View style={styles.section}>
        <SectionTitle title={`Найзууд${friends ? ` · ${friends.friends.length}` : ''}`} />
        <Card>
          {friends === null ? (
            <Text variant="body" color={Colors.textMuted}>
              {loading ? 'Ачаалж байна…' : '—'}
            </Text>
          ) : hasFriends ? (
            friends.friends.map(({ user }) => (
              <PlayerRow
                key={user.id}
                user={user}
                onPress={() => router.push({ pathname: '/user/[id]', params: { id: user.id } })}
              />
            ))
          ) : (
            <Text variant="body" color={Colors.textMuted}>
              Одоогоор найз алга. Найзаа @нэрээр нь хайж нэмээрэй.
            </Text>
          )}
        </Card>
        {friends?.outgoing.length ? (
          <Card>
            <Text variant="label">Илгээсэн хүсэлт</Text>
            {friends.outgoing.map((request) => (
              <PlayerRow
                key={request.id}
                user={request.user}
                right={
                  <Button
                    title="Болих"
                    variant="ghost"
                    loading={busy === request.id}
                    disabled={busy !== null}
                    onPress={() => void act(request.id, (t) => api.removeFriendRequest(t, request.id))}
                  />
                }
              />
            ))}
          </Card>
        ) : null}
      </View>
    </Screen>
  );
}

function Header({ right }: { right?: ReactNode }) {
  return (
    <Row style={styles.header}>
      <Text variant="title" style={styles.flex}>
        Найзууд
      </Text>
      {right}
    </Row>
  );
}

const styles = StyleSheet.create({
  header: { marginTop: Spacing.sm, justifyContent: 'space-between' },
  flex: { flex: 1 },
  section: { gap: Spacing.sm },
  request: { gap: Spacing.sm, paddingBottom: Spacing.sm },
});
