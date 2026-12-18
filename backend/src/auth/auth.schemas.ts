import { z } from 'zod';

const email = z
  .email('Имэйл хаяг буруу байна')
  .max(254, 'Имэйл хаяг хэт урт байна')
  .transform((value) => value.trim().toLowerCase());

export const registerSchema = z.object({
  email,
  // Length rules apply at sign-up only, so passwords set under older rules still sign in.
  password: z.string().min(8, 'Нууц үг хамгийн багадаа 8 тэмдэгт байна').max(200, 'Нууц үг хэт урт байна'),
  name: z.string().trim().min(1, 'Нэрээ оруулна уу').max(80, 'Нэр хэт урт байна').optional(),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Нууц үгээ оруулна уу').max(200, 'Нууц үг хэт урт байна'),
});
export type LoginInput = z.infer<typeof loginSchema>;
