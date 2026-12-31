import { z } from 'zod';

const isoDate = z.iso.datetime({ offset: true }).transform((value) => new Date(value));
const exerciseId = z.string().trim().min(1).max(64);
const durationSec = z.int().min(0).max(6 * 3600).optional();
const throws = z.array(z.object({ target: z.int().min(1).max(25), hit: z.boolean() })).max(5000);

export const resultSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('routine'),
    exerciseId,
    durationSec,
    details: z.object({ completed: z.boolean() }),
  }),
  z.object({
    kind: z.literal('bull_rounds'),
    exerciseId,
    durationSec,
    details: z.object({
      rounds: z.array(z.array(z.enum(['miss', 'outer', 'inner'])).min(1).max(10)).max(500),
    }),
  }),
  z.object({
    kind: z.literal('target_sequence'),
    exerciseId,
    durationSec,
    details: z.object({ throws }),
  }),
  z.object({
    kind: z.literal('visit_sequence'),
    exerciseId,
    durationSec,
    details: z.object({ missLimit: z.int().min(1).max(100), throws }),
  }),
  z.object({
    kind: z.literal('checkout'),
    exerciseId,
    durationSec,
    // Per visit: 0 when it did not finish the total, else the darts it took.
    details: z.object({ finish: z.int().min(2).max(170), visits: z.array(z.int().min(0).max(10)).max(2000) }),
  }),
  z.object({
    kind: z.literal('setup_doubles'),
    exerciseId,
    durationSec,
    details: z.object({
      targets: z
        .array(z.int().min(1).max(20))
        .min(1)
        .max(20)
        .refine((t) => new Set(t).size === t.length, 'Each double may be picked once'),
      // T: treble 20, S: single 20, O: anything else; then at the double H: hit, M: miss.
      darts: z.array(z.enum(['T', 'S', 'O', 'H', 'M'])).max(5000),
    }),
  }),
  z.object({
    kind: z.literal('reflection'),
    exerciseId,
    durationSec,
    details: z.object({
      note: z.string().max(4000).optional(),
      focusExerciseId: z.string().max(64).optional(),
    }),
  }),
]);

export const createSessionSchema = z
  .object({
    clientId: z.uuid(),
    programId: z.string().trim().min(1).max(64),
    startedAt: isoDate,
    finishedAt: isoDate.optional(),
    reflection: z.string().max(4000).optional(),
    results: z.array(resultSchema).min(1).max(50),
  })
  .refine((s) => !s.finishedAt || s.finishedAt >= s.startedAt, {
    path: ['finishedAt'],
    message: 'finishedAt must not be before startedAt',
  })
  .refine((s) => new Set(s.results.map((r) => r.exerciseId)).size === s.results.length, {
    path: ['results'],
    message: 'Each exercise may appear once per session',
  });

export type CreateSession = z.infer<typeof createSessionSchema>;
export type ExerciseResultInput = CreateSession['results'][number];

export const listSessionsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().max(200).optional(),
});

export type ListSessionsQuery = z.infer<typeof listSessionsQuerySchema>;

export const sessionIdSchema = z.uuid();
