import { router } from 'expo-router';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { Row, Text } from '@/components/ui';
import { Colors, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { formatDateTime, formatDuration } from '@/lib/format';
import { replayVisits } from '@/lib/scoring';
import type { Exercise, SessionResult } from '@/lib/types';
import { useAuth } from '@/state/auth';
import { findExercise, useProgram } from '@/state/program';
import { useSessions, type StoredSession } from '@/state/sessions';

function headline(result: SessionResult | undefined, kind: 'hits' | 'misses' | 'darts') {
  if (!result || result.dartsThrown === 0) return '—';
  if (kind === 'hits') return `${result.hits}/${result.dartsThrown}`;
  if (kind === 'misses') return `${result.misses} алдсан`;
  return `${result.dartsThrown} сум`;
}

/** Sectors cleared in the best run; results saved under the older rules show their misses. */
function sectorHeadline(result: SessionResult | undefined, exercise: Exercise | undefined) {
  if (result?.kind === 'visit_sequence' && exercise?.kind === 'visit_sequence' && result.dartsThrown > 0) {
    const { bestIndex } = replayVisits(result.details.throws, exercise.config, result.details.missLimit);
    return `${bestIndex}/${exercise.config.targets.length}`;
  }
  return headline(result, 'misses');
}

export default function HistoryScreen() {
  const { sessions, sync, syncing } = useSessions();
  const { state: auth } = useAuth();

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <FlatList
        data={sessions}
        keyExtractor={(s) => s.clientId}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text variant="title">Түүх</Text>
            <Text variant="caption">
              {auth.status === 'signedIn' ? 'Доош татаж синк хийнэ' : 'Нэвтэрвэл бэлтгэлүүд сервер дээр хадгалагдана'}
            </Text>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Icon name="history" size={40} color={Colors.textFaint} />
            <Text variant="body" color={Colors.textMuted}>
              Одоогоор бэлтгэл алга. Эхний бэлтгэлээ эхлүүлээрэй!
            </Text>
          </View>
        }
        refreshControl={
          auth.status === 'signedIn' ? (
            <RefreshControl refreshing={syncing} onRefresh={() => void sync()} tintColor={Colors.primary} />
          ) : undefined
        }
        renderItem={({ item }) => <SessionRow session={item} />}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
      />
    </SafeAreaView>
  );
}

function SessionRow({ session }: { session: StoredSession }) {
  const program = useProgram();
  const get = (id: string) => session.results.find((r) => r.exerciseId === id);
  const durationSec = session.finishedAt ? (Date.parse(session.finishedAt) - Date.parse(session.startedAt)) / 1000 : 0;
  const scored = session.results.filter((r) => r.dartsThrown > 0);
  const single = session.results.length === 1 ? findExercise(program, session.results[0].exerciseId) : undefined;

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/session/[id]', params: { id: session.clientId } })}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Row style={styles.spaceBetween}>
        <Text variant="subheading">{formatDateTime(session.startedAt)}</Text>
        <Icon
          name={session.serverId ? 'cloudDone' : 'cloudUpload'}
          size={18}
          color={session.serverId ? Colors.info : session.syncError ? Colors.miss : Colors.textFaint}
        />
      </Row>
      <Text variant="caption">
        {single ? single.title : `${session.results.length} дасгал`}
        {durationSec > 0 ? ` · ${formatDuration(durationSec)}` : ''}
        {scored.length ? ` · зорилго ${scored.filter((r) => r.goalMet).length}/${scored.length}` : ''}
      </Text>
      {scored.length ? (
        <Row gap={Spacing.sm} style={styles.metrics}>
          <Metric label="Bull" value={headline(get('bull-90'), 'hits')} />
          <Metric
            label="Сектор"
            value={sectorHeadline(get('around-the-clock'), findExercise(program, 'around-the-clock'))}
          />
          <Metric label="Double" value={headline(get('doubles-around'), 'darts')} />
        </Row>
      ) : null}
    </Pressable>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metric}>
      <Text variant="caption">{label}</Text>
      <Text variant="label" color={Colors.text}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  content: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl * 2,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  header: { gap: Spacing.xs, marginBottom: Spacing.lg, marginTop: Spacing.sm },
  empty: { alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.xxl },
  separator: { height: Spacing.sm },
  row: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.xs,
  },
  pressed: { backgroundColor: Colors.surfaceAlt },
  spaceBetween: { justifyContent: 'space-between' },
  metrics: { marginTop: Spacing.sm },
  metric: {
    flex: 1,
    backgroundColor: Colors.surfaceAlt,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
  },
});
