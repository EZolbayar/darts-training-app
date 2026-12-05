import { z } from 'zod';

const email = z
  .email()
  .max(254)
  .transform((value) => value.trim().toLowerCase());

export const registerSchema = z.object({
  email,
  // Length rules apply at sign-up only, so passwords set under older rules still sign in.
  password: z.string().min(8, 'Нууц үг хамгийн багадаа 8 тэмдэгт байна').max(200),
  name: z.string().trim().min(1).max(80).optional(),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email,
  password: z.string().min(1).max(200),
});
export type LoginInput = z.infer<typeof loginSchema>;
