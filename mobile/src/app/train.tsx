import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BullRoundsScorer } from '@/components/exercises/bull-rounds-scorer';
import { CheckoutScorer } from '@/components/exercises/checkout-scorer';
import { ReflectionStep, type TitledResult } from '@/components/exercises/reflection-step';
import { RoutineStep } from '@/components/exercises/routine-step';
import { SetupDoublesScorer } from '@/components/exercises/setup-doubles-scorer';
import { TargetSequenceScorer } from '@/components/exercises/target-sequence-scorer';
import { VisitSequenceScorer } from '@/components/exercises/visit-sequence-scorer';
import { Icon } from '@/components/icon';
import { Button, Card, ProgressBar, Row, Text } from '@/components/ui';
import { Colors, MaxContentWidth, Spacing } from '@/constants/theme';
import { formatClock } from '@/lib/format';
import { toSessionResult, weakestResult } from '@/lib/scoring';
import type { Exercise, LocalSession, ResultInput, SessionResult } from '@/lib/types';
import { allExercises, findExercise, findProgram, stageOf, usePrograms } from '@/state/program';
import { useSessions } from '@/state/sessions';
import { useSocial } from '@/state/social';
import {
  clearActiveTraining,
  loadActiveTraining,
  newTraining,
  preferredCheckoutFinish,
  preferredDoubleTargets,
  preferredMissLimit,
  saveActiveTraining,
  type ActiveTraining,
} from '@/state/training';

const SCORED = new Set<Exercise['kind']>([
  'bull_rounds',
  'target_sequence',
  'visit_sequence',
  'checkout',
  'setup_doubles',
]);

// Read the clock outside render: these only run from event handlers.
const nowMs = () => Date.now();
const secondsSince = (ms: number) => Math.round((Date.now() - ms) / 1000);

/** Keeps the screen on during training (phones only: the web Wake Lock API can refuse). */
function KeepScreenOn() {
  useKeepAwake();
  return null;
}

