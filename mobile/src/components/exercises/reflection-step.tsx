import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Card, Row, Text, tap } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { formatPercent } from '@/lib/format';
import { hitRate, weakestResult } from '@/lib/scoring';
import type { ReflectionExercise, ResultDetails, SessionResult } from '@/lib/types';

export type TitledResult = SessionResult & { title: string };

/** End of session: today's numbers, the exercise with the most misses, and a note for next time. */
export function ReflectionStep({
  exercise,
  results,
  details,
  onChange,
}: {
  exercise: ReflectionExercise;
  results: TitledResult[];
  details: ResultDetails<'reflection'>;
  onChange: (details: ResultDetails<'reflection'>) => void;
}) {
  const scored = results.filter((r) => r.dartsThrown > 0);
  const weakest = weakestResult(scored);
  const focusId = details.focusExerciseId ?? weakest?.exerciseId;

  return (
    <View style={styles.container}>
      <Text variant="body" color={Colors.textMuted}>
        {exercise.description}
      </Text>

      <Card>
        <Text variant="subheading">Өнөөдрийн үр дүн</Text>
        {scored.length === 0 ? (
          <Text variant="body" color={Colors.textMuted}>
            Өнөөдөр оноо бүртгэсэн дасгал алга.
          </Text>
        ) : (
          scored.map((r) => (
            <Row key={r.exerciseId} gap={Spacing.md} style={styles.resultRow}>
              <Icon name={r.goalMet ? 'checkCircle' : 'cancel'} size={20} color={r.goalMet ? Colors.hit : Colors.textFaint} />
              <View style={styles.flex}>
                <Text variant="body">{r.title}</Text>
                <Text variant="caption">
                  {r.hits}/{r.dartsThrown} оносон · {r.misses} алдсан · {formatPercent(hitRate(r))}
                </Text>
              </View>
            </Row>
          ))
        )}
      </Card>

      {weakest ? (
        <Card style={styles.weakest}>
          <Text variant="label" color={Colors.miss}>
            ХАМГИЙН ИХ АЛДАА ГАРСАН
          </Text>
          <Text variant="heading">{weakest.title}</Text>
          <Text variant="body" color={Colors.textMuted}>
            Сумны {formatPercent(weakest.misses / weakest.dartsThrown)} нь алдсан. Дараагийн бэлтгэлд үүн дээр илүү
            анхаараарай.
          </Text>
        </Card>
      ) : null}

      {scored.length > 0 ? (
        <View style={styles.section}>
          <Text variant="label">Дараагийн удаа анхаарах дасгал</Text>
          <View style={styles.chips}>
            {scored.map((r) => {
              const selected = r.exerciseId === focusId;
              return (
                <Pressable
                  key={r.exerciseId}
                  onPress={() => {
                    tap();
                    onChange({ ...details, focusExerciseId: r.exerciseId });
                  }}
                  style={[styles.chip, selected && styles.chipSelected]}>
                  <Text variant="label" color={selected ? Colors.primaryText : Colors.text}>
                    {r.title}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      <View style={styles.section}>
        <Text variant="label">Тэмдэглэл</Text>
        <TextInput
          value={details.note ?? ''}
          onChangeText={(note) => onChange({ ...details, focusExerciseId: focusId, note })}
          placeholder="Юу сайн болсон бэ? Дараагийн удаа юунд анхаарах вэ?"
          placeholderTextColor={Colors.textFaint}
          multiline
          maxLength={4000}
          style={styles.input}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.lg },
  flex: { flex: 1 },
  resultRow: { alignItems: 'flex-start' },
  weakest: { borderColor: Colors.miss, backgroundColor: Colors.missSoft },
  section: { gap: Spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceAlt,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chipSelected: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  input: {
    minHeight: 120,
    color: Colors.text,
    fontSize: 15,
    lineHeight: 22,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    textAlignVertical: 'top',
  },
});
