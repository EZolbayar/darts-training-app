import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Button, Card, Pill, ProgressBar, Row, Text } from '@/components/ui';
import { Colors, Spacing } from '@/constants/theme';
import { formatClock } from '@/lib/format';
import type { RoutineExercise } from '@/lib/types';

/** A countdown for stretches and loose throwing. Key it by exercise id so it resets per exercise. */
export function RoutineStep({
  exercise,
  completed,
  onComplete,
}: {
  exercise: RoutineExercise;
  completed: boolean;
  onComplete: () => void;
}) {
  const totalMs = exercise.durationSec * 1000;
  const [running, setRunning] = useState(false);
  const [bankedMs, setBankedMs] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!running || startedAt === null) return;
    const id = setInterval(() => {
      const t = Date.now();
      if (bankedMs + (t - startedAt) < totalMs) {
        setNow(t);
        return;
      }
      clearInterval(id);
      setRunning(false);
      setBankedMs(totalMs);
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onComplete();
    }, 250);
    return () => clearInterval(id);
  }, [running, startedAt, bankedMs, totalMs, onComplete]);

  const elapsed = bankedMs + (running && startedAt ? Math.max(0, now - startedAt) : 0);
  const remaining = Math.max(0, totalMs - elapsed);

  function start() {
    const t = Date.now();
    setStartedAt(t);
    setNow(t);
    setRunning(true);
  }

  function pause() {
    setBankedMs(elapsed);
    setRunning(false);
  }

  function reset() {
    setRunning(false);
    setBankedMs(0);
    setStartedAt(null);
  }

  return (
    <View style={styles.container}>
      <Card style={styles.timerCard}>
        <Text variant="display" color={remaining === 0 ? Colors.hit : Colors.text}>
          {formatClock(remaining / 1000)}
        </Text>
        <View style={styles.full}>
          <ProgressBar value={elapsed / totalMs} color={remaining === 0 ? Colors.hit : Colors.primary} />
        </View>
        <Row gap={Spacing.md}>
          {running ? (
            <Button title="Түр зогсоох" icon="pause" variant="secondary" onPress={pause} style={styles.flex} />
          ) : (
            <Button
              title={elapsed > 0 && remaining > 0 ? 'Үргэлжлүүлэх' : 'Эхлүүлэх'}
              icon="play"
              onPress={start}
              disabled={remaining === 0}
              style={styles.flex}
            />
          )}
          <Button title="" icon="replay" variant="secondary" onPress={reset} style={styles.iconButton} />
        </Row>
        {completed ? <Pill label="Дууссан ✓" color={Colors.hit} bg={Colors.hitSoft} /> : null}
      </Card>

      <Card>
        <Text variant="body">{exercise.description}</Text>
        {exercise.steps?.map((step, i) => (
          <Row key={step} gap={Spacing.md} style={styles.step}>
            <View style={styles.stepNumber}>
              <Text variant="caption" color={Colors.primary} style={styles.bold}>
                {i + 1}
              </Text>
            </View>
            <Text variant="body" style={styles.flex}>
              {step}
            </Text>
          </Row>
        ))}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.lg },
  timerCard: { alignItems: 'center', paddingVertical: Spacing.xl },
  full: { alignSelf: 'stretch' },
  flex: { flex: 1 },
  iconButton: { width: 56, paddingHorizontal: 0 },
  step: { alignItems: 'flex-start' },
  stepNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  bold: { fontWeight: '800' },
});
