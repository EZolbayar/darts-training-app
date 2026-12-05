import { sql } from 'drizzle-orm';
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

const createdAt = () =>
  integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`);

export const users = sqliteTable('users', {
  id: text().primaryKey(),
  email: text().notNull().unique(),
  name: text(),
  passwordHash: text('password_hash').notNull(),
  createdAt: createdAt(),
});

export const trainingSessions = sqliteTable(
  'training_sessions',
  {
    id: text().primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** Generated on the device: makes uploads idempotent when the app retries a sync. */
    clientId: text('client_id').notNull(),
    programId: text('program_id').notNull(),
    startedAt: integer('started_at', { mode: 'timestamp_ms' }).notNull(),
    finishedAt: integer('finished_at', { mode: 'timestamp_ms' }),
    reflection: text(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('training_sessions_user_client_idx').on(t.userId, t.clientId),
    index('training_sessions_user_started_idx').on(t.userId, t.startedAt),
  ],
);

export const exerciseResults = sqliteTable(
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
    completed: integer({ mode: 'boolean' }).notNull().default(false),
    goalMet: integer('goal_met', { mode: 'boolean' }).notNull().default(false),
    durationSec: integer('duration_sec'),
    details: text({ mode: 'json' }).notNull(),
  },
  (t) => [index('exercise_results_session_idx').on(t.sessionId, t.position)],
);

export type UserRow = typeof users.$inferSelect;
export type TrainingSessionRow = typeof trainingSessions.$inferSelect;
export type ExerciseResultRow = typeof exerciseResults.$inferSelect;
