import type { LoginBody, RefreshBody, RegisterBody, UpdateMeBody } from '@kilo/shared';
import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import { UnauthorizedError } from '../errors/app-error.js';
import { getAuthContext, getValidatedBody } from '../middleware/validate.js';
import {
  ACCESS_COOKIE_NAME,
  ACCESS_TOKEN_TTL_SECONDS,
  getUserProfile,
  type IssuedAuthBundle,
  loginUser,
  logoutSession,
  REFRESH_COOKIE_NAME,
  REFRESH_TOKEN_TTL_DAYS,
  refreshSession,
  registerUser,
  updateUserUnitPref,
} from '../services/auth.service.js';
import { provisionGuestDemo } from '../services/demo.service.js';
import { sendData } from '../utils/http.js';

function isMobileClient(req: Request): boolean {
  return req.header('x-client-type')?.toLowerCase() === 'mobile';
}

function setAuthCookies(res: Response, bundle: IssuedAuthBundle): void {
  res.cookie(ACCESS_COOKIE_NAME, bundle.accessToken, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: 'lax',
    path: '/api',
    maxAge: ACCESS_TOKEN_TTL_SECONDS * 1000,
  });

  res.cookie(REFRESH_COOKIE_NAME, bundle.refreshToken, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: 'lax',
    path: '/api/v1/auth',
    maxAge: REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
  });
}

function clearAuthCookies(res: Response): void {
  res.clearCookie(ACCESS_COOKIE_NAME, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: 'lax',
    path: '/api',
  });
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: 'lax',
    path: '/api/v1/auth',
  });
}

function respondWithAuthBundle(
  req: Request,
  res: Response,
  bundle: IssuedAuthBundle,
  statusCode = 200,
): void {
  if (isMobileClient(req)) {
    sendData(
      res,
      {
        user: bundle.user,
        accessToken: bundle.accessToken,
        refreshToken: bundle.refreshToken,
      },
      statusCode,
    );
    return;
  }

  setAuthCookies(res, bundle);
  sendData(res, { user: bundle.user }, statusCode);
}

export async function register(req: Request, res: Response): Promise<void> {
  const body = getValidatedBody<RegisterBody>(res);
  const bundle = await registerUser(body);
  respondWithAuthBundle(req, res, bundle, 201);
}

export async function login(req: Request, res: Response): Promise<void> {
  const body = getValidatedBody<LoginBody>(res);
  const bundle = await loginUser(body.email, body.password);
  respondWithAuthBundle(req, res, bundle, 200);
}

export async function demo(req: Request, res: Response): Promise<void> {
  const bundle = await provisionGuestDemo();
  respondWithAuthBundle(req, res, bundle, 201);
}

export async function refresh(req: Request, res: Response): Promise<void> {
  const body = getValidatedBody<RefreshBody>(res);
  const cookieToken = req.cookies?.[REFRESH_COOKIE_NAME];
  const rawToken =
    body?.refreshToken ?? (typeof cookieToken === 'string' ? cookieToken : undefined);

  if (!rawToken) {
    clearAuthCookies(res);
    throw new UnauthorizedError('Missing refresh token', 'MISSING_REFRESH_TOKEN');
  }

  try {
    const bundle = await refreshSession(rawToken);
    respondWithAuthBundle(req, res, bundle, 200);
  } catch (error) {
    clearAuthCookies(res);
    throw error;
  }
}

export async function logout(req: Request, res: Response): Promise<void> {
  const body = getValidatedBody<RefreshBody>(res);
  const cookieToken = req.cookies?.[REFRESH_COOKIE_NAME];
  const rawToken =
    body?.refreshToken ?? (typeof cookieToken === 'string' ? cookieToken : undefined);

  await logoutSession(rawToken);
  clearAuthCookies(res);
  sendData(res, { loggedOut: true as const });
}

export async function getMe(req: Request, res: Response): Promise<void> {
  const { userId } = getAuthContext(req);
  const user = await getUserProfile(userId);
  sendData(res, user);
}

export async function patchMe(req: Request, res: Response): Promise<void> {
  const { userId } = getAuthContext(req);
  const body = getValidatedBody<UpdateMeBody>(res);
  const user = await updateUserUnitPref(userId, body.unitPref);
  sendData(res, user);
}
