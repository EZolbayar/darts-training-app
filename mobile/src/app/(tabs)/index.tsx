import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { Button, Card, Pill, Row, Screen, SectionTitle, StatTile, Text } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { formatDateTime, formatPercent } from '@/lib/format';
import { hitRate } from '@/lib/scoring';
import { computeStreak } from '@/lib/stats';
import type { TrainingProgram } from '@/lib/types';
import { allExercises, findExercise, findProgram, usePrograms } from '@/state/program';
import { useSessions } from '@/state/sessions';
import { clearActiveTraining, loadActiveTraining, type ActiveTraining } from '@/state/training';

/** A program's icon: scored checkouts get the flame, the rest the target. */
function programIcon(program: TrainingProgram): IconName {
  return allExercises(program).every((e) => e.kind === 'checkout') ? 'flame' : 'target';
}

export default function TrainingsScreen() {
  const programs = usePrograms();
  const { sessions } = useSessions();
  const [active, setActive] = useState<ActiveTraining | null>(null);

  useFocusEffect(
    useCallback(() => {
      setActive(loadActiveTraining());
    }, []),
  );

  const last = sessions[0];
  const lastBull = sessions.flatMap((s) => s.results).find((r) => r.exerciseId === 'bull-90');
  const streak = computeStreak(sessions);
  const activeProgram = active ? findProgram(programs, active.programId) : undefined;
  const activeExercise =
    active && activeProgram ? findExercise(activeProgram, active.exerciseIds[active.index] ?? '') : undefined;

  return (
    <Screen>
      <View style={styles.header}>
        <Text variant="label" color={Colors.primary}>
          ДАРТС БЭЛТГЭЛ
        </Text>
        <Text variant="title">Бэлтгэлүүд</Text>
        <Text variant="body" color={Colors.textMuted}>
          Бэлтгэлээ сонгоод дасгалуудыг нь эхлүүлээрэй.
        </Text>
      </View>

      {active ? (
        <Card style={styles.resume}>
          <Row style={styles.spaceBetween}>
            <Text variant="subheading">Дуусаагүй бэлтгэл</Text>
            <Pill label={`${active.index + 1}/${active.exerciseIds.length}`} color={Colors.primary} />
          </Row>
          <Text variant="body" color={Colors.textMuted}>
            {activeProgram ? `${activeProgram.title} · ` : ''}
            {activeExercise?.title ?? 'Дасгал'} · {formatDateTime(active.startedAt)}
          </Text>
          <Row gap={Spacing.sm}>
            <Button
              title="Устгах"
              variant="ghost"
              onPress={() =>
                Alert.alert('Дуусаагүй бэлтгэлийг устгах уу?', 'Энэ бэлтгэлд бүртгэсэн бүх сум устна.', [
                  { text: 'Болих', style: 'cancel' },
                  {
                    text: 'Устгах',
                    style: 'destructive',
                    onPress: () => {
                      clearActiveTraining();
                      setActive(null);
                    },
                  },
                ])
              }
            />
            <Button
              title="Үргэлжлүүлэх"
              icon="play"
              style={styles.flex}
              onPress={() => router.push({ pathname: '/train', params: { resume: '1' } })}
            />
          </Row>
        </Card>
      ) : null}

      <Row gap={Spacing.sm}>
        <StatTile label="Бэлтгэл" value={String(sessions.length)} hint="нийт" />
        <StatTile label="Цуврал" value={`${streak} өдөр`} color={streak > 0 ? Colors.primary : undefined} />
        <StatTile
          label="Bull онолт"
          value={lastBull ? formatPercent(hitRate(lastBull)) : '—'}
          hint={lastBull ? `${lastBull.hits}/${lastBull.dartsThrown}` : 'сүүлийн'}
        />
      </Row>
      {last ? (
        <Pressable onPress={() => router.push({ pathname: '/session/[id]', params: { id: last.clientId } })}>
          <Text variant="caption">Сүүлийн бэлтгэл: {formatDateTime(last.startedAt)} ›</Text>
        </Pressable>
      ) : null}

      <View style={styles.list}>
        <SectionTitle title="Бэлтгэлүүд" right={<Text variant="caption">{programs.length}</Text>} />
        {programs.map((program) => {
          const exercises = allExercises(program);
          const lastDone = sessions.find((s) => s.programId === program.id);
          return (
            <Pressable
              key={program.id}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/program/[id]', params: { id: program.id } })}
              style={({ pressed }) => [styles.program, pressed && styles.pressed]}>
              <View style={styles.programIcon}>
                <Icon name={programIcon(program)} size={26} color={Colors.primary} />
              </View>
              <View style={styles.flex}>
                <Text variant="heading">{program.title}</Text>
                <Text variant="body" color={Colors.textMuted} numberOfLines={2}>
                  {program.description}
                </Text>
                <Text variant="caption">
                  {program.totalMinutes} мин · {exercises.length} дасгал
                  {lastDone ? ` · сүүлд ${formatDateTime(lastDone.startedAt)}` : ''}
                </Text>
              </View>
              <Icon name="chevron" size={18} color={Colors.textFaint} />
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: Spacing.xs, marginTop: Spacing.sm },
  flex: { flex: 1, gap: 2 },
  spaceBetween: { justifyContent: 'space-between' },
  resume: { borderColor: Colors.primary },
  list: { gap: Spacing.sm },
  program: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border,
  },
  pressed: { backgroundColor: Colors.surfaceAlt },
  programIcon: {
    width: 48,
    height: 48,
    borderRadius: Radius.md,
    backgroundColor: Colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
