import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { Button, Card, Row, Screen, SectionTitle, Text } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import type { Exercise } from '@/lib/types';
import { allExercises, findProgram, usePrograms } from '@/state/program';
import { clearActiveTraining, loadActiveTraining } from '@/state/training';

const KIND_ICON: Record<Exercise['kind'], IconName> = {
  routine: 'stretch',
  bull_rounds: 'target',
  target_sequence: 'target',
  visit_sequence: 'target',
  checkout: 'flame',
  setup_doubles: 'target',
  reflection: 'mind',
};

/** One program: what it holds, and where to start the whole of it or a single exercise. */
export default function ProgramScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const program = findProgram(usePrograms(), id);

  if (!program) {
    return (
      <Screen edges={[]}>
        <Text variant="body" color={Colors.textMuted}>
          Бэлтгэл олдсонгүй.
        </Text>
      </Screen>
    );
  }

  const exerciseCount = allExercises(program).length;

  function start(exerciseId?: string) {
    const go = () => {
      clearActiveTraining();
      router.push({ pathname: '/train', params: { program: program!.id, ...(exerciseId ? { exercise: exerciseId } : {}) } });
    };
    if (!loadActiveTraining()) return go();
    Alert.alert('Дуусаагүй бэлтгэл байна', 'Шинээр эхлүүлбэл өмнөх бэлтгэлийн бүртгэл устна.', [
      { text: 'Болих', style: 'cancel' },
      { text: 'Шинээр эхлүүлэх', style: 'destructive', onPress: go },
    ]);
  }

  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: program.title }} />
      <View style={styles.header}>
        <Text variant="title">{program.title}</Text>
        <Text variant="body" color={Colors.textMuted}>
          {program.description}
        </Text>
      </View>

      <Card>
        <Row gap={Spacing.lg}>
          <View style={styles.flex}>
            <Text variant="heading">{program.totalMinutes} минутын бэлтгэл</Text>
            <Text variant="caption">
              {program.stages.length > 1 ? `${program.stages.length} үе шат · ` : ''}
              {exerciseCount} дасгал
            </Text>
          </View>
          <Icon name="target" size={40} color={Colors.primary} />
        </Row>
        <Button title="Бэлтгэл эхлүүлэх" icon="play" size="lg" onPress={() => start()} />
      </Card>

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
  header: { gap: Spacing.xs },
  flex: { flex: 1 },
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
