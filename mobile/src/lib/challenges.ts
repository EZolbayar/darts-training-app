import { checkoutTargets } from '@/lib/checkout';
import type { Challenge, ChallengeEntry, ChallengeSettings, Exercise, PublicUser } from '@/lib/types';

/**
 * Challenges between friends, as the server scores them (backend/src/social/challenge-rules.ts):
 * bull is won on points, the other exercises are races won by finishing in fewer darts.
 */
export const CHALLENGE_KINDS: ReadonlySet<Exercise['kind']> = new Set([
  'bull_rounds',
  'target_sequence',
  'visit_sequence',
  'checkout',
  'setup_doubles',
]);

export const displayName = (user: PublicUser) =>
  user.name?.trim() || (user.username ? `@${user.username}` : 'Тоглогч');

export const initialOf = (user: PublicUser) => (user.name?.trim() || user.username || '?').slice(0, 1).toUpperCase();

/** A new challenge starts from the exercise's defaults. */
export function defaultSettings(exercise: Exercise): ChallengeSettings {
  switch (exercise.kind) {
    case 'checkout':
      return { finish: exercise.config.finish.default };
    case 'visit_sequence':
      return { missLimit: exercise.config.missLimit.default };
    case 'setup_doubles':
      return { targets: exercise.config.targets };
    default:
      return {};
  }
}

/** Targets or totals in a full run; null for bull, which has no end to race to. */
export function targetCount(exercise: Exercise, settings: ChallengeSettings): number | null {
  switch (exercise.kind) {
    case 'checkout':
      return checkoutTargets(exercise.config.start, settings.finish ?? exercise.config.finish.default).length;
    case 'visit_sequence':
    case 'target_sequence':
      return exercise.config.targets.length;
    case 'setup_doubles':
      return (settings.targets ?? exercise.config.targets).length;
    default:
      return null;
  }
}

export function settingsLabel(exercise: Exercise, settings: ChallengeSettings): string {
  switch (exercise.kind) {
    case 'checkout':
      return `${exercise.config.start}-ээс ${settings.finish} хүртэл гараа`;
    case 'visit_sequence':
      return `1–20 сектор · ${settings.missLimit} алдвал дахин эхэлнэ`;
    case 'setup_doubles': {
      const targets = settings.targets ?? [];
      const inOrder = targets.length === 20 && targets.every((n, i) => n === i + 1);
      return inOrder ? '80 + зах, D1–D20 дарааллаар' : `80 + ${targets.map((n) => `D${n}`).join(' → ')}`;
    }
    case 'target_sequence':
      return 'D1-ээс D20 хүртэл';
    case 'bull_rounds':
      return `${exercise.config.rounds * exercise.config.dartsPerRound} сум бух руу`;
    default:
      return '';
  }
}

export function rulesLabel(exercise: Exercise): string {
  return exercise.kind === 'bull_rounds'
    ? 'Их оноо авсан нь ялна: bullseye 50, 25-ын тойрог 25.'
    : 'Цөөн сумаар дуусгасан нь ялна. Хэн ч дуусгаагүй бол хол явсан нь ялна.';
}

/** The entry's result in a few words: points for bull, darts or how far for the races. */
export function entryLabel(exercise: Exercise | undefined, settings: ChallengeSettings, entry: ChallengeEntry): string {
  if (exercise?.kind === 'bull_rounds') return `${entry.points} оноо`;
  if (entry.completed) return `${entry.dartsThrown} сумаар дуусгасан`;
  const total = exercise ? targetCount(exercise, settings) : null;
  return `${entry.progress}/${total ?? '?'} · ${entry.dartsThrown} сум`;
}

export type ChallengeState = 'yourTurn' | 'waiting' | 'won' | 'lost' | 'draw' | 'declined' | 'cancelled';

export function challengeState(challenge: Challenge, userId: string): ChallengeState {
  if (challenge.status === 'declined') return 'declined';
  if (challenge.status === 'cancelled') return 'cancelled';
  if (challenge.status === 'completed') {
    if (challenge.winnerId === null) return 'draw';
    return challenge.winnerId === userId ? 'won' : 'lost';
  }
  return challenge.entries.some((e) => e.userId === userId) ? 'waiting' : 'yourTurn';
}

export const STATE_LABEL: Record<ChallengeState, string> = {
  yourTurn: 'Таны ээлж',
  waiting: 'Найзын ээлж',
  won: 'Ялсан',
  lost: 'Ялагдсан',
  draw: 'Тэнцсэн',
  declined: 'Татгалзсан',
  cancelled: 'Цуцлагдсан',
};

export const otherPlayer = (challenge: Challenge, userId: string) =>
  challenge.challenger.id === userId ? challenge.opponent : challenge.challenger;
