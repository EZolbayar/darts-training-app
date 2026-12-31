import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Avatar, StatePill } from '@/components/social';
import { Button, Card, Row, Screen, Text } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { api } from '@/lib/api';
import {
  challengeState,
  displayName,
  entryLabel,
  otherPlayer,
  rulesLabel,
  settingsLabel,
  type ChallengeState,
} from '@/lib/challenges';
import { confirmAction } from '@/lib/confirm';
import { formatDateTime } from '@/lib/format';
import type { Challenge, ChallengeEntry, Exercise, PublicUser } from '@/lib/types';
import { useAuth } from '@/state/auth';
import { findAnyExercise, usePrograms } from '@/state/program';
import { useOnFocus, useSocial } from '@/state/social';
import { loadActiveTraining, newTraining, saveActiveTraining } from '@/state/training';

const BANNER: Record<ChallengeState, (other: string) => string> = {
  yourTurn: () => 'Таны ээлж: дасгалаа тоглоход үр дүн тань автоматаар илгээгдэнэ.',
  waiting: (other) => `${other} тоглохыг хүлээж байна.`,
  won: () => 'Та ялсан!',
  lost: (other) => `${other} ялсан.`,
  draw: () => 'Тэнцсэн.',
  declined: () => 'Сорилтоос татгалзсан.',
  cancelled: () => 'Сорилтыг цуцалсан.',
};

