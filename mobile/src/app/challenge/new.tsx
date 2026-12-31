import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { FinishPicker } from '@/components/exercises/checkout-scorer';
import { TargetsPicker } from '@/components/exercises/setup-doubles-scorer';
import { MissLimitPicker } from '@/components/exercises/visit-sequence-scorer';
import { Icon } from '@/components/icon';
import { Avatar } from '@/components/social';
import { Button, Card, Screen, SectionTitle, Text, tap } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { api } from '@/lib/api';
import { CHALLENGE_KINDS, defaultSettings, displayName, rulesLabel, settingsLabel } from '@/lib/challenges';
import type { ChallengeSettings, Exercise } from '@/lib/types';
import { allExercises, usePrograms } from '@/state/program';
import { useOnFocus, useSocial } from '@/state/social';

/** Picks a friend, an exercise and its settings, and sends the challenge. */
export default function NewChallengeScreen() {
  const params = useLocalSearchParams<{ opponent?: string; exercise?: string }>();
  const programs = usePrograms();
  const { friends, refresh, call, putChallenge } = useSocial();
  const options = programs.flatMap(allExercises).filter((e) => CHALLENGE_KINDS.has(e.kind));

  const [opponentId, setOpponentId] = useState<string | null>(params.opponent ?? null);
  const [exerciseId, setExerciseId] = useState(
    options.some((e) => e.id === params.exercise) ? params.exercise! : (options[0]?.id ?? ''),
  );
  // Settings kept per exercise, so switching back and forth keeps what was picked.
  const [settingsById, setSettingsById] = useState<Record<string, ChallengeSettings>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useOnFocus(() => void refresh());

  const exercise = options.find((e) => e.id === exerciseId);
  const settings = settingsById[exerciseId] ?? (exercise ? defaultSettings(exercise) : {});
  const setSettings = (next: ChallengeSettings) => setSettingsById((all) => ({ ...all, [exerciseId]: next }));
  const friendList = friends?.friends ?? [];
  const opponent = friendList.find((f) => f.user.id === opponentId)?.user;
  const missingTargets = exercise?.kind === 'setup_doubles' && !settings.targets?.length;

  async function send() {
    if (!opponentId || !exercise || missingTargets) return;
    setBusy(true);
    setError(null);
    try {
      const created = await call((t) => api.createChallenge(t, { opponentId, exerciseId: exercise.id, settings }));
      putChallenge(created);
      router.replace({ pathname: '/challenge/[id]', params: { id: created.id } });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Алдаа гарлаа');
      setBusy(false);
    }
  }

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: 'Шинэ сорилт' }} />

      <View style={styles.section}>
        <SectionTitle title="Хэнд" />
        {friends && friendList.length === 0 ? (
          <Card>
            <Text variant="body" color={Colors.textMuted}>
              Найз алга. Эхлээд найзаа нэмээрэй.
            </Text>
            <Button title="Найз нэмэх" icon="personAdd" variant="secondary" onPress={() => router.push('/friends/add')} />
          </Card>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.friends}>
            {friendList.map(({ user }) => {
              const selected = user.id === opponentId;
              return (
                <Pressable
                  key={user.id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={displayName(user)}
                  onPress={() => {
                    tap();
                    setOpponentId(user.id);
                  }}
                  style={[styles.friend, selected && styles.selected]}>
                  <Avatar user={user} size={44} />
                  <Text variant="label" numberOfLines={1} color={selected ? Colors.text : Colors.textMuted}>
                    {displayName(user)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </View>

      <View style={styles.section}>
        <SectionTitle title="Дасгал" />
        <Card style={styles.options}>
          {options.map((option) => (
            <ExerciseOption
              key={option.id}
              exercise={option}
              selected={option.id === exerciseId}
              onPress={() => {
                tap();
                setExerciseId(option.id);
              }}
            />
          ))}
        </Card>
      </View>

      {exercise?.kind === 'checkout' ? (
        <FinishPicker
          exercise={exercise}
          value={settings.finish ?? exercise.config.finish.default}
          onChange={(finish) => setSettings({ finish })}
          footnote={false}
        />
      ) : null}
      {exercise?.kind === 'visit_sequence' ? (
        <MissLimitPicker
          value={settings.missLimit ?? exercise.config.missLimit.default}
          bounds={exercise.config.missLimit}
          onChange={(missLimit) => setSettings({ missLimit })}
          footnote={false}
        />
      ) : null}
      {exercise?.kind === 'setup_doubles' ? (
        <TargetsPicker
          exercise={exercise}
          targets={settings.targets ?? exercise.config.targets}
          onChange={(targets) => setSettings({ targets })}
          footnote={false}
        />
      ) : null}

      {exercise ? (
        <Card>
          <Text variant="subheading">{settingsLabel(exercise, settings)}</Text>
          <Text variant="body" color={Colors.textMuted}>
            {rulesLabel(exercise)} Хоёулаа нэг нэг удаа, өөрийн цагаар тоглоно.
          </Text>
        </Card>
      ) : null}

      {error ? (
        <Text variant="body" color={Colors.miss}>
          {error}
        </Text>
      ) : null}
      <Button
        title={opponent ? 'Сорилт илгээх' : 'Найзаа сонгоно уу'}
        icon="send"
        size="lg"
        loading={busy}
        disabled={!opponent || !exercise || missingTargets}
        onPress={() => void send()}
      />
    </Screen>
  );
}

function ExerciseOption({ exercise, selected, onPress }: { exercise: Exercise; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.option, selected && styles.selected]}>
      <Icon
        name={selected ? 'checkCircle' : exercise.kind === 'bull_rounds' ? 'target' : 'flame'}
        size={22}
        color={selected ? Colors.primary : Colors.textMuted}
      />
      <View style={styles.flex}>
        <Text variant="subheading">{exercise.title}</Text>
        <Text variant="caption">{exercise.kind === 'bull_rounds' ? 'Их оноо авсан нь ялна' : 'Цөөн сумаар дуусгасан нь ялна'}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { gap: Spacing.sm },
  friends: { gap: Spacing.sm },
  friend: {
    width: 88,
    alignItems: 'center',
    gap: Spacing.xs,
    padding: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  options: { gap: Spacing.xs, padding: Spacing.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  selected: { borderColor: Colors.primary, backgroundColor: Colors.surfaceAlt },
});
