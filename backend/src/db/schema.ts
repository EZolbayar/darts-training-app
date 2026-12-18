import { boolean, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';

/** Every time is a `timestamptz`: stored in UTC, read back as a `Date`. */
const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

const createdAt = () => timestamptz('created_at').notNull().defaultNow();

export const users = pgTable('users', {
  id: text().primaryKey(),
  email: text().notNull().unique(),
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

export type UserRow = typeof users.$inferSelect;
export type TrainingSessionRow = typeof trainingSessions.$inferSelect;
export type ExerciseResultRow = typeof exerciseResults.$inferSelect;
