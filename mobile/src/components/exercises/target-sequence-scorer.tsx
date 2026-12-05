import * as Haptics from 'expo-haptics';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { ScoreButton } from '@/components/exercises/bull-rounds-scorer';
import { Icon } from '@/components/icon';
import { Card, ProgressBar, Row, StatTile, Text, tap } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { replaySequence, targetLabel } from '@/lib/scoring';
import type { SequenceThrow, TargetSequenceExercise } from '@/lib/types';

const DARTS_PER_VISIT = 3;

/** Around the clock: hit the targets in order; a miss stays on the same target. */
export function TargetSequenceScorer({
  exercise,
  throws,
  onChange,
}: {
  exercise: TargetSequenceExercise;
  throws: SequenceThrow[];
  onChange: (throws: SequenceThrow[]) => void;
}) {
  const { config } = exercise;
  const progress = replaySequence(throws, config);
  const target = config.targets[progress.index];
  const overLimit = config.maxMisses !== undefined && progress.misses > config.maxMisses;
  const visit = Math.floor(throws.length / DARTS_PER_VISIT) + 1;
  const dartInVisit = (throws.length % DARTS_PER_VISIT) + 1;

  function record(hit: boolean) {
    if (target === undefined) return;
    onChange([...throws, { target, hit }]);
    if (Platform.OS === 'web') return;
    const finishing = hit && progress.index === config.targets.length - 1;
    void (finishing
      ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      : Haptics.impactAsync(hit ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light));
  }

  function undo() {
    if (!throws.length) return;
    tap();
    onChange(throws.slice(0, -1));
  }

  return (
    <View style={styles.container}>
      <Card style={styles.targetCard}>
        <Row style={styles.spaceBetween}>
          <Text variant="label">
            {progress.completed ? `${progress.dartsThrown} сумаар дууслаа` : `Ээлж ${visit} · Сум ${dartInVisit}/${DARTS_PER_VISIT}`}
          </Text>
          <Pressable onPress={undo} disabled={!throws.length} hitSlop={12} style={styles.undo}>
            <Icon name="undo" size={18} color={throws.length ? Colors.textMuted : Colors.textFaint} />
            <Text variant="label" color={throws.length ? Colors.textMuted : Colors.textFaint}>
              Буцаах
            </Text>
          </Pressable>
        </Row>
        {progress.completed ? (
          <View style={styles.center}>
            <Icon name="trophy" size={56} color={progress.goalMet ? Colors.primary : Colors.textMuted} />
            <Text variant="heading" color={progress.goalMet ? Colors.hit : Colors.text}>
              {progress.goalMet ? 'Зорилго биеллээ!' : 'Дууслаа'}
            </Text>
          </View>
        ) : (
          <View style={styles.center}>
            <Text variant="caption">{config.ring === 'double' ? 'Double' : 'Сектор'}</Text>
            <Text variant="display" color={Colors.primary}>
              {targetLabel(target!, config.ring)}
            </Text>
          </View>
        )}
        <ProgressBar value={progress.index / config.targets.length} />
      </Card>

      <Row gap={Spacing.sm}>
        <StatTile label="Оносон" value={`${progress.index} / ${config.targets.length}`} />
        <StatTile
          label="Алдсан"
          value={config.maxMisses !== undefined ? `${progress.misses} / ${config.maxMisses}` : String(progress.misses)}
          color={overLimit ? Colors.miss : Colors.text}
          hint={config.maxMisses !== undefined ? 'дээд хязгаар' : undefined}
        />
        <StatTile label="Шидсэн сум" value={String(progress.dartsThrown)} />
      </Row>

      <Row gap={Spacing.sm}>
        <ScoreButton label="Алдсан" color={Colors.miss} onPress={() => record(false)} disabled={progress.completed} />
        <ScoreButton label="Оносон" color={Colors.hit} onPress={() => record(true)} disabled={progress.completed} />
      </Row>

      <Card style={styles.gridCard}>
        <Text variant="label">Явц ба алдсан тоо</Text>
        <View style={styles.grid}>
          {config.targets.map((t, i) => {
            const done = i < progress.index;
            const isCurrent = i === progress.index;
            const misses = progress.missesByTarget[t] ?? 0;
            return (
              <View
                key={`${t}-${i}`}
                style={[styles.chip, done && styles.chipDone, isCurrent && styles.chipCurrent]}>
                <Text variant="subheading" color={done ? Colors.hit : isCurrent ? Colors.primary : Colors.textFaint}>
                  {targetLabel(t, config.ring)}
                </Text>
                <Text variant="caption" color={misses ? Colors.miss : Colors.textFaint}>
                  {misses ? `−${misses}` : ' '}
                </Text>
              </View>
            );
          })}
        </View>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.md },
  spaceBetween: { justifyContent: 'space-between' },
  undo: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  targetCard: { gap: Spacing.md },
  center: { alignItems: 'center', minHeight: 110, justifyContent: 'center' },
  gridCard: { gap: Spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    width: '18.4%',
    paddingVertical: 6,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceAlt,
    alignItems: 'center',
  },
  chipDone: { borderColor: Colors.hit, backgroundColor: Colors.hitSoft },
  chipCurrent: { borderColor: Colors.primary, borderWidth: 2 },
});
