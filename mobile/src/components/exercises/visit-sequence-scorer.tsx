import * as Haptics from 'expo-haptics';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { ScoreButton } from '@/components/exercises/bull-rounds-scorer';
import { Icon } from '@/components/icon';
import { Card, ProgressBar, Row, StatTile, Text, tap } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { replayVisits, targetLabel, type VisitProgress } from '@/lib/scoring';
import type { SequenceThrow, VisitSequenceExercise } from '@/lib/types';
import { rememberMissLimit } from '@/state/training';

type Details = { missLimit: number; throws: SequenceThrow[] };

/**
 * Around the clock in visits: three darts at a sector, each marked hit or miss. A visit with
 * every dart a hit moves on; any other repeats the sector. The miss that reaches the limit
 * starts over from the first sector.
 */
export function VisitSequenceScorer({
  exercise,
  missLimit,
  throws,
  locked = false,
  onChange,
}: {
  exercise: VisitSequenceExercise;
  missLimit: number;
  throws: SequenceThrow[];
  /** The limit is fixed (a challenge): no picker. */
  locked?: boolean;
  onChange: (details: Details) => void;
}) {
  const { config } = exercise;
  const progress = replayVisits(throws, config, missLimit);
  const target = config.targets[progress.index];
  const missesLeft = missLimit - progress.runMisses;

  function record(hit: boolean) {
    if (target === undefined) return;
    const next = [...throws, { target, hit }];
    onChange({ missLimit, throws: next });
    if (Platform.OS === 'web') return;
    const after = replayVisits(next, config, missLimit);
    if (after.completed) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else if (after.justRestarted) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    else void Haptics.impactAsync(hit ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
  }

  function undo() {
    if (!throws.length) return;
    tap();
    onChange({ missLimit, throws: throws.slice(0, -1) });
  }

  function setMissLimit(value: number) {
    tap();
    rememberMissLimit(exercise.id, value);
    onChange({ missLimit: value, throws });
  }

  return (
    <View style={styles.container}>
      {throws.length === 0 && !locked ? (
        <MissLimitPicker value={missLimit} bounds={config.missLimit} onChange={setMissLimit} />
      ) : null}

      <Card style={styles.targetCard}>
        <Row style={styles.spaceBetween}>
          <Text variant="label">
            {progress.completed
              ? `${progress.dartsThrown} сумаар дууслаа`
              : `Сектор ${progress.index + 1}/${config.targets.length} · Сум ${progress.visit.length + 1}/${config.dartsPerVisit}`}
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
            <Icon name="trophy" size={56} color={Colors.primary} />
            <Text variant="heading" color={Colors.hit}>
              Зорилго биеллээ!
            </Text>
          </View>
        ) : (
          <View style={styles.center}>
            <Text variant="caption">{config.ring === 'double' ? 'Double' : 'Сектор'}</Text>
            <Text variant="display" color={Colors.primary}>
              {targetLabel(target!, config.ring)}
            </Text>
            <Row gap={Spacing.md}>
              {Array.from({ length: config.dartsPerVisit }, (_, i) => (
                <DartSlot key={i} dart={progress.visit[i]} />
              ))}
            </Row>
          </View>
        )}

        <VisitFeedback progress={progress} ring={config.ring} dartsPerVisit={config.dartsPerVisit} />
        <ProgressBar value={progress.index / config.targets.length} />
      </Card>

      <Row gap={Spacing.sm}>
        <StatTile label="Давсан" value={`${progress.index}/${config.targets.length}`} />
        <StatTile
          label="Алдаа"
          value={`${progress.runMisses}/${missLimit}`}
          color={missesLeft === 1 && !progress.completed ? Colors.miss : Colors.text}
          hint={missesLeft === 1 && !progress.completed ? 'сүүлийн боломж' : undefined}
        />
        <StatTile label="Дахин эхэлсэн" value={String(progress.restarts)} />
        <StatTile label="Шилдэг" value={`${progress.bestIndex}/${config.targets.length}`} />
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
            const isCurrent = i === progress.index && !progress.completed;
            const reachedBefore = !done && !isCurrent && i < progress.bestIndex;
            const misses = progress.missesByTarget[t] ?? 0;
            return (
              <View
                key={`${t}-${i}`}
                style={[
                  styles.chip,
                  done && styles.chipDone,
                  reachedBefore && styles.chipReached,
                  isCurrent && styles.chipCurrent,
                ]}>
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

/** What the last dart did: a cleared or repeated sector, or a restart. */
function VisitFeedback({
  progress,
  ring,
  dartsPerVisit,
}: {
  progress: VisitProgress;
  ring: VisitSequenceExercise['config']['ring'];
  dartsPerVisit: number;
}) {
  if (progress.completed) return null;
  if (progress.justRestarted) {
    return (
      <View style={[styles.feedback, { backgroundColor: Colors.missSoft }]}>
        <Icon name="replay" size={18} color={Colors.miss} />
        <Text variant="label" color={Colors.miss} style={styles.flex}>
          Алдааны лимит дууслаа: 1-р сектороос дахин эхэлнэ
        </Text>
      </View>
    );
  }
  const last = progress.lastVisit;
  if (!last) return null;
  const hits = last.darts.filter((d) => d.hit).length;
  const label = targetLabel(last.target, ring);
  return (
    <View style={[styles.feedback, { backgroundColor: last.cleared ? Colors.hitSoft : Colors.surfaceAlt }]}>
      <Icon name={last.cleared ? 'checkCircle' : 'replay'} size={18} color={last.cleared ? Colors.hit : Colors.textMuted} />
      <Text variant="label" color={last.cleared ? Colors.hit : Colors.text} style={styles.flex}>
        {last.cleared
          ? `${label}: ${hits}/${dartsPerVisit} — дараагийн сектор`
          : `${label}: ${hits}/${dartsPerVisit} — дахин шиднэ`}
      </Text>
    </View>
  );
}

function DartSlot({ dart }: { dart?: SequenceThrow }) {
  if (!dart) return <View style={[styles.slot, styles.slotEmpty]} />;
  return (
    <View
      style={[
        styles.slot,
        dart.hit
          ? { borderColor: Colors.hit, backgroundColor: Colors.hitSoft }
          : { borderColor: Colors.miss, backgroundColor: Colors.missSoft },
      ]}>
      <Icon name={dart.hit ? 'check' : 'close'} size={24} color={dart.hit ? Colors.hit : Colors.miss} />
    </View>
  );
}

export function MissLimitPicker({
  value,
  bounds,
  onChange,
  footnote = true,
}: {
  value: number;
  bounds: VisitSequenceExercise['config']['missLimit'];
  onChange: (value: number) => void;
  /** Says the limit is fixed once the first dart is in. */
  footnote?: boolean;
}) {
  return (
    <Card style={styles.limitCard}>
      <Row style={styles.spaceBetween}>
        <View style={styles.flex}>
          <Text variant="subheading">Алдах лимит</Text>
          <Text variant="caption">{value} удаа алдвал 1-р сектороос дахин эхэлнэ</Text>
        </View>
        <Row gap={Spacing.md}>
          <StepButton icon="minus" label="Лимит багасгах" disabled={value <= bounds.min} onPress={() => onChange(value - 1)} />
          <Text variant="heading" style={styles.limitValue}>
            {value}
          </Text>
          <StepButton icon="plus" label="Лимит нэмэх" disabled={value >= bounds.max} onPress={() => onChange(value + 1)} />
        </Row>
      </Row>
      {footnote ? (
        <Text variant="caption" color={Colors.textFaint}>
          Эхний сум шидсэний дараа лимитийг өөрчлөхгүй.
        </Text>
      ) : null}
    </Card>
  );
}

export function StepButton({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: 'minus' | 'plus';
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.step, disabled && styles.disabled, pressed && styles.pressed]}>
      <Icon name={icon} size={20} color={Colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.md },
  flex: { flex: 1 },
  spaceBetween: { justifyContent: 'space-between' },
  undo: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  limitCard: { gap: Spacing.sm, borderColor: Colors.primary },
  limitValue: { minWidth: 28, textAlign: 'center', fontVariant: ['tabular-nums'] },
  step: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surfaceAlt,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.35 },
  pressed: { opacity: 0.8 },
  targetCard: { gap: Spacing.md },
  center: { alignItems: 'center', minHeight: 110, justifyContent: 'center', gap: Spacing.sm },
  slot: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotEmpty: { borderStyle: 'dashed', borderColor: Colors.border },
  feedback: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
  },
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
  chipReached: { borderColor: Colors.hit, borderStyle: 'dashed' },
  chipCurrent: { borderColor: Colors.primary, borderWidth: 2 },
});
