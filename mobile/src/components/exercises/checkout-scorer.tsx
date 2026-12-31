import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { ScoreButton } from '@/components/exercises/bull-rounds-scorer';
import { StepButton } from '@/components/exercises/visit-sequence-scorer';
import { Icon } from '@/components/icon';
import { Card, ProgressBar, Row, StatTile, Text, tap } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import {
  checkoutTargets,
  dartLabel,
  fewestCheckoutDarts,
  isBogey,
  replayCheckout,
  suggestCheckout,
  type CheckoutProgress,
} from '@/lib/checkout';
import { formatPercent } from '@/lib/format';
import type { CheckoutExercise } from '@/lib/types';
import { rememberCheckoutFinish } from '@/state/training';

type Details = { finish: number; visits: number[] };

const QUICK_FINISHES = [70, 80, 100, 121, 150, 170];

/**
 * Checkouts from 61, a visit at a time: each visit is marked missed or finished, and a finish
 * says how many darts it took. A finish moves on to the next total; a miss repeats it.
 */
export function CheckoutScorer({
  exercise,
  finish,
  visits,
  locked = false,
  onChange,
}: {
  exercise: CheckoutExercise;
  finish: number;
  visits: number[];
  /** The total is fixed (a challenge): no picker. */
  locked?: boolean;
  onChange: (details: Details) => void;
}) {
  const { config } = exercise;
  const [choosing, setChoosing] = useState(false);
  const progress = replayCheckout(visits, config, finish);
  const { targets, index, completed } = progress;
  const target = targets[index];
  const attemptsHere = target === undefined ? 0 : (progress.tally[target]?.visits ?? 0);
  // Darts a finish of this total can have taken: 61 to 110 two or three, the rest three.
  const dartOptions =
    target === undefined
      ? []
      : Array.from({ length: config.dartsPerVisit }, (_, i) => i + 1).filter((n) => n >= fewestCheckoutDarts(target));

  function record(darts: number) {
    if (completed) return;
    setChoosing(false);
    onChange({ finish, visits: [...visits, darts] });
    if (Platform.OS === 'web') return;
    void Haptics.notificationAsync(
      darts > 0 ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning,
    );
  }

  function finished() {
    // One way to finish it (three darts from 111 up): nothing to ask.
    if (dartOptions.length === 1) return record(dartOptions[0]);
    tap();
    setChoosing(true);
  }

  function undo() {
    if (!visits.length) return;
    tap();
    setChoosing(false);
    onChange({ finish, visits: visits.slice(0, -1) });
  }

  function setFinish(value: number) {
    tap();
    rememberCheckoutFinish(exercise.id, value);
    onChange({ finish: value, visits });
  }

  const suggestion = target === undefined ? null : suggestCheckout(target, config.dartsPerVisit);
  const avgDarts = progress.hits
    ? Object.entries(progress.byDarts).reduce((n, [d, count]) => n + Number(d) * count, 0) / progress.hits
    : null;

  return (
    <View style={styles.container}>
      {visits.length === 0 && !locked ? <FinishPicker exercise={exercise} value={finish} onChange={setFinish} /> : null}

      <Card style={styles.targetCard}>
        <Row style={styles.spaceBetween}>
          <Text variant="label">
            {completed
              ? `${progress.visits} оролдлогоор дууслаа`
              : `Тоо ${index + 1}/${targets.length} · ${attemptsHere + 1}-р оролдлого`}
          </Text>
          <Pressable onPress={undo} disabled={!visits.length} hitSlop={12} style={styles.undo}>
            <Icon name="undo" size={18} color={visits.length ? Colors.textMuted : Colors.textFaint} />
            <Text variant="label" color={visits.length ? Colors.textMuted : Colors.textFaint}>
              Буцаах
            </Text>
          </Pressable>
        </Row>

        {completed ? (
          <View style={styles.center}>
            <Icon name="trophy" size={56} color={Colors.primary} />
            <Text variant="heading" color={Colors.hit}>
              {targets[0]}-ээс {targets[targets.length - 1]} хүртэл бүгдийг дуусгалаа!
            </Text>
          </View>
        ) : (
          <View style={styles.center}>
            <Text variant="caption">Дуусгах тоо</Text>
            <Text variant="display" color={Colors.primary}>
              {target}
            </Text>
            <Text variant="label" color={Colors.text}>
              {suggestion ? `Санал: ${suggestion.map(dartLabel).join(' · ')}` : ' '}
            </Text>
          </View>
        )}

        <VisitFeedback progress={progress} />
        <ProgressBar value={index / targets.length} />
      </Card>

      <Row gap={Spacing.sm}>
        <StatTile label="Дуусгасан" value={`${progress.hits}/${targets.length}`} />
        <StatTile label="Оролдлого" value={String(progress.visits)} />
        <StatTile label="Амжилт" value={formatPercent(progress.visits ? progress.hits / progress.visits : null)} />
        <StatTile label="Дундаж сум" value={avgDarts == null ? '—' : avgDarts.toFixed(1)} hint="нэг гараанд" />
      </Row>

      <View style={styles.actions}>
        <Row style={styles.spaceBetween}>
          <Text variant="label" color={choosing ? Colors.text : Colors.textMuted}>
            {choosing ? `${target}-ийг хэдэн сумаар дуусгасан бэ?` : 'Энэ оролдлого'}
          </Text>
          {choosing ? (
            <Pressable onPress={() => setChoosing(false)} hitSlop={12}>
              <Text variant="label" color={Colors.textMuted}>
                Болих
              </Text>
            </Pressable>
          ) : null}
        </Row>
        {choosing ? (
          <Row gap={Spacing.sm}>
            {dartOptions.map((n) => (
              <ScoreButton key={n} label={String(n)} sub="сумаар" color={Colors.hit} onPress={() => record(n)} />
            ))}
          </Row>
        ) : (
          <Row gap={Spacing.sm}>
            <ScoreButton label="Алдсан" color={Colors.miss} onPress={() => record(0)} disabled={completed} />
            <ScoreButton label="Дуусгасан" color={Colors.hit} onPress={finished} disabled={completed} />
          </Row>
        )}
      </View>

      <ProgressGrid progress={progress} />
    </View>
  );
}

