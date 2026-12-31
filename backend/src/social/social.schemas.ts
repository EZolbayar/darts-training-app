import { z } from 'zod';
import { usernameSchema } from '../auth/auth.schemas.js';

export const idSchema = z.uuid();

export const searchQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .transform((value) => value.replace(/^@/, '').toLowerCase())
    .pipe(z.string().min(1, 'Хайх нэрээ оруулна уу').max(20)),
});
export type SearchQuery = z.infer<typeof searchQuerySchema>;

export const friendRequestSchema = z.object({ username: usernameSchema });
export type FriendRequestInput = z.infer<typeof friendRequestSchema>;

export const createChallengeSchema = z.object({
  opponentId: z.uuid(),
  exerciseId: z.string().trim().min(1).max(64),
  settings: z
    .object({
      finish: z.int().min(2).max(170).optional(),
      missLimit: z.int().min(1).max(100).optional(),
      targets: z.array(z.int().min(1).max(20)).min(1).max(20).optional(),
    })
    .default({}),
});
export type CreateChallengeInput = z.infer<typeof createChallengeSchema>;
