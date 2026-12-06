import { StyleSheet, View } from 'react-native';

import { BarChart } from '@/components/bar-chart';
import { Card, Row, Screen, SectionTitle, StatTile, Text } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { formatDuration, formatPercent, formatShortDate } from '@/lib/format';
import { computeStreak, exerciseTrend, totalTrainingSec, visitTrend, type ExerciseTrend } from '@/lib/stats';
import type { BullRoundsExercise, LocalSession, TargetSequenceExercise, VisitSequenceExercise } from '@/lib/types';
import { allExercises, useProgram } from '@/state/program';
import { useSessions } from '@/state/sessions';

export default function StatsScreen() {
  const program = useProgram();
  const { sessions } = useSessions();
  const exercises = allExercises(program);
  const totalDarts = sessions.reduce((n, s) => n + s.results.reduce((m, r) => m + r.dartsThrown, 0), 0);

  return (
    <Screen>
      <View style={styles.header}>
        <Text variant="title">Статистик</Text>
        <Text variant="caption">Энэ утсан дээрх бэлтгэлүүдээр тооцов</Text>
      </View>

      <Row gap={Spacing.sm}>
        <StatTile label="Бэлтгэл" value={String(sessions.length)} />
        <StatTile label="Цуврал" value={`${computeStreak(sessions)} өдөр`} />
      </Row>
      <Row gap={Spacing.sm}>
        <StatTile label="Нийт сум" value={String(totalDarts)} />
        <StatTile label="Нийт хугацаа" value={formatDuration(totalTrainingSec(sessions))} />
      </Row>

      {exercises.map((exercise) => {
        if (exercise.kind === 'bull_rounds') {
          return <BullStats key={exercise.id} exercise={exercise} trend={exerciseTrend(sessions, exercise.id, exercise.kind)} />;
        }
        if (exercise.kind === 'target_sequence') {
          return (
            <SequenceStats key={exercise.id} exercise={exercise} trend={exerciseTrend(sessions, exercise.id, exercise.kind)} />
          );
        }
        if (exercise.kind === 'visit_sequence') {
          return <VisitStats key={exercise.id} exercise={exercise} sessions={sessions} />;
        }
        return null;
      })}
    </Screen>
  );
}

function BullStats({ exercise, trend }: { exercise: BullRoundsExercise; trend: ExerciseTrend }) {
  const darts = exercise.config.rounds * exercise.config.dartsPerRound;
  return (
    <View style={styles.section}>
      <SectionTitle title={exercise.title} />
      <Card>
        <Row gap={Spacing.sm}>
          <Mini label="Дундаж" value={formatPercent(trend.totalDarts ? trend.totalHits / trend.totalDarts : null)} />
          <Mini label="Шилдэг" value={formatPercent(trend.bestHitRate)} />
          <Mini label="Зорилго" value={`${trend.goalMetCount}/${trend.attempts}`} />
        </Row>
        <Text variant="caption">Оносон сум (бэлтгэл бүрээр), {darts} сумаас</Text>
        <BarChart
          goal={exercise.config.goalHits}
          max={darts / 2}
          bars={trend.recent.map((p) => ({
            key: p.sessionId,
            value: p.hits,
            label: formatShortDate(p.date),
            detail: `${formatShortDate(p.date)} · ${p.hits}/${p.dartsThrown} оносон`,
            goalMet: p.goalMet,
          }))}
        />
      </Card>
    </View>
  );
}

function SequenceStats({ exercise, trend }: { exercise: TargetSequenceExercise; trend: ExerciseTrend }) {
  const { maxMisses } = exercise.config;
  return (
    <View style={styles.section}>
      <SectionTitle title={exercise.title} />
      <Card>
        <Row gap={Spacing.sm}>
          <Mini label="Дуусгасан" value={`${trend.completedCount}/${trend.attempts}`} />
          <Mini label="Хамгийн бага алдаа" value={trend.fewestMisses == null ? '—' : String(trend.fewestMisses)} />
          <Mini label="Хамгийн цөөн сум" value={trend.fewestDarts == null ? '—' : String(trend.fewestDarts)} />
        </Row>
        <Text variant="caption">
          Алдсан сум (бэлтгэл бүрээр){maxMisses !== undefined ? `, зорилго ≤ ${maxMisses}` : ''} · бага байх тусам сайн
        </Text>
        <BarChart
          goal={maxMisses}
          bars={trend.recent.map((p) => ({
            key: p.sessionId,
            value: p.misses,
            label: formatShortDate(p.date),
            detail: `${formatShortDate(p.date)} · ${p.misses} алдсан, ${p.dartsThrown} сум${p.completed ? '' : ' (дуусаагүй)'}`,
            goalMet: p.goalMet,
          }))}
        />
      </Card>
    </View>
  );
}

function VisitStats({ exercise, sessions }: { exercise: VisitSequenceExercise; sessions: LocalSession[] }) {
  const trend = exerciseTrend(sessions, exercise.id, exercise.kind);
  const points = visitTrend(sessions, exercise);
  const total = exercise.config.targets.length;
  const best = points.length ? Math.max(...points.map((p) => p.bestIndex)) : null;
  return (
    <View style={styles.section}>
      <SectionTitle title={exercise.title} />
      <Card>
        <Row gap={Spacing.sm}>
          <Mini label="Дуусгасан" value={`${trend.completedCount}/${trend.attempts}`} />
          <Mini label="Шилдэг явц" value={best == null ? '—' : `${best}/${total}`} />
          <Mini label="Дундаж хувь" value={formatPercent(trend.totalDarts ? trend.totalHits / trend.totalDarts : null)} />
        </Row>
        <Text variant="caption">Давсан сектор (бэлтгэл бүрээр), {total} бол дууссан</Text>
        <BarChart
          goal={total}
          max={total}
          bars={points.map((p) => ({
            key: p.sessionId,
            value: p.bestIndex,
            label: formatShortDate(p.date),
            detail: `${formatShortDate(p.date)} · ${p.bestIndex}/${total} сектор, ${p.restarts} удаа дахин эхэлсэн`,
            goalMet: p.completed,
          }))}
        />
      </Card>
    </View>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.mini}>
      <Text variant="caption" numberOfLines={2}>
        {label}
      </Text>
      <Text variant="subheading">{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: Spacing.xs, marginTop: Spacing.sm },
  section: { gap: Spacing.sm },
  mini: { flex: 1, backgroundColor: Colors.surfaceAlt, borderRadius: 8, padding: Spacing.sm },
});