/**
 * What the last visit did: a finish and its darts, or a total to throw again. The row keeps
 * its height while empty, so the buttons below stay put from visit to visit.
 */
function VisitFeedback({ progress }: { progress: CheckoutProgress }) {
  const last = progress.lastVisit;
  if (progress.completed) return null;
  if (!last) return <View style={styles.feedback} />;
  const done = last.darts > 0;
  return (
    <View style={[styles.feedback, { backgroundColor: done ? Colors.hitSoft : Colors.surfaceAlt }]}>
      <Icon name={done ? 'checkCircle' : 'replay'} size={18} color={done ? Colors.hit : Colors.textMuted} />
      <Text variant="label" color={done ? Colors.hit : Colors.text} style={styles.flex}>
        {done
          ? `${last.target} — ${last.darts} сумаар дууслаа, дараагийнх ${progress.targets[progress.index]}`
          : `${last.target} — алдсан, дахин шиднэ`}
      </Text>
    </View>
  );
}

/** Totals reached so far: finished ones in green with the darts the finish took. */
function ProgressGrid({ progress }: { progress: CheckoutProgress }) {
  if (progress.visits === 0) return null;
  const shown = progress.targets.slice(0, progress.index + (progress.completed ? 0 : 1));
  return (
    <Card style={styles.gridCard}>
      <Text variant="label">Явц · хэдэн сумаар, хэдэн оролдлогоор</Text>
      <View style={styles.grid}>
        {shown.map((t, i) => {
          const done = i < progress.index;
          const tally = progress.tally[t];
          const visits = tally?.visits ?? 0;
          return (
            <View key={t} style={[styles.chip, done ? styles.chipDone : styles.chipCurrent]}>
              <Text variant="subheading" color={done ? Colors.hit : Colors.primary}>
                {t}
              </Text>
              <Text variant="caption" color={visits > 1 ? Colors.miss : Colors.textFaint}>
                {done ? `${tally!.checkoutDarts}с${visits > 1 ? ` ×${visits}` : ''}` : visits ? `×${visits}` : ' '}
              </Text>
            </View>
          );
        })}
      </View>
    </Card>
  );
}

/** The last total of the run, picked before the first visit; bogey numbers are stepped over. */
export function FinishPicker({
  exercise,
  value,
  onChange,
  footnote = true,
}: {
  exercise: CheckoutExercise;
  value: number;
  onChange: (value: number) => void;
  /** Says the total is fixed once the run starts. */
  footnote?: boolean;
}) {
  const { start, finish: bounds } = exercise.config;
  const step = (from: number, by: number) => {
    let next = from + by;
    while (isBogey(next)) next += by;
    return Math.min(bounds.max, Math.max(bounds.min, next));
  };
  const count = checkoutTargets(start, value).length;
  return (
    <Card style={styles.finishCard}>
      <Row style={styles.spaceBetween}>
        <View style={styles.flex}>
          <Text variant="subheading">Хэд хүртэл?</Text>
          <Text variant="caption">
            {start}-ээс {value} хүртэл · {count} тоо
          </Text>
        </View>
        <Row gap={Spacing.md}>
          <StepButton icon="minus" label="Багасгах" disabled={value <= bounds.min} onPress={() => onChange(step(value, -1))} />
          <Text variant="heading" style={styles.finishValue}>
            {value}
          </Text>
          <StepButton icon="plus" label="Нэмэх" disabled={value >= bounds.max} onPress={() => onChange(step(value, 1))} />
        </Row>
      </Row>
      <View style={styles.quick}>
        {QUICK_FINISHES.filter((n) => n >= bounds.min && n <= bounds.max).map((n) => (
          <Pressable
            key={n}
            accessibilityRole="button"
            onPress={() => onChange(n)}
            style={[styles.quickChip, n === value && styles.quickChipSelected]}>
            <Text variant="label" color={n === value ? Colors.primaryText : Colors.text}>
              {n}
            </Text>
          </Pressable>
        ))}
      </View>
      {footnote ? (
        <Text variant="caption" color={Colors.textFaint}>
          Эхний оролдлогын дараа өөрчлөхгүй.
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.md },
  flex: { flex: 1 },
  spaceBetween: { justifyContent: 'space-between' },
  undo: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  targetCard: { gap: Spacing.md },
  center: { alignItems: 'center', minHeight: 110, justifyContent: 'center', gap: Spacing.xs },
  feedback: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
  },
  actions: { gap: Spacing.sm },
  gridCard: { gap: Spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    width: '15.5%',
    paddingVertical: 6,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceAlt,
    alignItems: 'center',
  },
  chipDone: { borderColor: Colors.hit, backgroundColor: Colors.hitSoft },
  chipCurrent: { borderColor: Colors.primary, borderWidth: 2 },
  finishCard: { gap: Spacing.sm, borderColor: Colors.primary },
  finishValue: { minWidth: 40, textAlign: 'center', fontVariant: ['tabular-nums'] },
  quick: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  quickChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceAlt,
  },
  quickChipSelected: { backgroundColor: Colors.primary, borderColor: Colors.primary },
});
