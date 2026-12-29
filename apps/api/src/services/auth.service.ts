import crypto from 'node:crypto';
import type { RegisterBody, UpdateMeBody, UserResponse } from '@kilo/shared';
import argon2 from 'argon2';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { jwtVerify, SignJWT } from 'jose';
import { env } from '../config/env.js';
import { type DbExecutor, db } from '../db/index.js';
import { refreshTokens, users } from '../db/schema.js';
import { ConflictError, NotFoundError, UnauthorizedError } from '../errors/app-error.js';
import type { AuthContext } from '../types/express.d.js';

export const ACCESS_COOKIE_NAME = 'kilo_access_token';
export const REFRESH_COOKIE_NAME = 'kilo_refresh_token';
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
export const REFRESH_TOKEN_TTL_DAYS = 30;

const ARGON2_OPTIONS: argon2.Options = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

const jwtSecretKey = new TextEncoder().encode(env.JWT_ACCESS_SECRET);

export interface IssuedAuthBundle {
  user: UserResponse;
  accessToken: string;
  refreshToken: string;
}

export function mapUserRow(row: typeof users.$inferSelect): UserResponse {
  return {
    id: row.id,
    email: row.email,
    unitPref: row.unitPref,
    hasCompletedOnboarding: row.hasCompletedOnboarding,
    isDemo: row.isDemo,
    demoExpiresAt: row.demoExpiresAt ? row.demoExpiresAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

export function hashRefreshToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function generateOpaqueRefreshToken(): string {
  return crypto.randomBytes(48).toString('base64url');
}

export async function signAccessToken(
  payload: AuthContext,
  maxExpiresAt?: Date | null,
): Promise<string> {
  const defaultExpSeconds = Math.floor(Date.now() / 1000) + ACCESS_TOKEN_TTL_SECONDS;
  const cappedExpSeconds = maxExpiresAt
    ? Math.max(
        Math.floor(Date.now() / 1000),
        Math.min(defaultExpSeconds, Math.floor(maxExpiresAt.getTime() / 1000)),
      )
    : defaultExpSeconds;

  return new SignJWT({
    email: payload.email,
    isDemo: payload.isDemo,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(payload.userId)
    .setIssuer(env.JWT_ISSUER)
    .setAudience(env.JWT_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(cappedExpSeconds)
    .sign(jwtSecretKey);
}

export async function verifyAccessToken(token: string): Promise<AuthContext> {
  try {
    const { payload } = await jwtVerify(token, jwtSecretKey, {
      algorithms: ['HS256'],
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    });

    if (typeof payload.sub !== 'string' || typeof payload.email !== 'string') {
      throw new UnauthorizedError('Invalid authentication token', 'INVALID_TOKEN');
    }

    return {
      userId: payload.sub,
      email: payload.email,
      isDemo: payload.isDemo === true,
    };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }
    throw new UnauthorizedError('Invalid or expired authentication token', 'INVALID_TOKEN');
  }
}

export async function issueSessionTokens(
  executor: DbExecutor,
  userRow: typeof users.$inferSelect,
  existingFamilyId?: string,
): Promise<IssuedAuthBundle> {
  const familyId = existingFamilyId ?? crypto.randomUUID();
  const rawRefreshToken = generateOpaqueRefreshToken();
  const tokenHash = hashRefreshToken(rawRefreshToken);
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);

  await executor.insert(refreshTokens).values({
    userId: userRow.id,
    tokenHash,
    familyId,
    expiresAt,
  });

  const accessToken = await signAccessToken(
    {
      userId: userRow.id,
      email: userRow.email,
      isDemo: userRow.isDemo,
    },
    userRow.isDemo ? userRow.demoExpiresAt : null,
  );

  return {
    user: mapUserRow(userRow),
    accessToken,
    refreshToken: rawRefreshToken,
  };
}

export async function registerUser(input: RegisterBody): Promise<IssuedAuthBundle> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const passwordHash = await argon2.hash(input.password, ARGON2_OPTIONS);

  return db.transaction(async (tx) => {
    const existing = await tx
      .select({ id: users.id })
      .from(users)
      .where(sql`lower(${users.email}) = ${normalizedEmail}`)
      .limit(1);

    if (existing.length > 0) {
      throw new ConflictError('An account with this email already exists', 'EMAIL_ALREADY_EXISTS');
    }

    const [created] = await tx
      .insert(users)
      .values({
        email: normalizedEmail,
        passwordHash,
        unitPref: input.unitPref,
        isDemo: false,
      })
      .returning();

    if (!created) {
      throw new Error('Failed to create user');
    }

    return issueSessionTokens(tx, created);
  });
}

export async function loginUser(email: string, password: string): Promise<IssuedAuthBundle> {
  const normalizedEmail = email.trim().toLowerCase();
  const [userRow] = await db
    .select()
    .from(users)
    .where(sql`lower(${users.email}) = ${normalizedEmail}`)
    .limit(1);

  if (!userRow) {
    throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if (userRow.isDemo || !userRow.passwordHash.startsWith('$argon2')) {
    throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const valid = await argon2.verify(userRow.passwordHash, password);
  if (!valid) {
    throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  return issueSessionTokens(db, userRow);
}

export async function refreshSession(rawRefreshToken: string): Promise<IssuedAuthBundle> {
  const tokenHash = hashRefreshToken(rawRefreshToken);

  const outcome = await db.transaction(
    async (tx): Promise<{ status: 'ok'; bundle: IssuedAuthBundle } | { status: 'reused' }> => {
      const [existing] = await tx
        .select()
        .from(refreshTokens)
        .where(eq(refreshTokens.tokenHash, tokenHash))
        .limit(1);

      if (!existing) {
        throw new UnauthorizedError('Invalid refresh token', 'INVALID_REFRESH_TOKEN');
      }

      // Reuse detection: revoke the entire family and commit before throwing 401
      if (existing.revokedAt !== null) {
        await tx
          .update(refreshTokens)
          .set({ revokedAt: new Date() })
          .where(
            and(eq(refreshTokens.familyId, existing.familyId), isNull(refreshTokens.revokedAt)),
          );

        return { status: 'reused' };
      }

      // Atomically claim and revoke this token to block concurrent races
      const claimed = await tx
        .update(refreshTokens)
        .set({ revokedAt: new Date() })
        .where(and(eq(refreshTokens.id, existing.id), isNull(refreshTokens.revokedAt)))
        .returning({ id: refreshTokens.id });

      if (claimed.length === 0) {
        await tx
          .update(refreshTokens)
          .set({ revokedAt: new Date() })
          .where(
            and(eq(refreshTokens.familyId, existing.familyId), isNull(refreshTokens.revokedAt)),
          );

        return { status: 'reused' };
      }

      if (existing.expiresAt <= new Date()) {
        throw new UnauthorizedError('Refresh token expired', 'REFRESH_TOKEN_EXPIRED');
      }

      const [userRow] = await tx.select().from(users).where(eq(users.id, existing.userId)).limit(1);

      if (!userRow) {
        throw new UnauthorizedError('Account not found', 'INVALID_REFRESH_TOKEN');
      }

      if (userRow.isDemo && userRow.demoExpiresAt && userRow.demoExpiresAt < new Date()) {
        throw new UnauthorizedError('Demo session has expired', 'DEMO_EXPIRED');
      }

      const bundle = await issueSessionTokens(tx, userRow, existing.familyId);
      return { status: 'ok', bundle };
    },
  );

  if (outcome.status === 'reused') {
    throw new UnauthorizedError(
      'Refresh token reuse detected; session family revoked',
      'REFRESH_TOKEN_REUSED',
    );
  }

  return outcome.bundle;
}

export async function logoutSession(rawRefreshToken: string | undefined): Promise<void> {
  if (!rawRefreshToken) {
    return;
  }
  const tokenHash = hashRefreshToken(rawRefreshToken);
  await db
    .update(refreshTokens)
    .set({ revokedAt: new Date() })
    .where(and(eq(refreshTokens.tokenHash, tokenHash), isNull(refreshTokens.revokedAt)));
}

export async function getUserProfile(userId: string): Promise<UserResponse> {
  const [userRow] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!userRow) {
    throw new NotFoundError('User not found', 'USER_NOT_FOUND');
  }
  return mapUserRow(userRow);
}

export async function updateUserProfile(
  userId: string,
  input: UpdateMeBody,
): Promise<UserResponse> {
  const updates: Partial<{
    unitPref: UserResponse['unitPref'];
    hasCompletedOnboarding: boolean;
  }> = {};

  if (input.unitPref !== undefined) {
    updates.unitPref = input.unitPref;
  }
  if (input.hasCompletedOnboarding !== undefined) {
    updates.hasCompletedOnboarding = input.hasCompletedOnboarding;
  }

  const [updated] = await db.update(users).set(updates).where(eq(users.id, userId)).returning();

  if (!updated) {
    throw new NotFoundError('User not found', 'USER_NOT_FOUND');
  }
  return mapUserRow(updated);
}
