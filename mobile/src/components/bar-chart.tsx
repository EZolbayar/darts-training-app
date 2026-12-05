import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';

export interface Bar {
  key: string;
  value: number;
  /** Short x label, e.g. "12.05". */
  label: string;
  /** Shown for the selected bar, e.g. "12.05 · 34/90". */
  detail: string;
  goalMet: boolean;
}

const HEIGHT = 120;

/**
 * One series over time. Bars that met the goal are green and carry a check
 * above them (never colour alone); tap a bar to read its value. The latest
 * bar is selected by default.
 */
export function BarChart({ bars, goal, max }: { bars: Bar[]; goal?: number; max?: number }) {
  const [selected, setSelected] = useState<string | null>(null);
  if (bars.length === 0) {
    return (
      <Text variant="caption" style={styles.empty}>
        Өгөгдөл алга. Энэ дасгалыг хийсний дараа энд харагдана.
      </Text>
    );
  }
  const top = Math.max(max ?? 0, goal ?? 0, ...bars.map((b) => b.value), 1);
  const active = bars.find((b) => b.key === selected) ?? bars[bars.length - 1];

  return (
    <View style={styles.container}>
      <Text variant="label" color={Colors.text} accessibilityLiveRegion="polite">
        {active.detail}
      </Text>
      <View style={styles.plot}>
        {goal !== undefined ? (
          <View style={[styles.goalLine, { bottom: (goal / top) * HEIGHT }]}>
            <Text variant="caption" style={styles.goalLabel}>
              зорилго {goal}
            </Text>
          </View>
        ) : null}
        {bars.map((bar) => {
          const isActive = bar.key === active.key;
          return (
            <Pressable
              key={bar.key}
              onPress={() => setSelected(bar.key)}
              accessibilityRole="button"
              accessibilityLabel={bar.detail}
              hitSlop={{ top: 8, bottom: 8 }}
              style={styles.slot}>
              <Text variant="caption" color={Colors.hit} style={styles.check}>
                {bar.goalMet ? '✓' : ' '}
              </Text>
              <View
                style={[
                  styles.bar,
                  {
                    height: Math.max(3, (bar.value / top) * HEIGHT),
                    backgroundColor: bar.goalMet ? Colors.hit : Colors.textFaint,
                  },
                  isActive && styles.barActive,
                ]}
              />
            </Pressable>
          );
        })}
      </View>
      <View style={styles.axis}>
        <Text variant="caption">{bars[0].label}</Text>
        {bars.length > 1 ? <Text variant="caption">{bars[bars.length - 1].label}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.sm },
  empty: { paddingVertical: Spacing.lg },
  plot: {
    height: HEIGHT + 18,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  slot: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', maxWidth: 36 },
  check: { fontWeight: '800', height: 16 },
  bar: { width: '70%', borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  barActive: { borderWidth: 1.5, borderColor: Colors.text },
  goalLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.primary,
  },
  goalLabel: { position: 'absolute', right: 0, top: -16, color: Colors.primary },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
});
