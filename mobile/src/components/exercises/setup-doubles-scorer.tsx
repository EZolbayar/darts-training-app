import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { ScoreButton } from '@/components/exercises/bull-rounds-scorer';
import { Icon } from '@/components/icon';
import { Card, ProgressBar, Row, StatTile, Text, tap } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { formatPercent } from '@/lib/format';
import { doubleAttempts, replaySetupDoubles, setupLabel, type SetupDoublesProgress } from '@/lib/setup-doubles';
import type { SetupDart, SetupDoublesExercise } from '@/lib/types';
import { rememberDoubleTargets } from '@/state/training';

type Details = { targets: number[]; darts: SetupDart[] };

const ALL_DOUBLES = Array.from({ length: 20 }, (_, i) => i + 1);
const rate = (part: number, whole: number) => (whole ? part / whole : null);

/**
 * Doubles after 80: each visit, the first two darts are marked treble 20, 20 or other. When
 * they make 80 the third goes at the double in play and is marked hit or missed; a hit moves on.
 */
export function SetupDoublesScorer({
  exercise,
  targets,
  darts,
  locked = false,
  onChange,
}: {
  exercise: SetupDoublesExercise;
  targets: number[];
  darts: SetupDart[];
  /** The doubles are fixed (a challenge): no picker. */
  locked?: boolean;
  onChange: (details: Details) => void;
}) {
  const progress = replaySetupDoubles(darts, targets);
  const { index, completed, atDouble, visit } = progress;
  const target = targets[index];
  const doubles = doubleAttempts(progress);
  const disabled = completed || target === undefined;
  // Between visits the slots keep showing the last one, so its third dart can be read.
  const shown = visit.length ? visit : (progress.lastVisit?.darts ?? []);

  function record(dart: SetupDart) {
    if (disabled) return;
    const next = [...darts, dart];
    onChange({ targets, darts: next });
    if (Platform.OS === 'web') return;
    const after = replaySetupDoubles(next, targets);
    if (after.lastVisit && !after.visit.length) {
      void Haptics.notificationAsync(
        after.lastVisit.outcome === 'hit'
          ? Haptics.NotificationFeedbackType.Success
          : Haptics.NotificationFeedbackType.Warning,
      );
    } else {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  }

  function undo() {
    if (!darts.length) return;
    tap();
    onChange({ targets, darts: darts.slice(0, -1) });
  }

  function setTargets(next: number[]) {
    if (next.length) rememberDoubleTargets(exercise.id, next);
    onChange({ targets: next, darts });
  }

  return (
    <View style={styles.container}>
      {darts.length === 0 && !locked ? (
        <TargetsPicker exercise={exercise} targets={targets} onChange={setTargets} />
      ) : null}

      <Card style={styles.targetCard}>
        <Row style={styles.spaceBetween}>
          <Text variant="label">
            {completed
              ? `${progress.visits} оролдлогоор дууслаа`
              : target === undefined
                ? 'Зах сонгоогүй байна'
                : `Зах ${index + 1}/${targets.length} · ${atDouble ? '3-р сум: зах' : `${visit.length + 1}-р сум: 80`}`}
          </Text>
          <Pressable onPress={undo} disabled={!darts.length} hitSlop={12} style={styles.undo}>
            <Icon name="undo" size={18} color={darts.length ? Colors.textMuted : Colors.textFaint} />
            <Text variant="label" color={darts.length ? Colors.textMuted : Colors.textFaint}>
              Буцаах
            </Text>
          </Pressable>
        </Row>

        {completed ? (
          <View style={styles.center}>
            <Icon name="trophy" size={56} color={Colors.primary} />
            <Text variant="heading" color={Colors.hit}>
              Бүх захаа 80-ын дараа оносон!
            </Text>
          </View>
        ) : (
          <View style={styles.center}>
            <Text variant="caption">{atDouble ? '80 боллоо, одоо зах руу' : 'Эхлээд 80: T20 + 20'}</Text>
            <Text variant="display" color={atDouble ? Colors.hit : Colors.primary}>
              {target === undefined ? '—' : `D${target}`}
            </Text>
            <Row gap={Spacing.md}>
              <DartSlot dart={shown[0]} />
              <DartSlot dart={shown[1]} />
              <DartSlot dart={shown[2]} unused={shown.length === 2 && !atDouble} />
            </Row>
          </View>
        )}

        <VisitFeedback progress={progress} />
        <ProgressBar value={targets.length ? index / targets.length : 0} />
      </Card>

      <Row gap={Spacing.sm}>
        <StatTile label="Давсан" value={`${index}/${targets.length}`} />
        <StatTile
          label="80 авсан"
          value={formatPercent(rate(progress.setups, progress.setupVisits))}
          hint={`${progress.setups}/${progress.setupVisits}`}
        />
        <StatTile
          label="Зах онолт"
          value={formatPercent(rate(doubles.hits, doubles.attempts))}
          hint={`${doubles.hits}/${doubles.attempts}`}
        />
        <StatTile
          label="T20"
          value={formatPercent(rate(progress.trebles, progress.setupDarts))}
          hint={`${progress.trebles}/${progress.setupDarts}`}
        />
      </Row>

      <View style={styles.actions}>
        <Text variant="label">
          {atDouble ? `3-р сум: D${target} руу` : `${visit.length + 1}-р сум: 80 авах (T20 + 20)`}
        </Text>
        {atDouble ? (
          <Row gap={Spacing.sm}>
            <ScoreButton label="Алдсан" color={Colors.miss} onPress={() => record('M')} disabled={disabled} />
            <ScoreButton
              label="Оносон"
              sub={`D${target}`}
              color={Colors.hit}
              onPress={() => record('H')}
              disabled={disabled}
            />
          </Row>
        ) : (
          <Row gap={Spacing.sm}>
            <ScoreButton label="T20" sub="60" color={Colors.primary} onPress={() => record('T')} disabled={disabled} />
            <ScoreButton label="20" sub="Single" color={Colors.info} onPress={() => record('S')} disabled={disabled} />
            <ScoreButton
              label="Бусад"
              color={Colors.textMuted}
              outline
              onPress={() => record('O')}
              disabled={disabled}
            />
          </Row>
        )}
      </View>

      <ProgressGrid progress={progress} />
    </View>
  );
}

/**
 * What the last visit did: the double hit or missed after 80, or no 80. The row keeps its
 * height while empty, so the buttons below stay put from visit to visit.
 */
function VisitFeedback({ progress }: { progress: SetupDoublesProgress }) {
  const last = progress.lastVisit;
  if (progress.completed) return null;
  if (!last || progress.visit.length) return <View style={styles.feedback} />;
  const look =
    last.outcome === 'hit'
      ? { bg: Colors.hitSoft, color: Colors.hit, icon: 'checkCircle' as const }
      : last.outcome === 'short'
        ? { bg: Colors.missSoft, color: Colors.miss, icon: 'cancel' as const }
        : { bg: Colors.surfaceAlt, color: Colors.text, icon: 'replay' as const };
  const text =
    last.outcome === 'hit'
      ? `80 ✓ · D${last.target} оносон — дараагийнх D${progress.targets[progress.index]}`
      : last.outcome === 'miss'
        ? `80 ✓ · D${last.target} алдсан — дахин`
        : `80 болсонгүй (${last.darts.map(setupLabel).join(' · ')}) — D${last.target} дахин`;
  return (
    <View style={[styles.feedback, { backgroundColor: look.bg }]}>
      <Icon name={look.icon} size={18} color={look.color} />
      <Text variant="label" color={look.color} style={styles.flex}>
        {text}
      </Text>
    </View>
  );
}

/** The doubles in order: hit ones in green with hits/darts at them, the one in play outlined. */
function ProgressGrid({ progress }: { progress: SetupDoublesProgress }) {
  if (!progress.targets.length) return null;
  return (
    <Card style={styles.gridCard}>
      <Text variant="label">Явц · оносон/шидсэн (80-ын дараа)</Text>
      <View style={styles.grid}>
        {progress.targets.map((t, i) => {
          const done = i < progress.index;
          const current = i === progress.index && !progress.completed;
          const tally = progress.tally[t];
          return (
            <View key={t} style={[styles.chip, done && styles.chipDone, current && styles.chipCurrent]}>
              <Text variant="subheading" color={done ? Colors.hit : current ? Colors.primary : Colors.textFaint}>
                D{t}
              </Text>
              <Text variant="caption" color={tally && tally.attempts > tally.hits ? Colors.miss : Colors.textFaint}>
                {tally ? `${tally.hits}/${tally.attempts}` : ' '}
              </Text>
            </View>
          );
        })}
      </View>
    </Card>
  );
}

function DartSlot({ dart, unused }: { dart?: SetupDart; unused?: boolean }) {
  if (!dart) return <View style={[styles.slot, styles.slotEmpty, unused && styles.slotUnused]} />;
  if (dart === 'H' || dart === 'M') {
    const hit = dart === 'H';
    return (
      <View
        style={[
          styles.slot,
          hit
            ? { borderColor: Colors.hit, backgroundColor: Colors.hitSoft }
            : { borderColor: Colors.miss, backgroundColor: Colors.missSoft },
        ]}>
        <Icon name={hit ? 'check' : 'close'} size={24} color={hit ? Colors.hit : Colors.miss} />
      </View>
    );
  }
  return (
    <View style={[styles.slot, dart === 'O' ? styles.slotOther : styles.slotTwenty]}>
      <Text variant="subheading" color={dart === 'O' ? Colors.textMuted : Colors.text}>
        {setupLabel(dart)}
      </Text>
    </View>
  );
}

/** Before the first dart: doubles 1 to 20 in order, or the player's own, in the order tapped. */
export function TargetsPicker({
  exercise,
  targets,
  onChange,
  footnote = true,
}: {
  exercise: SetupDoublesExercise;
  targets: number[];
  onChange: (targets: number[]) => void;
  /** Says the doubles are fixed once the first dart is in. */
  footnote?: boolean;
}) {
  const defaults = exercise.config.targets;
  const isDefault = targets.length === defaults.length && targets.every((t, i) => t === defaults[i]);
  const [picking, setPicking] = useState(!isDefault);

  function choose(pick: boolean) {
    tap();
    setPicking(pick);
    onChange(pick ? [] : defaults);
  }

  function toggle(n: number) {
    tap();
    onChange(targets.includes(n) ? targets.filter((t) => t !== n) : [...targets, n]);
  }

  return (
    <Card style={styles.pickerCard}>
      <Text variant="subheading">Аль захуудыг шидэх вэ?</Text>
      <View style={styles.modes}>
        {[
          { pick: false, label: '1–20 дарааллаар' },
          { pick: true, label: 'Захаа сонгох' },
        ].map((m) => {
          const selected = picking === m.pick;
          return (
            <Pressable
              key={m.label}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => choose(m.pick)}
              style={[styles.mode, selected && styles.modeSelected]}>
              <Text variant="label" color={selected ? Colors.primaryText : Colors.text}>
                {m.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {picking ? (
        <>
          <View style={styles.grid}>
            {ALL_DOUBLES.map((n) => {
              const order = targets.indexOf(n);
              return (
                <Pressable
                  key={n}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: order >= 0 }}
                  accessibilityLabel={`D${n}`}
                  onPress={() => toggle(n)}
                  style={[styles.chip, order >= 0 && styles.chipPicked]}>
                  <Text variant="subheading" color={order >= 0 ? Colors.primaryText : Colors.text}>
                    D{n}
                  </Text>
                  <Text variant="caption" color={order >= 0 ? Colors.primaryText : Colors.textFaint}>
                    {order >= 0 ? `${order + 1}` : ' '}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Row style={styles.spaceBetween}>
            <Text variant="caption" style={styles.flex}>
              {targets.length
                ? `Дараалал: ${targets.map((t) => `D${t}`).join(' → ')}`
                : 'Шидэх захуудаа дарааллаар нь дарна уу.'}
            </Text>
            {targets.length ? (
              <Pressable onPress={() => onChange([])} hitSlop={8}>
                <Text variant="label" color={Colors.textMuted}>
                  Цэвэрлэх
                </Text>
              </Pressable>
            ) : null}
          </Row>
        </>
      ) : null}
      {footnote ? (
        <Text variant="caption" color={Colors.textFaint}>
          Эхний сум шидсэний дараа өөрчлөхгүй.
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.md },
  flex: { flex: 1 },
  spaceBetween: { justifyContent: 'space-between', alignItems: 'center', gap: Spacing.sm },
  undo: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  targetCard: { gap: Spacing.md },
  center: { alignItems: 'center', minHeight: 110, justifyContent: 'center', gap: Spacing.sm },
  slot: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotEmpty: { borderStyle: 'dashed', borderColor: Colors.border },
  slotUnused: { opacity: 0.3 },
  slotTwenty: { borderColor: Colors.primary, backgroundColor: Colors.surfaceAlt },
  slotOther: { borderColor: Colors.border, backgroundColor: Colors.surfaceAlt },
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
  chipPicked: { borderColor: Colors.primary, backgroundColor: Colors.primary },
  pickerCard: { gap: Spacing.sm, borderColor: Colors.primary },
  modes: { flexDirection: 'row', gap: 6 },
  mode: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceAlt,
    alignItems: 'center',
  },
  modeSelected: { backgroundColor: Colors.primary, borderColor: Colors.primary },
});
