import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Avatar, ChallengeRow } from '@/components/social';
import { Button, Card, Row, Screen, SectionTitle, StatTile, Text } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { api } from '@/lib/api';
import { displayName, otherPlayer } from '@/lib/challenges';
import { confirmAction } from '@/lib/confirm';
import { formatDuration, formatPercent, formatShortDate } from '@/lib/format';
import type { PlayerProfile } from '@/lib/types';
import { useAuth } from '@/state/auth';
import { findAnyExercise, usePrograms } from '@/state/program';
import { useOnFocus, useSocial } from '@/state/social';

/** A friend's profile (or the player's own): training totals, hit rates and challenge record. */
export default function UserProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state: auth } = useAuth();
  const programs = usePrograms();
  const { call, refresh, challenges } = useSocial();
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);

  useOnFocus(() => {
    call((t) => api.profile(t, id))
      .then((p) => {
        setProfile(p);
        setError(null);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Алдаа гарлаа'));
  });

  const me = auth.status === 'signedIn' ? auth.user : null;
  const title = profile ? displayName(profile.user) : 'Профайл';

  if (!profile) {
    return (
      <Screen edges={[]}>
        <Stack.Screen options={{ title }} />
        <Text variant="body" color={error ? Colors.miss : Colors.textMuted}>
          {error ?? 'Ачаалж байна…'}
        </Text>
      </Screen>
    );
  }

  async function unfriend() {
    const ok = await confirmAction(
      'Найзаас хасах уу?',
      `${displayName(profile!.user)} таны найзуудын жагсаалтаас хасагдана. Сорилтын түүх хадгалагдана.`,
      'Хасах',
      true,
    );
    if (!ok) return;
    setRemoving(true);
    try {
      await call((t) => api.removeFriend(t, id));
      void refresh();
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Алдаа гарлаа');
      setRemoving(false);
    }
  }

  const { user, stats, record, headToHead } = profile;
  const between = me ? (challenges ?? []).filter((c) => otherPlayer(c, me.id).id === user.id).slice(0, 5) : [];
  const scored = stats.exercises
    .map((e) => ({ ...e, exercise: findAnyExercise(programs, e.exerciseId) }))
    .filter((e) => e.exercise && e.hitRate !== null);

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title }} />
      <Card>
        <Row gap={Spacing.lg}>
          <Avatar user={user} size={64} />
          <View style={styles.flex}>
            <Text variant="heading">{displayName(user)}</Text>
            {user.username ? <Text variant="body" color={Colors.textMuted}>@{user.username}</Text> : null}
            <Text variant="caption">
              {stats.lastSessionAt ? `Сүүлд бэлтгэл хийсэн: ${formatShortDate(stats.lastSessionAt)}` : 'Бэлтгэл хийгээгүй'}
            </Text>
          </View>
        </Row>
      </Card>

      {error ? (
        <Text variant="body" color={Colors.miss}>
          {error}
        </Text>
      ) : null}

      <View style={styles.section}>
        <SectionTitle title="Сорилт" />
        <Row gap={Spacing.sm}>
          <StatTile label="Ялалт" value={String(record.wins)} color={Colors.hit} />
          <StatTile label="Ялагдал" value={String(record.losses)} color={Colors.miss} />
          <StatTile label="Тэнцээ" value={String(record.draws)} />
        </Row>
        {headToHead ? (
          <Card>
            <Text variant="label">Та хоёрын хооронд</Text>
            <Row style={styles.headToHead}>
              <Text variant="display" color={Colors.hit}>
                {headToHead.wins}
              </Text>
              <Text variant="heading" color={Colors.textMuted}>
                :
              </Text>
              <Text variant="display" color={Colors.miss}>
                {headToHead.losses}
              </Text>
            </Row>
            <Text variant="caption" style={styles.center}>
              Та · {displayName(user)}
              {headToHead.draws ? ` · ${headToHead.draws} тэнцээ` : ''}
            </Text>
          </Card>
        ) : null}
        {between.length ? (
          <Card>
            {between.map((c) => (
              <ChallengeRow key={c.id} challenge={c} userId={me!.id} exercise={findAnyExercise(programs, c.exerciseId)} />
            ))}
          </Card>
        ) : null}
      </View>

      <View style={styles.section}>
        <SectionTitle title="Бэлтгэл" />
        <Row gap={Spacing.sm}>
          <StatTile label="Бэлтгэл" value={String(stats.totalSessions)} />
          <StatTile label="Сум" value={String(stats.totalDarts)} />
          <StatTile label="Хугацаа" value={stats.totalSessions ? formatDuration(stats.totalTrainingSec) : '—'} />
        </Row>
        {scored.length ? (
          <Card>
            <Text variant="label">Онох хувь · бүх бэлтгэлээр</Text>
            {scored.map((e) => (
              <Row key={e.exerciseId} style={styles.rateRow}>
                <Text variant="body" style={styles.flex} numberOfLines={1}>
                  {e.exercise!.title}
                </Text>
                <Text variant="caption">{e.attempts} удаа</Text>
                <Text variant="subheading" style={styles.rate}>
                  {formatPercent(e.hitRate)}
                </Text>
              </Row>
            ))}
          </Card>
        ) : (
          <Text variant="caption">Сервер дээр хадгалагдсан бэлтгэл алга.</Text>
        )}
      </View>

      {profile.self ? null : (
        <View style={styles.section}>
          <Button
            title="Сорилт илгээх"
            icon="send"
            onPress={() => router.push({ pathname: '/challenge/new', params: { opponent: user.id } })}
          />
          <Button title="Найзаас хасах" variant="danger" loading={removing} onPress={() => void unfriend()} />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { gap: Spacing.sm },
  headToHead: { justifyContent: 'center', gap: Spacing.lg },
  center: { textAlign: 'center' },
  rateRow: { gap: Spacing.md, paddingVertical: Spacing.xs },
  rate: { minWidth: 56, textAlign: 'right' },
});
