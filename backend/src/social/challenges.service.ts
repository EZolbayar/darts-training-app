import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { findAnyExercise, findExercise } from '../program/program.data.js';
import { ScoringError } from '../sessions/scoring.js';
import type { ExerciseResultInput } from '../sessions/sessions.schemas.js';
import { summarize } from '../sessions/sessions.service.js';
import { UsersRepository, type PublicUser } from '../users/users.repository.js';
import {
  CHALLENGE_KINDS,
  challengeSettings,
  compareEntries,
  entryScore,
  usesSettings,
  type ChallengeSettings,
} from './challenge-rules.js';
import { ChallengesRepository, type ChallengeWithEntries } from './challenges.repository.js';
import { FriendsService } from './friends.service.js';
import type { CreateChallengeInput } from './social.schemas.js';

const unknownUser = (id: string): PublicUser => ({ id, username: null, name: null });

const CLOSED: Record<string, string> = {
  completed: 'Энэ сорилт дууссан',
  declined: 'Энэ сорилтоос татгалзсан',
  cancelled: 'Энэ сорилт цуцлагдсан',
};

@Injectable()
export class ChallengesService {
  constructor(
    private readonly challenges: ChallengesRepository,
    private readonly friends: FriendsService,
    private readonly users: UsersRepository,
  ) {}

  async create(userId: string, input: CreateChallengeInput) {
    const found = findAnyExercise(input.exerciseId);
    if (!found || !CHALLENGE_KINDS.has(found.exercise.kind)) {
      throw new BadRequestException('Энэ дасгалаар сорилт хийх боломжгүй');
    }
    if (input.opponentId === userId) throw new BadRequestException('Өөртөө сорилт илгээх боломжгүй');
    if (!(await this.friends.areFriends(userId, input.opponentId))) {
      throw new ForbiddenException('Зөвхөн найздаа сорилт илгээнэ');
    }
    let settings: ChallengeSettings;
    try {
      settings = challengeSettings(found.exercise, input.settings);
    } catch (error) {
      if (error instanceof ScoringError) throw new BadRequestException(error.message);
      throw error;
    }
    const challenge = await this.challenges.create({
      challengerId: userId,
      opponentId: input.opponentId,
      programId: found.program.id,
      exerciseId: found.exercise.id,
      settings,
    });
    return (await this.views([challenge]))[0];
  }

  async list(userId: string) {
    return this.views(await this.challenges.forUser(userId));
  }

  async get(userId: string, id: string) {
    return (await this.views([await this.participantOf(userId, id)]))[0];
  }

  /** Scores the player's go from its raw darts; the second entry decides the winner. */
  async submit(userId: string, id: string, input: ExerciseResultInput) {
    const challenge = await this.participantOf(userId, id);
    if (challenge.status !== 'open') throw new ConflictException(CLOSED[challenge.status]);
    if (challenge.entries.some((e) => e.userId === userId)) {
      throw new ConflictException('Та энэ сорилтыг аль хэдийн тоглосон');
    }
    const exercise = findExercise(challenge.programId, challenge.exerciseId);
    if (!exercise || input.exerciseId !== exercise.id || input.kind !== exercise.kind) {
      throw new BadRequestException('Энэ сорилтын дасгалын үр дүн биш байна');
    }
    if (!usesSettings(challenge.settings as ChallengeSettings, input)) {
      throw new BadRequestException('Сорилтын тохиргоогоор тоглоогүй байна');
    }
    let summary;
    try {
      summary = summarize(exercise, input);
    } catch (error) {
      if (error instanceof ScoringError) throw new BadRequestException(`${input.exerciseId}: ${error.message}`);
      throw error;
    }
    if (summary.dartsThrown === 0) throw new BadRequestException('Нэг ч сум шидээгүй байна');
    const score = entryScore(exercise, input, summary);
    await this.challenges.addEntry(
      id,
      { userId, ...score, durationSec: input.durationSec ?? null, details: input.details },
      (row, [first, second]) => {
        const order = compareEntries(exercise.kind, first, second);
        return order === 0 ? null : order > 0 ? first.userId : second.userId;
      },
    );
    return this.get(userId, id);
  }

  /** The opponent turns it down, before playing it. */
  async decline(userId: string, id: string) {
    const challenge = await this.participantOf(userId, id);
    if (challenge.opponentId !== userId) throw new ForbiddenException('Зөвхөн сорилт хүлээн авсан тоглогч татгалзана');
    if (challenge.status !== 'open') throw new ConflictException(CLOSED[challenge.status]);
    if (challenge.entries.some((e) => e.userId === userId)) {
      throw new ConflictException('Тоглосон сорилтоос татгалзах боломжгүй');
    }
    await this.challenges.setStatus(id, 'declined');
    return this.get(userId, id);
  }

  /** The challenger takes it back, while it is open. */
  async cancel(userId: string, id: string) {
    const challenge = await this.participantOf(userId, id);
    if (challenge.challengerId !== userId) throw new ForbiddenException('Зөвхөн сорилт илгээсэн тоглогч цуцална');
    if (challenge.status !== 'open') throw new ConflictException(CLOSED[challenge.status]);
    await this.challenges.setStatus(id, 'cancelled');
    return this.get(userId, id);
  }

  record(userId: string, opponentId?: string) {
    return this.challenges.record(userId, opponentId);
  }

  private async participantOf(userId: string, id: string): Promise<ChallengeWithEntries> {
    const challenge = await this.challenges.findById(id);
    if (!challenge || (challenge.challengerId !== userId && challenge.opponentId !== userId)) {
      throw new NotFoundException('Сорилт олдсонгүй');
    }
    return challenge;
  }

  private async views(rows: ChallengeWithEntries[]) {
    const people = await this.users.publicUsers(rows.flatMap((c) => [c.challengerId, c.opponentId]));
    return rows.map(({ challengerId, opponentId, entries, ...challenge }) => ({
      ...challenge,
      challenger: people.get(challengerId) ?? unknownUser(challengerId),
      opponent: people.get(opponentId) ?? unknownUser(opponentId),
      entries: entries.map(({ id: _id, challengeId: _challengeId, details: _details, ...entry }) => entry),
    }));
  }
}