export default function TrainScreen() {
  const programs = usePrograms();
  const { addSession } = useSessions();
  const { submitEntry } = useSocial();
  const params = useLocalSearchParams<{ program?: string; exercise?: string; resume?: string }>();

  const [training, setTraining] = useState<ActiveTraining>(() => {
    const saved = params.resume ? loadActiveTraining() : null;
    if (saved) return saved;
    const chosen = findProgram(programs, params.program) ?? programs[0];
    const single = params.exercise ? findExercise(chosen, params.exercise) : undefined;
    return newTraining(chosen.id, single ? [single.id] : allExercises(chosen).map((e) => e.id));
  });
  const program = findProgram(programs, training.programId) ?? programs[0];
  const [enteredAt, setEnteredAt] = useState(() => Date.now());

  useEffect(() => {
    saveActiveTraining(training);
    // Saved once on open; every change after that saves through commit().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const exerciseId = training.exerciseIds[training.index];
  const exercise = exerciseId ? findExercise(program, exerciseId) : undefined;
  const stage = exercise ? stageOf(program, exercise.id) : undefined;
  const result = exerciseId ? training.results[exerciseId] : undefined;
  const isLast = training.index >= training.exerciseIds.length - 1;
  const single = training.exerciseIds.length === 1;
  const challenge = training.challenge;

  function commit(next: ActiveTraining) {
    saveActiveTraining(next);
    setTraining(next);
  }

  function setResult(input: ResultInput) {
    commit({ ...training, results: { ...training.results, [input.exerciseId]: input } });
  }

  /** Durations with the time spent on the current exercise added. */
  function withTimeSpent(t: ActiveTraining): ActiveTraining {
    const id = t.exerciseIds[t.index];
    if (!id) return t;
    const sec = secondsSince(enteredAt);
    return { ...t, durations: { ...t.durations, [id]: (t.durations[id] ?? 0) + sec } };
  }

  function scoredResults(t: ActiveTraining): TitledResult[] {
    return t.exerciseIds.flatMap((id) => {
      const ex = findExercise(program, id);
      const input = t.results[id];
      if (!ex || !input || !SCORED.has(ex.kind)) return [];
      return [{ ...toSessionResult(ex, input), title: ex.title }];
    });
  }

  function advance(done: boolean) {
    let next = withTimeSpent(training);
    if (done && exercise && !result) {
      if (exercise.kind === 'routine') {
        next = { ...next, results: { ...next.results, [exercise.id]: { kind: 'routine', exerciseId: exercise.id, details: { completed: true } } } };
      } else if (exercise.kind === 'reflection') {
        const focusExerciseId = weakestResult(scoredResults(next))?.exerciseId;
        next = { ...next, results: { ...next.results, [exercise.id]: { kind: 'reflection', exerciseId: exercise.id, details: { focusExerciseId } } } };
      }
    }
    if (isLast) return finish(next);
    setEnteredAt(nowMs());
    commit({ ...next, index: next.index + 1 });
  }

  function finish(t: ActiveTraining) {
    const results: SessionResult[] = t.exerciseIds.flatMap((id) => {
      const ex = findExercise(program, id);
      const input = t.results[id];
      if (!ex || !input) return [];
      const scored = toSessionResult(ex, { ...input, durationSec: t.durations[id] });
      // An exercise opened and left without a dart is not a result.
      return SCORED.has(ex.kind) && scored.dartsThrown === 0 ? [] : [scored];
    });
    clearActiveTraining();
    if (results.length === 0) {
      router.back();
      return;
    }
    const reflection = results.find((r) => r.kind === 'reflection');
    const session: LocalSession = {
      clientId: t.clientId,
      programId: t.programId,
      startedAt: t.startedAt,
      finishedAt: new Date().toISOString(),
      reflection: reflection?.kind === 'reflection' ? reflection.details.note?.trim() || undefined : undefined,
      results,
    };
    addSession(session);
    const played = t.challenge ? t.results[t.exerciseIds[0]] : undefined;
    if (t.challenge && played) {
      // Sent in the background: the challenge screen shows it on its way, and it is kept if offline.
      void submitEntry(t.challenge.id, { ...played, durationSec: t.durations[played.exerciseId] });
      router.replace({ pathname: '/challenge/[id]', params: { id: t.challenge.id } });
      return;
    }
    router.replace({ pathname: '/session/[id]', params: { id: t.clientId } });
  }

  function close() {
    Alert.alert('Бэлтгэлийг зогсоох уу?', 'Гарвал нүүр хуудаснаас дараа үргэлжлүүлж болно.', [
      { text: 'Болих', style: 'cancel' },
      { text: 'Дуусгаж хадгалах', onPress: () => finish(withTimeSpent(training)) },
      {
        text: 'Гарах',
        onPress: () => {
          saveActiveTraining(withTimeSpent(training));
          router.back();
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      {Platform.OS !== 'web' ? <KeepScreenOn /> : null}
      <View style={styles.header}>
        <Row style={styles.spaceBetween}>
          <Pressable onPress={close} hitSlop={12} accessibilityLabel="Хаах" style={styles.closeButton}>
            <Icon name="close" size={22} color={Colors.text} />
          </Pressable>
          <Text variant="label">
            {challenge
              ? `Сорилт · ${challenge.opponent}`
              : single
                ? program.title
                : `Дасгал ${training.index + 1}/${training.exerciseIds.length}`}
            {stage && program.stages.length > 1 && !challenge ? ` · ${stage.title}` : ''}
          </Text>
          <ElapsedClock since={enteredAt} planned={exercise?.durationSec} />
        </Row>
        {!single ? <ProgressBar value={(training.index + 1) / training.exerciseIds.length} /> : null}
        <Text variant="title" style={styles.title}>
          {exercise?.title ?? 'Үл мэдэгдэх дасгал'}
        </Text>
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {exercise && SCORED.has(exercise.kind) ? (
            <Card style={styles.goal}>
              <Text variant="body" color={Colors.textMuted}>
                {exercise.description}
              </Text>
              {exercise.goal ? (
                <Text variant="body">
                  <Text variant="body" color={Colors.primary} style={styles.bold}>
                    Зорилго:{' '}
                  </Text>
                  {exercise.goal}
                </Text>
              ) : null}
            </Card>
          ) : null}

          {exercise?.kind === 'routine' ? (
            <RoutineStep
              key={exercise.id}
              exercise={exercise}
              completed={result?.kind === 'routine' && result.details.completed}
              onComplete={() =>
                setResult({ kind: 'routine', exerciseId: exercise.id, details: { completed: true } })
              }
            />
          ) : null}
          {exercise?.kind === 'bull_rounds' ? (
            <BullRoundsScorer
              exercise={exercise}
              rounds={result?.kind === 'bull_rounds' ? result.details.rounds : []}
              onChange={(rounds) => setResult({ kind: 'bull_rounds', exerciseId: exercise.id, details: { rounds } })}
            />
          ) : null}
          {exercise?.kind === 'target_sequence' ? (
            <TargetSequenceScorer
              exercise={exercise}
              throws={result?.kind === 'target_sequence' ? result.details.throws : []}
              onChange={(throws) =>
                setResult({ kind: 'target_sequence', exerciseId: exercise.id, details: { throws } })
              }
            />
          ) : null}
          {exercise?.kind === 'visit_sequence' ? (
            <VisitSequenceScorer
              exercise={exercise}
              missLimit={
                result?.kind === 'visit_sequence'
                  ? result.details.missLimit
                  : (challenge?.settings.missLimit ?? preferredMissLimit(exercise))
              }
              locked={!!challenge}
              throws={result?.kind === 'visit_sequence' ? result.details.throws : []}
              onChange={(details) => setResult({ kind: 'visit_sequence', exerciseId: exercise.id, details })}
            />
          ) : null}
          {exercise?.kind === 'checkout' ? (
            <CheckoutScorer
              exercise={exercise}
              finish={
                result?.kind === 'checkout'
                  ? result.details.finish
                  : (challenge?.settings.finish ?? preferredCheckoutFinish(exercise))
              }
              locked={!!challenge}
              visits={result?.kind === 'checkout' ? (result.details.visits ?? []) : []}
              onChange={(details) => setResult({ kind: 'checkout', exerciseId: exercise.id, details })}
            />
          ) : null}
          {exercise?.kind === 'setup_doubles' ? (
            <SetupDoublesScorer
              exercise={exercise}
              targets={
                result?.kind === 'setup_doubles'
                  ? result.details.targets
                  : (challenge?.settings.targets ?? preferredDoubleTargets(exercise))
              }
              locked={!!challenge}
              darts={result?.kind === 'setup_doubles' ? result.details.darts : []}
              onChange={(details) => setResult({ kind: 'setup_doubles', exerciseId: exercise.id, details })}
            />
          ) : null}
          {exercise?.kind === 'reflection' ? (
            <ReflectionStep
              exercise={exercise}
              results={scoredResults(training)}
              details={result?.kind === 'reflection' ? result.details : {}}
              onChange={(details) => setResult({ kind: 'reflection', exerciseId: exercise.id, details })}
            />
          ) : null}
          {!exercise ? (
            <Text variant="body" color={Colors.textMuted}>
              Энэ дасгалыг аппын энэ хувилбар дэмжихгүй байна. Алгасна уу.
            </Text>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <Row gap={Spacing.md} style={styles.footer}>
        <Button title="Алгасах" variant="secondary" onPress={() => advance(false)} style={styles.skip} />
        <Button
          title={isLast ? 'Дуусгах' : 'Дараах'}
          icon={isLast ? 'check' : 'next'}
          onPress={() => advance(true)}
          style={styles.flex}
        />
      </Row>
    </SafeAreaView>
  );
}

function ElapsedClock({ since, planned }: { since: number; planned?: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const elapsed = Math.max(0, (now - since) / 1000);
  const over = planned !== undefined && elapsed > planned;
  return (
    <Row gap={4}>
      <Icon name="timer" size={16} color={over ? Colors.primary : Colors.textMuted} />
      <Text variant="label" color={over ? Colors.primary : Colors.textMuted} style={styles.tabular}>
        {formatClock(elapsed)}
        {planned ? ` / ${formatClock(planned)}` : ''}
      </Text>
    </Row>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  flex: { flex: 1 },
  spaceBetween: { justifyContent: 'space-between' },
  header: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
    gap: Spacing.md,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  closeButton: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 24 },
  content: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xl,
    gap: Spacing.lg,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  goal: { gap: Spacing.sm },
  bold: { fontWeight: '700' },
  footer: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  skip: { paddingHorizontal: Spacing.xl },
  tabular: { fontVariant: ['tabular-nums'] },
});
