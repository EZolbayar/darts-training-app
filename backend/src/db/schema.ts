import { boolean, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';

/** Every time is a `timestamptz`: stored in UTC, read back as a `Date`. */
const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

const createdAt = () => timestamptz('created_at').notNull().defaultNow();

export const users = pgTable('users', {
  id: text().primaryKey(),
  email: text().notNull().unique(),
  /** Lowercase handle friends find each other by; null for accounts made before handles. */
  username: text().unique(),
  name: text(),
  passwordHash: text('password_hash').notNull(),
  createdAt: createdAt(),
});

export const trainingSessions = pgTable(
  'training_sessions',
  {
    id: text().primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** Generated on the device: makes uploads idempotent when the app retries a sync. */
    clientId: text('client_id').notNull(),
    programId: text('program_id').notNull(),
    startedAt: timestamptz('started_at').notNull(),
    finishedAt: timestamptz('finished_at'),
    reflection: text(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('training_sessions_user_client_idx').on(t.userId, t.clientId),
    index('training_sessions_user_started_idx').on(t.userId, t.startedAt),
  ],
);

export const exerciseResults = pgTable(
  'exercise_results',
  {
    id: text().primaryKey(),
    sessionId: text('session_id')
      .notNull()
      .references(() => trainingSessions.id, { onDelete: 'cascade' }),
    position: integer().notNull(),
    exerciseId: text('exercise_id').notNull(),
    kind: text().notNull(),
    dartsThrown: integer('darts_thrown').notNull().default(0),
    hits: integer().notNull().default(0),
    misses: integer().notNull().default(0),
    completed: boolean().notNull().default(false),
    goalMet: boolean('goal_met').notNull().default(false),
    durationSec: integer('duration_sec'),
    details: jsonb().notNull(),
  },
  (t) => [index('exercise_results_session_idx').on(t.sessionId, t.position)],
);

/** A friend request while `pending`; the friendship once `accepted`. One row per pair, either direction. */
export const friendships = pgTable(
  'friendships',
  {
    id: text().primaryKey(),
    requesterId: text('requester_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    addresseeId: text('addressee_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    status: text().$type<'pending' | 'accepted'>().notNull(),
    createdAt: createdAt(),
    respondedAt: timestamptz('responded_at'),
  },
  (t) => [
    uniqueIndex('friendships_pair_idx').on(t.requesterId, t.addresseeId),
    index('friendships_addressee_idx').on(t.addresseeId),
  ],
);

/** One exercise, the same settings for both players, each playing it once in their own time. */
export const challenges = pgTable(
  'challenges',
  {
    id: text().primaryKey(),
    challengerId: text('challenger_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    opponentId: text('opponent_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    programId: text('program_id').notNull(),
    exerciseId: text('exercise_id').notNull(),
    /** What the exercise lets a player pick, fixed for both: { finish } | { missLimit } | { targets } | {}. */
    settings: jsonb().notNull(),
    status: text().$type<'open' | 'completed' | 'declined' | 'cancelled'>().notNull(),
    /** Set when completed; null then means a draw. */
    winnerId: text('winner_id'),
    createdAt: createdAt(),
    completedAt: timestamptz('completed_at'),
  },
  (t) => [
    index('challenges_challenger_idx').on(t.challengerId, t.createdAt),
    index('challenges_opponent_idx').on(t.opponentId, t.createdAt),
  ],
);

/** A player's go at a challenge, scored on the server from the raw darts. */
export const challengeEntries = pgTable(
  'challenge_entries',
  {
    id: text().primaryKey(),
    challengeId: text('challenge_id')
      .notNull()
      .references(() => challenges.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    dartsThrown: integer('darts_thrown').notNull(),
    hits: integer().notNull(),
    misses: integer().notNull(),
    completed: boolean().notNull(),
    /** Targets cleared or totals finished: how far the player got. */
    progress: integer().notNull(),
    /** Bull points (25 and 50); 0 for the other exercises. */
    points: integer().notNull(),
    durationSec: integer('duration_sec'),
    details: jsonb().notNull(),
    submittedAt: timestamptz('submitted_at').notNull().defaultNow(),
  },
  (t) => [uniqueIndex('challenge_entries_player_idx').on(t.challengeId, t.userId)],
);

export type UserRow = typeof users.$inferSelect;
export type FriendshipRow = typeof friendships.$inferSelect;
export type ChallengeRow = typeof challenges.$inferSelect;
export type ChallengeEntryRow = typeof challengeEntries.$inferSelect;
export type TrainingSessionRow = typeof trainingSessions.$inferSelect;
export type ExerciseResultRow = typeof exerciseResults.$inferSelect;
