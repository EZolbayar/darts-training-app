import { StyleSheet, View } from 'react-native';

import { BarChart } from '@/components/bar-chart';
import { Card, Row, Screen, SectionTitle, StatTile, Text } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { formatDuration, formatPercent, formatShortDate } from '@/lib/format';
import { targetLabel } from '@/lib/scoring';
import {
  checkoutStats,
  computeStreak,
  exerciseTrend,
  hardestTotals,
  sectorStats,
  setupDoublesStats,
  totalStats,
  totalTrainingSec,
  visitTrend,
  weakestSectors,
  type ExerciseTrend,
  type SectorStat,
} from '@/lib/stats';
import type {
  BullRoundsExercise,
  CheckoutExercise,
  LocalSession,
  SetupDoublesExercise,
  TargetSequenceExercise,
  VisitSequenceExercise,
} from '@/lib/types';
import { allExercises, usePrograms } from '@/state/program';
import { useSessions } from '@/state/sessions';

export default function StatsScreen() {
  const programs = usePrograms();
  const { sessions } = useSessions();
  const exercises = programs.flatMap(allExercises);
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
            <SequenceStats
              key={exercise.id}
              exercise={exercise}
              sessions={sessions}
              trend={exerciseTrend(sessions, exercise.id, exercise.kind)}
            />
          );
        }
        if (exercise.kind === 'visit_sequence') {
          return <VisitStats key={exercise.id} exercise={exercise} sessions={sessions} />;
        }
        if (exercise.kind === 'setup_doubles') {
          return <SetupDoublesStats key={exercise.id} exercise={exercise} sessions={sessions} />;
        }
        if (exercise.kind === 'checkout') {
          return <CheckoutStats key={exercise.id} exercise={exercise} sessions={sessions} />;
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

function SequenceStats({
  exercise,
  sessions,
  trend,
}: {
  exercise: TargetSequenceExercise;
  sessions: LocalSession[];
  trend: ExerciseTrend;
}) {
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
      <SectorStats exercise={exercise} sessions={sessions} />
    </View>
  );
}

