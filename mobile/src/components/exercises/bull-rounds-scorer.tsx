import * as Haptics from 'expo-haptics';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Card, ProgressBar, Row, StatTile, Text, tap } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { formatPercent } from '@/lib/format';
import { hitRate, scoreBullRounds } from '@/lib/scoring';
import type { BullDart, BullRoundsExercise } from '@/lib/types';

/** Bull practice: each dart is a miss, an outer bull (25) or a bullseye (50); three darts a round. */
export function BullRoundsScorer({
  exercise,
  rounds,
  onChange,
}: {
  exercise: BullRoundsExercise;
  rounds: BullDart[][];
  onChange: (rounds: BullDart[][]) => void;
}) {
  const { config } = exercise;
  const summary = scoreBullRounds(rounds, config);
  const last = rounds.at(-1);
  const lastFull = !last || last.length >= config.dartsPerRound;
  const finished = rounds.length >= config.rounds && lastFull;
  // A full round stays on screen, third dart included, until the next dart starts a new one.
  const shown = last ?? [];
  const shownHits = shown.filter((d) => d !== 'miss').length;
  const roundNumber = lastFull ? Math.min(rounds.length + 1, config.rounds) : rounds.length;
  const bullseyes = rounds.flat().filter((d) => d === 'inner').length;

  function add(dart: BullDart) {
    if (finished) return;
    const next = lastFull ? [...rounds, [dart]] : [...rounds.slice(0, -1), [...last, dart]];
    onChange(next);
    const done = next.length === config.rounds && next.at(-1)!.length === config.dartsPerRound;
    if (Platform.OS !== 'web') {
      void (done
        ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
        : Haptics.impactAsync(dart === 'miss' ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium));
    }
  }

  function undo() {
    if (!last) return;
    tap();
    onChange(last.length > 1 ? [...rounds.slice(0, -1), last.slice(0, -1)] : rounds.slice(0, -1));
  }

  return (
    <View style={styles.container}>
      <Row gap={Spacing.sm}>
        <StatTile
          label="Оносон"
          value={`${summary.hits} / ${config.goalHits}`}
          color={summary.goalMet ? Colors.hit : Colors.text}
        />
        <StatTile label="Оролдлого" value={`${roundNumber} / ${config.rounds}`} />
        <StatTile label="Хувь" value={formatPercent(hitRate(summary))} />
        <StatTile label="Bull 50" value={String(bullseyes)} />
      </Row>
      <ProgressBar value={summary.hits / config.goalHits} color={Colors.hit} />

      <Card style={styles.currentCard}>
        <Row style={styles.spaceBetween}>
          <Text variant="label">
            {finished
              ? 'Бүх оролдлого дууслаа'
              : last && lastFull
                ? `Оролдлого ${rounds.length}: ${shownHits}/${config.dartsPerRound} оносон`
                : `Оролдлого ${roundNumber}`}
          </Text>
          <Pressable onPress={undo} disabled={!last} hitSlop={12} style={styles.undo}>
            <Icon name="undo" size={18} color={last ? Colors.textMuted : Colors.textFaint} />
            <Text variant="label" color={last ? Colors.textMuted : Colors.textFaint}>
              Буцаах
            </Text>
          </Pressable>
        </Row>
        <Row gap={Spacing.md} style={styles.slots}>
          {Array.from({ length: config.dartsPerRound }, (_, i) => (
            <DartSlot key={i} dart={shown[i]} />
          ))}
        </Row>
      </Card>

      <Row gap={Spacing.sm}>
        <ScoreButton label="Алдсан" sub="0" color={Colors.textMuted} outline onPress={() => add('miss')} disabled={finished} />
        <ScoreButton label="25" sub="Гадна bull" color={Colors.outerBull} onPress={() => add('outer')} disabled={finished} />
        <ScoreButton label="50" sub="Bullseye" color={Colors.bullseye} onPress={() => add('inner')} disabled={finished} />
      </Row>

      {rounds.length > 0 ? (
        <Card style={styles.history}>
          <Text variant="label">
            Оролдлогууд · {rounds.filter((r) => r.filter((d) => d !== 'miss').length >= config.minHitsPerRound).length}{' '}
            удаа ≥{config.minHitsPerRound} онолт
          </Text>
          <View style={styles.grid}>
            {rounds.map((round, i) => {
              const hits = round.filter((d) => d !== 'miss').length;
              const met = hits >= config.minHitsPerRound;
              return (
                <View key={i} style={[styles.roundChip, met && styles.roundChipMet]}>
                  <Text variant="caption" style={styles.roundNumber}>
                    {i + 1}
                  </Text>
                  <Row gap={3}>
                    {round.map((d, j) => (
                      <View key={j} style={[styles.dot, { backgroundColor: dartColor(d) }]} />
                    ))}
                  </Row>
                </View>
              );
            })}
          </View>
        </Card>
      ) : null}
    </View>
  );
}

function DartSlot({ dart }: { dart?: BullDart }) {
  if (!dart) return <View style={[styles.slot, styles.slotEmpty]} />;
  if (dart === 'miss') {
    return (
      <View style={[styles.slot, { backgroundColor: Colors.surfaceAlt, borderColor: Colors.border }]}>
        <Icon name="close" size={26} color={Colors.textMuted} />
      </View>
    );
  }
  const color = dartColor(dart);
  return (
    <View style={[styles.slot, { borderColor: color, backgroundColor: color }]}>
      <Text variant="heading" color="#FFFFFF">
        {dart === 'inner' ? '50' : '25'}
      </Text>
    </View>
  );
}

/** Bullseye red, outer bull green, a miss without colour. */
function dartColor(dart: BullDart) {
  return dart === 'inner' ? Colors.bullseye : dart === 'outer' ? Colors.outerBull : Colors.border;
}

export function ScoreButton({
  label,
  sub,
  color,
  outline,
  onPress,
  disabled,
}: {
  label: string;
  sub?: string;
  color: string;
  outline?: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={sub ? `${label} ${sub}` : label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.scoreButton,
        outline ? { borderColor: color, backgroundColor: Colors.surface } : { borderColor: color, backgroundColor: color },
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}>
      <Text variant="title" color={outline ? color : '#FFFFFF'} style={styles.scoreLabel} numberOfLines={1} adjustsFontSizeToFit>
        {label}
      </Text>
      {sub ? (
        <Text variant="caption" color={outline ? color : '#FFFFFFCC'}>
          {sub}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.md },
  spaceBetween: { justifyContent: 'space-between' },
  currentCard: { gap: Spacing.lg },
  undo: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  slots: { justifyContent: 'center' },
  slot: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slotEmpty: { borderStyle: 'dashed', borderColor: Colors.border },
  scoreButton: {
    flex: 1,
    minHeight: 96,
    borderRadius: Radius.lg,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  scoreLabel: { fontSize: 24 },
  disabled: { opacity: 0.35 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
  history: { gap: Spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  roundChip: {
    width: 52,
    paddingVertical: 6,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceAlt,
    alignItems: 'center',
    gap: 4,
  },
  roundChipMet: { borderColor: Colors.hit },
  roundNumber: { fontWeight: '700' },
  dot: { width: 9, height: 9, borderRadius: 5 },
});
