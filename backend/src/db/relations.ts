import { defineRelations } from 'drizzle-orm';
import * as schema from './schema.js';

export const relations = defineRelations(schema, (r) => ({
  users: { sessions: r.many.trainingSessions() },
  trainingSessions: {
    user: r.one.users({ from: r.trainingSessions.userId, to: r.users.id }),
    results: r.many.exerciseResults(),
  },
  exerciseResults: {
    session: r.one.trainingSessions({ from: r.exerciseResults.sessionId, to: r.trainingSessions.id }),
  },
  challenges: {
    challenger: r.one.users({ from: r.challenges.challengerId, to: r.users.id }),
    opponent: r.one.users({ from: r.challenges.opponentId, to: r.users.id }),
    entries: r.many.challengeEntries(),
  },
  challengeEntries: {
    challenge: r.one.challenges({ from: r.challengeEntries.challengeId, to: r.challenges.id }),
  },
}));