export default function ChallengeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state: auth } = useAuth();
  const programs = usePrograms();
  const { challenges, call, putChallenge, refresh, pendingEntries, entryErrors, loading } = useSocial();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'decline' | 'cancel' | null>(null);
  const pending = pendingEntries.has(id);

  useOnFocus(() => {
    // An entry still on its way brings the challenge back with it; loading now could show it older.
    if (pending) return;
    call((t) => api.challenge(t, id))
      .then((c) => {
        putChallenge(c);
        setError(null);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Алдаа гарлаа'));
  });

  const challenge = challenges?.find((c) => c.id === id);
  const me = auth.status === 'signedIn' ? auth.user : null;

  if (!challenge || !me) {
    return (
      <Screen edges={[]}>
        <Stack.Screen options={{ title: 'Сорилт' }} />
        <Text variant="body" color={error ? Colors.miss : Colors.textMuted}>
          {error ?? (pending ? 'Таны үр дүнг илгээж байна…' : 'Ачаалж байна…')}
        </Text>
        {pending ? <Button title="Дахин илгээх" icon="sync" loading={loading} onPress={() => void refresh()} /> : null}
      </Screen>
    );
  }

  const other = otherPlayer(challenge, me.id);
  const exercise = findAnyExercise(programs, challenge.exerciseId);
  const state = challengeState(challenge, me.id);
  const mine = challenge.entries.find((e) => e.userId === me.id);
  const theirs = challenge.entries.find((e) => e.userId === other.id);
  const isOpponent = challenge.opponent.id === me.id;

  async function play() {
    const ongoing = loadActiveTraining();
    if (ongoing && ongoing.challenge?.id !== challenge!.id) {
      const ok = await confirmAction(
        'Дуусаагүй бэлтгэл байна',
        'Сорилтыг эхлүүлбэл өмнөх бэлтгэлийн бүртгэл устна.',
        'Эхлүүлэх',
        true,
      );
      if (!ok) return;
    }
    if (!ongoing || ongoing.challenge?.id !== challenge!.id) {
      saveActiveTraining(
        newTraining(challenge!.programId, [challenge!.exerciseId], {
          id: challenge!.id,
          settings: challenge!.settings,
          opponent: displayName(other),
        }),
      );
    }
    router.push({ pathname: '/train', params: { resume: '1' } });
  }

  async function act(kind: 'decline' | 'cancel') {
    const ok = await confirmAction(
      kind === 'decline' ? 'Сорилтоос татгалзах уу?' : 'Сорилтыг цуцлах уу?',
      kind === 'decline' ? `${displayName(other)}-д мэдэгдэнэ.` : 'Найз тань энэ сорилтыг тоглох боломжгүй болно.',
      kind === 'decline' ? 'Татгалзах' : 'Цуцлах',
      true,
    );
    if (!ok) return;
    setBusy(kind);
    setError(null);
    try {
      putChallenge(
        await call((t) => (kind === 'decline' ? api.declineChallenge(t, id) : api.cancelChallenge(t, id))),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Алдаа гарлаа');
    } finally {
      setBusy(null);
    }
  }

  const finished = challenge.status === 'completed';

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: 'Сорилт' }} />
      <Card>
        <Row style={styles.spaceBetween}>
          <Text variant="heading" style={styles.flex}>
            {exercise?.title ?? challenge.exerciseId}
          </Text>
          <StatePill state={state} />
        </Row>
        {exercise ? <Text variant="subheading">{settingsLabel(exercise, challenge.settings)}</Text> : null}
        {exercise ? (
          <Text variant="body" color={Colors.textMuted}>
            {rulesLabel(exercise)}
          </Text>
        ) : null}
        <Text variant="caption">
          {displayName(challenge.challenger)} илгээсэн · {formatDateTime(challenge.createdAt)}
        </Text>
      </Card>

      <View style={[styles.banner, finished && state === 'won' && styles.bannerWon]}>
        {finished ? <Icon name="trophy" size={22} color={state === 'won' ? Colors.primary : Colors.textMuted} /> : null}
        <Text variant="subheading" style={styles.flex} color={state === 'won' ? Colors.primary : Colors.text}>
          {BANNER[state](displayName(other))}
        </Text>
      </View>

      <Row gap={Spacing.md} style={styles.players}>
        <PlayerCard
          label="Та"
          user={me}
          entry={mine}
          exercise={exercise}
          challenge={challenge}
          winner={finished && challenge.winnerId === me.id}
          note={pending ? 'Илгээж байна…' : 'Тоглоогүй'}
        />
        <PlayerCard
          label={displayName(other)}
          user={other}
          entry={theirs}
          exercise={exercise}
          challenge={challenge}
          winner={finished && challenge.winnerId === other.id}
          note={challenge.status === 'open' ? 'Тоглоогүй' : '—'}
        />
      </Row>

      {pending ? (
        <Card>
          <Text variant="body" color={Colors.textMuted}>
            Таны үр дүн сервер рүү илгээгдээгүй байна. Холболт сэргэхэд автоматаар илгээгдэнэ.
          </Text>
          <Button title="Одоо илгээх" icon="sync" variant="secondary" loading={loading} onPress={() => void refresh()} />
        </Card>
      ) : null}
      {entryErrors[id] ? (
        <Text variant="body" color={Colors.miss}>
          Үр дүнг хүлээж авсангүй: {entryErrors[id]}
        </Text>
      ) : null}
      {error ? (
        <Text variant="body" color={Colors.miss}>
          {error}
        </Text>
      ) : null}

      {state === 'yourTurn' && !pending ? (
        <Button title="Одоо тоглох" icon="play" size="lg" onPress={() => void play()} />
      ) : null}
      {challenge.status === 'open' && isOpponent && !mine && !pending ? (
        <Button
          title="Татгалзах"
          variant="secondary"
          loading={busy === 'decline'}
          disabled={busy !== null}
          onPress={() => void act('decline')}
        />
      ) : null}
      {challenge.status === 'open' && !isOpponent ? (
        <Button
          title="Сорилтыг цуцлах"
          variant="ghost"
          loading={busy === 'cancel'}
          disabled={busy !== null}
          onPress={() => void act('cancel')}
        />
      ) : null}
      {challenge.status !== 'open' ? (
        <Button
          title="Дахин сорилт илгээх"
          icon="replay"
          variant="secondary"
          onPress={() =>
            router.push({ pathname: '/challenge/new', params: { opponent: other.id, exercise: challenge.exerciseId } })
          }
        />
      ) : null}
    </Screen>
  );
}

function PlayerCard({
  label,
  user,
  entry,
  exercise,
  challenge,
  winner,
  note,
}: {
  label: string;
  user: PublicUser;
  entry: ChallengeEntry | undefined;
  exercise: Exercise | undefined;
  challenge: Challenge;
  winner: boolean;
  note: string;
}) {
  return (
    <View style={[styles.player, winner && styles.playerWinner]}>
      <Avatar user={user} size={48} />
      <Text variant="label" numberOfLines={1}>
        {label}
      </Text>
      {entry ? (
        <>
          <Text variant="heading" style={styles.center} color={winner ? Colors.hit : Colors.text}>
            {entryLabel(exercise, challenge.settings, entry)}
          </Text>
          <Text variant="caption">
            {entry.hits} онолт · {entry.dartsThrown} сум
          </Text>
        </>
      ) : (
        <Text variant="body" color={Colors.textFaint}>
          {note}
        </Text>
      )}
      {winner ? <Icon name="trophy" size={20} color={Colors.primary} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  spaceBetween: { justifyContent: 'space-between', gap: Spacing.md },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: Colors.surfaceAlt,
  },
  bannerWon: { backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.primary },
  players: { alignItems: 'stretch' },
  player: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.xs,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  playerWinner: { borderColor: Colors.hit },
});
