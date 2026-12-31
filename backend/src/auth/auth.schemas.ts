import { z } from 'zod';

const email = z
  .email('Имэйл хаяг буруу байна')
  .max(254, 'Имэйл хаяг хэт урт байна')
  .transform((value) => value.trim().toLowerCase());

/** A handle: lowercase, 3 to 20 of a-z, 0-9 and _. A leading @ is dropped. */
export const usernameSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/^@/, '').toLowerCase())
  .pipe(
    z
      .string()
      .regex(/^[a-z0-9_]{3,20}$/, 'Хэрэглэгчийн нэр 3-20 тэмдэгт: латин үсэг, тоо, доогуур зураас (_)'),
  );

const newPassword = z
  .string()
  .min(8, 'Нууц үг хамгийн багадаа 8 тэмдэгт байна')
  .max(200, 'Нууц үг хэт урт байна');

export const registerSchema = z.object({
  email,
  username: usernameSchema,
  // Length rules apply at sign-up only, so passwords set under older rules still sign in.
  password: newPassword,
  name: z.string().trim().min(1, 'Нэрээ оруулна уу').max(80, 'Нэр хэт урт байна').optional(),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  /** An email, or a username with or without its @. */
  login: z
    .string()
    .trim()
    .min(1, 'Имэйл эсвэл хэрэглэгчийн нэрээ оруулна уу')
    .max(254, 'Хэт урт байна')
    .transform((value) => value.replace(/^@/, '').toLowerCase()),
  password: z.string().min(1, 'Нууц үгээ оруулна уу').max(200, 'Нууц үг хэт урт байна'),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const updateProfileSchema = z
  .object({
    name: z.string().trim().max(80, 'Нэр хэт урт байна').nullable().optional(),
    username: usernameSchema.optional(),
  })
  .refine((body) => body.name !== undefined || body.username !== undefined, 'Өөрчлөх зүйл алга');
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Одоогийн нууц үгээ оруулна уу').max(200, 'Нууц үг хэт урт байна'),
  newPassword,
});
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
