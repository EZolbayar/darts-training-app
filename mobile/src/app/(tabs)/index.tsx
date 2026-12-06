import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { Button, Card, Pill, Row, Screen, SectionTitle, StatTile, Text } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { formatDateTime, formatPercent } from '@/lib/format';
import { hitRate } from '@/lib/scoring';
import type { Exercise } from '@/lib/types';
import { computeStreak } from '@/lib/stats';
import { findExercise, useProgram } from '@/state/program';
import { useSessions } from '@/state/sessions';
import { clearActiveTraining, loadActiveTraining, type ActiveTraining } from '@/state/training';

const KIND_ICON: Record<Exercise['kind'], IconName> = {
  routine: 'stretch',
  bull_rounds: 'target',
  target_sequence: 'target',
  visit_sequence: 'target',
  reflection: 'mind',
};

export default function HomeScreen() {
  const program = useProgram();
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

  function start(exerciseId?: string) {
    const go = () => {
      clearActiveTraining();
      router.push(exerciseId ? { pathname: '/train', params: { exercise: exerciseId } } : '/train');
    };
    if (!active) return go();
    Alert.alert('Дуусаагүй бэлтгэл байна', 'Шинээр эхлүүлбэл өмнөх бэлтгэлийн бүртгэл устна.', [
      { text: 'Болих', style: 'cancel' },
      { text: 'Шинээр эхлүүлэх', style: 'destructive', onPress: go },
    ]);
  }

  const activeExercise = active ? findExercise(program, active.exerciseIds[active.index] ?? '') : undefined;

  return (
    <Screen>
      <View style={styles.header}>
        <Text variant="label" color={Colors.primary}>
          ДАРТС БЭЛТГЭЛ
        </Text>
        <Text variant="title">{program.title}</Text>
        <Text variant="body" color={Colors.textMuted}>
          {program.description}
        </Text>
      </View>

      {active ? (
        <Card style={styles.resume}>
          <Row style={styles.spaceBetween}>
            <Text variant="subheading">Дуусаагүй бэлтгэл</Text>
            <Pill label={`${active.index + 1}/${active.exerciseIds.length}`} color={Colors.primary} />
          </Row>
          <Text variant="body" color={Colors.textMuted}>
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

      <Card>
        <Row gap={Spacing.lg}>
          <View style={styles.flex}>
            <Text variant="heading">{program.totalMinutes} минутын бэлтгэл</Text>
            <Text variant="caption">
              {program.stages.length} үе шат · {program.stages.reduce((n, s) => n + s.exercises.length, 0)} дасгал
            </Text>
          </View>
          <Icon name="target" size={40} color={Colors.primary} />
        </Row>
        <Button title="Бэлтгэл эхлүүлэх" icon="play" size="lg" onPress={() => start()} />
      </Card>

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

      {program.stages.map((stage) => (
        <View key={stage.id} style={styles.stage}>
          <SectionTitle
            title={`${stage.title} · ${stage.subtitle}`}
            right={<Text variant="caption">{stage.durationMin} мин</Text>}
          />
          <Card style={styles.exerciseList}>
            {stage.exercises.map((exercise, i) => {
              const practicable = exercise.kind !== 'reflection';
              return (
                <Pressable
                  key={exercise.id}
                  disabled={!practicable}
                  onPress={() => start(exercise.id)}
                  style={({ pressed }) => [styles.exerciseRow, i > 0 && styles.divider, pressed && styles.pressed]}>
                  <View style={styles.exerciseIcon}>
                    <Icon name={KIND_ICON[exercise.kind]} size={20} color={Colors.primary} />
                  </View>
                  <View style={styles.flex}>
                    <Text variant="subheading">{exercise.title}</Text>
                    <Text variant="caption" numberOfLines={2}>
                      {exercise.goal ?? exercise.description}
                    </Text>
                  </View>
                  <Text variant="caption">{Math.round(exercise.durationSec / 60)} мин</Text>
                  {practicable ? <Icon name="chevron" size={16} color={Colors.textFaint} /> : null}
                </Pressable>
              );
            })}
          </Card>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: Spacing.xs, marginTop: Spacing.sm },
  flex: { flex: 1 },
  spaceBetween: { justifyContent: 'space-between' },
  resume: { borderColor: Colors.primary },
  stage: { gap: Spacing.sm },
  exerciseList: { padding: 0, gap: 0 },
  exerciseRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.lg },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border },
  pressed: { backgroundColor: Colors.surfaceAlt },
  exerciseIcon: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    backgroundColor: Colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
