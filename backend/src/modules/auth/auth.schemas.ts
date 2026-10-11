import { z } from 'zod';

/** Usernames are lower-case handles used in profile URLs (`/u/:username`). */
export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,20}$/, 'Username must be 3-20 characters: letters, numbers or underscores');

/** bcrypt only uses the first 72 bytes, so longer passwords are rejected. */
const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters');

/** Body of `POST /api/auth/register`. */
export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  username: usernameSchema,
  password: passwordSchema,
  displayName: z.string().trim().min(2).max(60),
});

/** Body of `POST /api/auth/login`. */
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1, 'Password is required'),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
