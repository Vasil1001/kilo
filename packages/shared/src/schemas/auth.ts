import { z } from 'zod';
import { UnitPrefSchema } from '../enums.js';
import { IsoDateTimeSchema, UuidSchema } from './common.js';

export const RegisterBodySchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(8).max(128),
  unitPref: UnitPrefSchema.default('kg'),
});

export const LoginBodySchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(1).max(128),
});

export const RefreshBodySchema = z
  .object({
    refreshToken: z.string().min(16).optional(),
  })
  .optional();

export const UpdateMeBodySchema = z
  .object({
    unitPref: UnitPrefSchema.optional(),
    hasCompletedOnboarding: z.boolean().optional(),
  })
  .refine((data) => data.unitPref !== undefined || data.hasCompletedOnboarding !== undefined, {
    message: 'At least one field must be provided',
  });

export const UserResponseSchema = z.object({
  id: UuidSchema,
  email: z.string().email(),
  unitPref: UnitPrefSchema,
  hasCompletedOnboarding: z.boolean(),
  isDemo: z.boolean(),
  demoExpiresAt: IsoDateTimeSchema.nullable(),
  createdAt: IsoDateTimeSchema,
});

export const AuthResponseSchema = z.object({
  user: UserResponseSchema,
  accessToken: z.string().optional(),
  refreshToken: z.string().optional(),
});

export const LogoutResponseSchema = z.object({
  loggedOut: z.literal(true),
});

export type RegisterBody = z.infer<typeof RegisterBodySchema>;
export type LoginBody = z.infer<typeof LoginBodySchema>;
export type RefreshBody = z.infer<typeof RefreshBodySchema>;
export type UpdateMeBody = z.infer<typeof UpdateMeBodySchema>;
export type UserResponse = z.infer<typeof UserResponseSchema>;
export type AuthResponse = z.infer<typeof AuthResponseSchema>;
export type LogoutResponse = z.infer<typeof LogoutResponseSchema>;
