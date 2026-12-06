import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Card, Pill, Row, Text } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { formatClock, formatPercent } from '@/lib/format';
import { hitRate, replaySequence, replayVisits, targetLabel } from '@/lib/scoring';
import type { Exercise, SequenceThrow, SessionResult, VisitSequenceExercise } from '@/lib/types';

/** One exercise of a finished session, laid out like the paper training sheet. */
export function ResultCard({
  result,
  exercise,
  titleOf,
}: {
  result: SessionResult;
  exercise?: Exercise;
  titleOf: (exerciseId: string) => string;
}) {
  const title = exercise?.title ?? result.exerciseId;

  if (result.kind === 'routine') {
    return (
      <Card style={styles.compact}>
        <Row gap={Spacing.md}>
          <Icon
            name={result.details.completed ? 'checkCircle' : 'cancel'}
            size={20}
            color={result.details.completed ? Colors.hit : Colors.textFaint}
          />
          <Text variant="body" style={styles.flex}>
            {title}
          </Text>
          {result.durationSec ? <Text variant="caption">{formatClock(result.durationSec)}</Text> : null}
        </Row>
      </Card>
    );
  }

  if (result.kind === 'reflection') {
    return (
      <Card>
        <Row gap={Spacing.sm}>
          <Icon name="note" size={20} color={Colors.primary} />
          <Text variant="subheading">{title}</Text>
        </Row>
        {result.details.focusExerciseId ? (
          <Text variant="body">
            <Text variant="body" color={Colors.textMuted}>
              Анхаарах:{' '}
            </Text>
            {titleOf(result.details.focusExerciseId)}
          </Text>
        ) : null}
        <Text variant="body" color={result.details.note ? Colors.text : Colors.textMuted}>
          {result.details.note || 'Тэмдэглэл бичээгүй.'}
        </Text>
      </Card>
    );
  }

  return (
    <Card>
      <Row style={styles.spaceBetween}>
        <Text variant="subheading" style={styles.flex}>
          {title}
        </Text>
        {result.goalMet ? (
          <Pill label="Зорилго ✓" color={Colors.hit} bg={Colors.hitSoft} />
        ) : (
          <Pill label={result.completed ? 'Дууссан' : 'Дуусаагүй'} />
        )}
      </Row>
      <Row gap={Spacing.lg}>
        <Metric label="Оносон" value={`${result.hits}/${result.dartsThrown}`} />
        <Metric label="Алдсан" value={String(result.misses)} color={Colors.miss} />
        <Metric label="Хувь" value={formatPercent(hitRate(result))} />
        {result.durationSec ? <Metric label="Хугацаа" value={formatClock(result.durationSec)} /> : null}
      </Row>

      {result.kind === 'bull_rounds' ? (
        <View style={styles.grid}>
          {result.details.rounds.map((round, i) => {
            const hits = round.filter((d) => d !== 'miss').length;
            return (
              <View key={i} style={[styles.cell, styles.roundCell, hits > 0 && styles.cellDone]}>
                <Text variant="caption">{i + 1}</Text>
                <Text variant="label" color={hits > 0 ? Colors.hit : Colors.textFaint}>
                  {hits}/{round.length}
                </Text>
              </View>
            );
          })}
        </View>
      ) : null}

      {result.kind === 'target_sequence' && exercise?.kind === 'target_sequence' ? (
        <SequenceGrid throws={result.details.throws} exercise={exercise} />
      ) : null}

      {result.kind === 'visit_sequence' && exercise?.kind === 'visit_sequence' ? (
        <VisitSummary missLimit={result.details.missLimit} throws={result.details.throws} exercise={exercise} />
      ) : null}
    </Card>
  );
}

function SequenceGrid({
  throws,
  exercise,
}: {
  throws: SequenceThrow[];
  exercise: Extract<Exercise, { kind: 'target_sequence' }>;
}) {
  const progress = replaySequence(throws, exercise.config);
  const { targets, ring } = exercise.config;
  return <TargetGrid targets={targets} ring={ring} cleared={progress.index} missesByTarget={progress.missesByTarget} />;
}

function VisitSummary({
  missLimit,
  throws,
  exercise,
}: {
  missLimit: number;
  throws: SequenceThrow[];
  exercise: VisitSequenceExercise;
}) {
  const progress = replayVisits(throws, exercise.config, missLimit);
  const { targets, ring } = exercise.config;
  return (
    <>
      <Row gap={Spacing.lg}>
        <Metric label="Шилдэг явц" value={`${progress.bestIndex}/${targets.length}`} />
        <Metric label="Дахин эхэлсэн" value={String(progress.restarts)} />
        <Metric label="Алдах лимит" value={String(missLimit)} />
      </Row>
      <TargetGrid targets={targets} ring={ring} cleared={progress.bestIndex} missesByTarget={progress.missesByTarget} />
    </>
  );
}

/** The targets in order: the first `cleared` in green, misses per target underneath. */
function TargetGrid({
  targets,
  ring,
  cleared,
  missesByTarget,
}: {
  targets: number[];
  ring: VisitSequenceExercise['config']['ring'];
  cleared: number;
  missesByTarget: Record<number, number>;
}) {
  return (
    <View style={styles.grid}>
      {targets.map((t, i) => {
        const done = i < cleared;
        const misses = missesByTarget[t] ?? 0;
        return (
          <View key={`${t}-${i}`} style={[styles.cell, styles.targetCell, done && styles.cellDone]}>
            <Text variant="label" color={done ? Colors.hit : Colors.textFaint}>
              {targetLabel(t, ring)}
            </Text>
            <Text variant="caption" color={misses ? Colors.miss : Colors.textFaint}>
              {misses ? `−${misses}` : ' '}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

function Metric({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View>
      <Text variant="caption">{label}</Text>
      <Text variant="subheading" color={color} style={styles.tabular}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  compact: { paddingVertical: Spacing.md },
  spaceBetween: { justifyContent: 'space-between', gap: Spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  cell: {
    paddingVertical: 5,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceAlt,
    alignItems: 'center',
  },
  roundCell: { width: 46 },
  targetCell: { width: '18.4%' },
  cellDone: { borderColor: Colors.hit },
  tabular: { fontVariant: ['tabular-nums'] },
});
