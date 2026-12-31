import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { findExercise, PROGRAMS } from '../program/program.data.js';
import type { Exercise } from '../program/program.types.js';
import {
  ScoringError,
  scoreBullRounds,
  scoreCheckout,
  scoreSetupDoubles,
  scoreTargetSequence,
  scoreVisitSequence,
  type ResultSummary,
} from './scoring.js';
import type { CreateSession, ExerciseResultInput, ListSessionsQuery } from './sessions.schemas.js';
import { decodeCursor, SessionsRepository, type NewResult, type SessionWithResults } from './sessions.repository.js';

/** The API shape: no user id, results without their internal ids. */
export function toSessionResponse({ userId: _userId, results, ...session }: SessionWithResults) {
  return {
    ...session,
    results: results.map(({ id: _id, sessionId: _sessionId, position: _position, ...result }) => result),
  };
}

@Injectable()
export class SessionsService {
  constructor(private readonly sessions: SessionsRepository) {}

  async create(userId: string, input: CreateSession) {
    if (!PROGRAMS[input.programId]) throw new BadRequestException(`Unknown program "${input.programId}"`);
    const results = input.results.map((result) => this.score(input.programId, result));
    const { session, created } = await this.sessions.create(
      userId,
      {
        clientId: input.clientId,
        programId: input.programId,
        startedAt: input.startedAt,
        finishedAt: input.finishedAt ?? null,
        reflection: input.reflection ?? null,
      },
      results,
    );
    return { session: toSessionResponse(session), created };
  }

  async list(userId: string, { limit, cursor }: ListSessionsQuery) {
    const after = cursor ? decodeCursor(cursor) : null;
    if (cursor && !after) throw new BadRequestException('Invalid cursor');
    const page = await this.sessions.page(userId, limit, after);
    return { items: page.items.map(toSessionResponse), nextCursor: page.nextCursor };
  }

  async get(userId: string, id: string) {
    const session = await this.sessions.findById(userId, id);
    if (!session) throw new NotFoundException('Session not found');
    return toSessionResponse(session);
  }

  async delete(userId: string, id: string) {
    if (!(await this.sessions.delete(userId, id))) throw new NotFoundException('Session not found');
  }

  /** Scores on the server from the raw throws: the client's own totals are not trusted. */
  private score(programId: string, input: ExerciseResultInput): NewResult {
    const exercise = findExercise(programId, input.exerciseId);
    if (!exercise) throw new BadRequestException(`Unknown exercise "${input.exerciseId}"`);
    if (exercise.kind !== input.kind) {
      throw new BadRequestException(`Exercise "${input.exerciseId}" is ${exercise.kind}, not ${input.kind}`);
    }
    try {
      return {
        exerciseId: input.exerciseId,
        kind: input.kind,
        durationSec: input.durationSec ?? null,
        details: input.details,
        ...summarize(exercise, input),
      };
    } catch (error) {
      if (error instanceof ScoringError) throw new BadRequestException(`${input.exerciseId}: ${error.message}`);
      throw error;
    }
  }
}

/** Scores a result from its raw darts; throws ScoringError when they break the exercise's rules. */
export function summarize(exercise: Exercise, input: ExerciseResultInput): ResultSummary {
  if (input.kind === 'bull_rounds' && exercise.kind === 'bull_rounds') {
    return scoreBullRounds(input.details, exercise.config);
  }
  if (input.kind === 'target_sequence' && exercise.kind === 'target_sequence') {
    return scoreTargetSequence(input.details, exercise.config);
  }
  if (input.kind === 'visit_sequence' && exercise.kind === 'visit_sequence') {
    return scoreVisitSequence(input.details, exercise.config);
  }
  if (input.kind === 'checkout' && exercise.kind === 'checkout') {
    return scoreCheckout(input.details, exercise.config);
  }
  if (input.kind === 'setup_doubles' && exercise.kind === 'setup_doubles') {
    return scoreSetupDoubles(input.details);
  }
  const completed = input.kind === 'routine' ? input.details.completed : true;
  return { dartsThrown: 0, hits: 0, misses: 0, completed, goalMet: completed };
}
