import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { ResultCard } from '@/components/result-card';
import { Button, Card, Pill, Row, Screen, Text } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { formatDateTime, formatDuration } from '@/lib/format';
import { findAnyExercise, findProgram, usePrograms } from '@/state/program';
import { useSessions } from '@/state/sessions';

export default function SessionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const programs = usePrograms();
  const { sessions, deleteSession } = useSessions();
  const [deleting, setDeleting] = useState(false);
  const session = sessions.find((s) => s.clientId === id);

  if (!session) {
    return (
      <Screen edges={[]}>
        <Text variant="body" color={Colors.textMuted}>
          Бэлтгэл олдсонгүй.
        </Text>
      </Screen>
    );
  }

  const titleOf = (exerciseId: string) => findAnyExercise(programs, exerciseId)?.title ?? exerciseId;
  const program = findProgram(programs, session.programId);
  const durationSec = session.finishedAt ? (Date.parse(session.finishedAt) - Date.parse(session.startedAt)) / 1000 : 0;
  const scored = session.results.filter((r) => r.dartsThrown > 0);
  const goalsMet = scored.filter((r) => r.goalMet).length;

  function confirmDelete() {
    Alert.alert('Бэлтгэлийг устгах уу?', 'Утас болон серверээс бүрмөсөн устгагдана. Буцаах боломжгүй.', [
      { text: 'Болих', style: 'cancel' },
      {
        text: 'Устгах',
        style: 'destructive',
        onPress: async () => {
          setDeleting(true);
          try {
            await deleteSession(session!.clientId);
            router.back();
          } catch (error) {
            Alert.alert('Устгаж чадсангүй', error instanceof Error ? error.message : undefined);
          } finally {
            setDeleting(false);
          }
        },
      },
    ]);
  }

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: formatDateTime(session.startedAt).slice(0, 10) }} />
      <Card>
        <Text variant="heading">{formatDateTime(session.startedAt)}</Text>
        {program ? <Text variant="caption">{program.title}</Text> : null}
        <Row gap={Spacing.sm} style={styles.wrap}>
          {durationSec > 0 ? <Pill label={formatDuration(durationSec)} /> : null}
          <Pill label={`${session.results.length} дасгал`} />
          {scored.length ? (
            <Pill
              label={`Зорилго ${goalsMet}/${scored.length}`}
              color={goalsMet === scored.length ? Colors.hit : Colors.textMuted}
              bg={goalsMet === scored.length ? Colors.hitSoft : Colors.surfaceAlt}
            />
          ) : null}
          {session.serverId ? (
            <Pill label="Синк хийсэн" color={Colors.info} bg={Colors.infoSoft} />
          ) : session.syncError ? (
            <Pill label="Сервер хүлээж аваагүй" color={Colors.miss} bg={Colors.missSoft} />
          ) : (
            <Pill label="Зөвхөн утсанд" />
          )}
        </Row>
        {session.syncError ? (
          <Text variant="caption" color={Colors.miss}>
            {session.syncError}
          </Text>
        ) : null}
      </Card>

      <View style={styles.list}>
        {session.results.map((result) => (
          <ResultCard
            key={result.exerciseId}
            result={result}
            exercise={findAnyExercise(programs, result.exerciseId)}
            titleOf={titleOf}
          />
        ))}
      </View>

      <Button title="Бэлтгэл устгах" icon="trash" variant="danger" onPress={confirmDelete} loading={deleting} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { flexWrap: 'wrap' },
  list: { gap: Spacing.md },
});