/** Every target over all sessions: how often it was hit, and the weakest ones. */
function SectorStats({ exercise, sessions }: { exercise: TargetSequenceExercise; sessions: LocalSession[] }) {
  const stats = sectorStats(sessions, exercise);
  if (!stats.some((s) => s.darts > 0)) return null;
  const weakest = weakestSectors(stats);
  const label = (s: SectorStat) => targetLabel(s.target, exercise.config.ring);
  return (
    <Card>
      <View style={styles.sectorHeader}>
        <Text variant="label">Сектор бүрээр</Text>
        <Text variant="caption">Онох хувь · оносон/шидсэн сум, бүх бэлтгэлээр</Text>
      </View>
      <View style={styles.sectorGrid}>
        {stats.map((s) => (
          <View key={s.target} style={[styles.sectorChip, weakest.includes(s) && styles.sectorChipWeak]}>
            <Text variant="caption" color={Colors.textMuted}>
              {label(s)}
            </Text>
            <Text variant="subheading" color={rateColor(s.hitRate)}>
              {formatPercent(s.hitRate)}
            </Text>
            <Text variant="caption" color={Colors.textFaint}>
              {s.darts ? `${s.hits}/${s.darts}` : ' '}
            </Text>
          </View>
        ))}
      </View>
      {weakest.length ? (
        <View style={styles.weakest}>
          <Text variant="label">Хамгийн сул</Text>
          {weakest.map((s) => (
            <Row key={s.target} style={styles.weakestRow}>
              <Text variant="subheading" color={Colors.miss}>
                {label(s)}
              </Text>
              <Text variant="body" color={Colors.textMuted}>
                {s.darts} сумаас {s.misses} алдсан · {formatPercent(s.hitRate)}
              </Text>
            </Row>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

/** Green from one dart in two, amber from one in four, red below. */
function rateColor(rate: number | null) {
  if (rate == null) return Colors.textFaint;
  return rate >= 0.5 ? Colors.hit : rate >= 0.25 ? Colors.primary : Colors.miss;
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

function CheckoutStats({ exercise, sessions }: { exercise: CheckoutExercise; sessions: LocalSession[] }) {
  const summary = checkoutStats(sessions, exercise);
  const totals = totalStats(summary.tally);
  const hardest = hardestTotals(totals);
  return (
    <View style={styles.section}>
      <SectionTitle title={exercise.title} />
      <Card>
        <Row gap={Spacing.sm}>
          <Mini label="Дуусгасан" value={String(summary.checkouts)} />
          <Mini label="Амжилт" value={formatPercent(summary.visits ? summary.checkouts / summary.visits : null)} />
          <Mini label="Хамгийн өндөр" value={summary.highest == null ? '—' : String(summary.highest)} />
          <Mini
            label="Дундаж сум"
            value={summary.checkouts ? (summary.checkoutDarts / summary.checkouts).toFixed(1) : '—'}
          />
        </Row>
        {Object.keys(summary.byDarts).length ? (
          <Text variant="body" color={Colors.textMuted}>
            {Object.entries(summary.byDarts)
              .sort(([a], [b]) => Number(a) - Number(b))
              .map(([d, count]) => `${d} сумаар: ${count}`)
              .join(' · ')}
          </Text>
        ) : null}
        <Text variant="caption">Дуусгасан тоо (бэлтгэл бүрээр)</Text>
        <BarChart
          bars={summary.points.map((p) => ({
            key: p.sessionId,
            value: p.checkouts,
            label: formatShortDate(p.date),
            detail: `${formatShortDate(p.date)} · ${p.checkouts} дуусгасан, ${p.visits} оролдлого${p.highest ? `, хамгийн өндөр ${p.highest}` : ''}`,
            goalMet: p.completed,
          }))}
        />
      </Card>
      {totals.length ? (
        <Card>
          <View style={styles.sectorHeader}>
            <Text variant="label">Тоо бүрээр</Text>
            <Text variant="caption">Дуусгасан хувь · дуусгасан/оролдлого, бүх бэлтгэлээр</Text>
          </View>
          <View style={styles.sectorGrid}>
            {totals.map((t) => (
              <View key={t.target} style={[styles.sectorChip, hardest.includes(t) && styles.sectorChipWeak]}>
                <Text variant="caption" color={Colors.textMuted}>
                  {t.target}
                </Text>
                <Text variant="subheading" color={rateColor(t.rate)}>
                  {formatPercent(t.rate)}
                </Text>
                <Text variant="caption" color={Colors.textFaint}>
                  {t.checkouts}/{t.visits}
                </Text>
              </View>
            ))}
          </View>
          {hardest.length ? (
            <View style={styles.weakest}>
              <Text variant="label">Хамгийн хэцүү</Text>
              {hardest.map((t) => (
                <Row key={t.target} style={styles.weakestRow}>
                  <Text variant="subheading" color={Colors.miss}>
                    {t.target}
                  </Text>
                  <Text variant="body" color={Colors.textMuted}>
                    {t.visits} оролдлогоос {t.checkouts} дуусгасан · {formatPercent(t.rate)}
                  </Text>
                </Row>
              ))}
            </View>
          ) : null}
        </Card>
      ) : null}
    </View>
  );
}

function SetupDoublesStats({ exercise, sessions }: { exercise: SetupDoublesExercise; sessions: LocalSession[] }) {
  const summary = setupDoublesStats(sessions, exercise);
  const pct = (part: number, whole: number) => formatPercent(whole ? part / whole : null);
  const thrownAt = summary.doubles.filter((d) => d.attempts > 0);
  const weakest = thrownAt
    .filter((d) => d.attempts > d.hits)
    .sort((a, b) => a.rate! - b.rate! || b.attempts - a.attempts)
    .slice(0, 3);
  return (
    <View style={styles.section}>
      <SectionTitle title={exercise.title} />
      <Card>
        <Row gap={Spacing.sm}>
          <Mini label="80 авах" value={pct(summary.setups, summary.setupVisits)} />
          <Mini
            label="Зах онолт"
            value={pct(
              summary.doubles.reduce((n, d) => n + d.hits, 0),
              summary.doubles.reduce((n, d) => n + d.attempts, 0),
            )}
          />
          <Mini label="T20 онолт" value={pct(summary.trebles, summary.setupDarts)} />
          <Mini label="Дуусгасан" value={`${summary.completed}/${summary.sessions}`} />
        </Row>
        <Text variant="caption">Зах онолт %, 80-ын дараа (бэлтгэл бүрээр)</Text>
        <BarChart
          max={100}
          bars={summary.points.map((p) => ({
            key: p.sessionId,
            value: p.doubleAttempts ? Math.round((p.doubleHits / p.doubleAttempts) * 100) : 0,
            label: formatShortDate(p.date),
            detail: `${formatShortDate(p.date)} · зах ${p.doubleHits}/${p.doubleAttempts}, 80 ${p.setups}/${p.setupVisits}, давсан ${p.cleared}/${p.total}`,
            goalMet: p.completed,
          }))}
        />
      </Card>
      {thrownAt.length ? (
        <Card>
          <View style={styles.sectorHeader}>
            <Text variant="label">Зах бүрээр</Text>
            <Text variant="caption">Онох хувь · оносон/шидсэн, 80-ын дараа, бүх бэлтгэлээр</Text>
          </View>
          <View style={styles.sectorGrid}>
            {summary.doubles.map((d) => (
              <View key={d.target} style={[styles.sectorChip, weakest.includes(d) && styles.sectorChipWeak]}>
                <Text variant="caption" color={Colors.textMuted}>
                  D{d.target}
                </Text>
                <Text variant="subheading" color={rateColor(d.rate)}>
                  {formatPercent(d.rate)}
                </Text>
                <Text variant="caption" color={Colors.textFaint}>
                  {d.attempts ? `${d.hits}/${d.attempts}` : ' '}
                </Text>
              </View>
            ))}
          </View>
          {weakest.length ? (
            <View style={styles.weakest}>
              <Text variant="label">Хамгийн сул</Text>
              {weakest.map((d) => (
                <Row key={d.target} style={styles.weakestRow}>
                  <Text variant="subheading" color={Colors.miss}>
                    D{d.target}
                  </Text>
                  <Text variant="body" color={Colors.textMuted}>
                    {d.attempts} сумаас {d.attempts - d.hits} алдсан · {formatPercent(d.rate)}
                  </Text>
                </Row>
              ))}
            </View>
          ) : null}
        </Card>
      ) : null}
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
  sectorHeader: { gap: 2 },
  sectorGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  sectorChip: {
    width: '18.4%',
    paddingVertical: 6,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceAlt,
    alignItems: 'center',
  },
  sectorChipWeak: { borderColor: Colors.miss, backgroundColor: Colors.missSoft },
  weakest: { gap: Spacing.xs },
  weakestRow: { gap: Spacing.sm, alignItems: 'baseline' },
});
