import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Card, Pill, Row, Text } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { formatClock, formatPercent } from '@/lib/format';
import { replayCheckout } from '@/lib/checkout';
import { hitRate, replaySequence, replayVisits, targetLabel } from '@/lib/scoring';
import { doubleAttempts, replaySetupDoubles } from '@/lib/setup-doubles';
import type {
  CheckoutExercise,
  Exercise,
  SequenceThrow,
  SessionResult,
  SetupDart,
  VisitSequenceExercise,
} from '@/lib/types';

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

  if (result.kind === 'setup_doubles') {
    return (
      <Card>
        <Row style={styles.spaceBetween}>
          <Text variant="subheading" style={styles.flex}>
            {title}
          </Text>
          {result.goalMet ? (
            <Pill label="Зорилго ✓" color={Colors.hit} bg={Colors.hitSoft} />
          ) : (
            <Pill label="Дуусаагүй" />
          )}
        </Row>
        <SetupDoublesSummary
          darts={result.details.darts}
          targets={result.details.targets}
          durationSec={result.durationSec}
        />
      </Card>
    );
  }

  if (result.kind === 'checkout' && exercise?.kind === 'checkout') {
    return (
      <Card>
        <Row style={styles.spaceBetween}>
          <Text variant="subheading" style={styles.flex}>
            {title}
          </Text>
          {result.goalMet ? (
            <Pill label="Зорилго ✓" color={Colors.hit} bg={Colors.hitSoft} />
          ) : (
            <Pill label="Дуусаагүй" />
          )}
        </Row>
        <CheckoutSummary
          visits={result.details.visits}
          finish={result.details.finish}
          exercise={exercise}
          durationSec={result.durationSec}
        />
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

/** Totals finished out of the run picked, the darts each finish took and the visits it needed. */
function CheckoutSummary({
  visits,
  finish,
  exercise,
  durationSec,
}: {
  visits: number[];
  finish: number;
  exercise: CheckoutExercise;
  durationSec?: number;
}) {
  const progress = replayCheckout(visits, exercise.config, finish);
  const reached = progress.targets.slice(0, progress.index + (progress.completed ? 0 : 1));
  const byDarts = Object.entries(progress.byDarts).sort(([a], [b]) => Number(a) - Number(b));
  const avgDarts = progress.hits
    ? byDarts.reduce((n, [d, count]) => n + Number(d) * count, 0) / progress.hits
    : null;
  return (
    <>
      <Row gap={Spacing.lg} style={styles.wrap}>
        <Metric label="Дуусгасан" value={`${progress.hits}/${progress.targets.length}`} />
        <Metric label="Оролдлого" value={String(progress.visits)} />
        <Metric label="Амжилт" value={formatPercent(progress.visits ? progress.hits / progress.visits : null)} />
        <Metric label="Дундаж сум" value={avgDarts == null ? '—' : avgDarts.toFixed(1)} />
        {durationSec ? <Metric label="Хугацаа" value={formatClock(durationSec)} /> : null}
      </Row>
      {byDarts.length ? (
        <Text variant="body" color={Colors.textMuted}>
          {byDarts.map(([d, count]) => `${d} сумаар: ${count}`).join(' · ')}
        </Text>
      ) : null}
      <Text variant="caption">
        {progress.targets[0]}-ээс {finish} хүртэл · хэдэн сумаар, хэдэн оролдлогоор
      </Text>
      <View style={styles.grid}>
        {reached.map((t, i) => {
          const done = i < progress.index;
          const tally = progress.tally[t];
          const count = tally?.visits ?? 0;
          return (
            <View key={t} style={[styles.cell, styles.targetCell, done ? styles.cellDone : styles.cellOpen]}>
              <Text variant="label" color={done ? Colors.hit : Colors.miss}>
                {t}
              </Text>
              <Text variant="caption" color={count > 1 || !done ? Colors.miss : Colors.textFaint}>
                {done ? `${tally!.checkoutDarts}с${count > 1 ? ` ×${count}` : ''}` : count ? `×${count}` : ' '}
              </Text>
            </View>
          );
        })}
      </View>
    </>
  );
}

/** Doubles hit out of those picked, the share of setups that made 80, and each double's record. */
function SetupDoublesSummary({
  darts,
  targets,
  durationSec,
}: {
  darts: SetupDart[];
  targets: number[];
  durationSec?: number;
}) {
  const progress = replaySetupDoubles(darts, targets);
  const doubles = doubleAttempts(progress);
  const pct = (part: number, whole: number) => formatPercent(whole ? part / whole : null);
  return (
    <>
      <Row gap={Spacing.lg} style={styles.wrap}>
        <Metric label="Давсан" value={`${progress.index}/${targets.length}`} />
        <Metric label="Оролдлого" value={String(progress.visits)} />
        <Metric label="80 авсан" value={pct(progress.setups, progress.setupVisits)} />
        <Metric label="Зах онолт" value={pct(doubles.hits, doubles.attempts)} />
        <Metric label="T20" value={pct(progress.trebles, progress.setupDarts)} />
        {durationSec ? <Metric label="Хугацаа" value={formatClock(durationSec)} /> : null}
      </Row>
      <Text variant="caption">
        80: {progress.setups}/{progress.setupVisits} · зах: {doubles.hits}/{doubles.attempts} · оносон/шидсэн
      </Text>
      <View style={styles.grid}>
        {targets.map((t, i) => {
          const done = i < progress.index;
          const tally = progress.tally[t];
          return (
            <View key={t} style={[styles.cell, styles.targetCell, done && styles.cellDone]}>
              <Text variant="label" color={done ? Colors.hit : Colors.textFaint}>
                D{t}
              </Text>
              <Text variant="caption" color={tally && tally.attempts > tally.hits ? Colors.miss : Colors.textFaint}>
                {tally ? `${tally.hits}/${tally.attempts}` : ' '}
              </Text>
            </View>
          );
        })}
      </View>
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
  cellOpen: { borderColor: Colors.miss },
  wrap: { flexWrap: 'wrap', rowGap: Spacing.sm },
  tabular: { fontVariant: ['tabular-nums'] },
});
