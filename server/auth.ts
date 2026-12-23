import crypto from 'crypto';
import { SignJWT, jwtVerify } from 'jose';
import type { NextFunction, Request, Response } from 'express';
import { db, type StoredUserRecord } from './db';
import type { AuthUser, StaffRole } from '../src/types/platform';

const SESSION_COOKIE_NAME = 'authjs.session-token';
const ephemeralSecret = crypto.randomBytes(32).toString('hex');

function getJwtSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET?.trim() || ephemeralSecret;
  return new TextEncoder().encode(secret);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export async function signSessionToken(user: AuthUser): Promise<string> {
  return new SignJWT({
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    hotelIds: user.hotelIds,
    provider: user.provider,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(getJwtSecret());
}

export async function verifySessionToken(token: string): Promise<AuthUser | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (!payload.sub || typeof payload.email !== 'string') return null;
    return {
      id: String(payload.sub),
      email: payload.email,
      name: String(payload.name || 'Hotel Admin'),
      role: (payload.role as StaffRole) || 'Hotel Manager',
      hotelIds: Array.isArray(payload.hotelIds) ? payload.hotelIds.map(String) : [],
      provider: payload.provider === 'google' ? 'google' : 'credentials',
    };
  } catch {
    return null;
  }
}

export function setAuthCookie(res: Response, token: string): void {
  const isSecure = Boolean(process.env.APP_URL?.startsWith('https://')) || process.env.NODE_ENV === 'production';
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'Max-Age=604800',
  ];
  if (isSecure) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearAuthCookie(res: Response): void {
  const isSecure = Boolean(process.env.APP_URL?.startsWith('https://')) || process.env.NODE_ENV === 'production';
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];
  if (isSecure) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function extractTokenFromRequest(req: Request): { token: string | null; viaCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return { token: authHeader.slice(7).trim(), viaCookie: false };
  }
  const cookies = (req as Request & { cookies?: Record<string, string> }).cookies;
  if (cookies && cookies[SESSION_COOKIE_NAME]) {
    return { token: cookies[SESSION_COOKIE_NAME], viaCookie: true };
  }
  return { token: null, viaCookie: false };
}

export interface AuthenticatedRequest extends Request {
  authUser?: AuthUser;
}

export async function getSessionUser(req: Request): Promise<AuthUser | null> {
  const { token } = extractTokenFromRequest(req);
  if (!token) return null;
  return verifySessionToken(token);
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const { token, viaCookie } = extractTokenFromRequest(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in via Auth.js.' });
    return;
  }

  // CSRF check when authenticating via cookie on mutating requests
  if (viaCookie && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const requestedWith = req.headers['x-requested-with'];
    const origin = req.headers.origin;
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    const originMatches =
      typeof origin === 'string' &&
      typeof host === 'string' &&
      (() => {
        try {
          return new URL(origin).host === host;
        } catch {
          return false;
        }
      })();
    if (!requestedWith && !originMatches) {
      res.status(403).json({ error: 'Cross-origin request blocked by CSRF protection.' });
      return;
    }
  }

  verifySessionToken(token)
    .then((user) => {
      if (!user) {
        res.status(401).json({ error: 'Invalid or expired session token.' });
        return;
      }
      req.authUser = user;
      next();
    })
    .catch(() => {
      res.status(401).json({ error: 'Session verification failed.' });
    });
}

export function requireTenantAccess(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const user = req.authUser;
  if (!user) {
    res.status(401).json({ error: 'Not authenticated.' });
    return;
  }
  const hotelId = String(req.params.hotelId || req.body?.hotelId || '');
  if (!hotelId) {
    next();
    return;
  }
  if (user.role === 'Super Admin' || user.hotelIds.includes('*') || user.hotelIds.includes(hotelId)) {
    next();
    return;
  }
  res.status(403).json({ error: 'Access denied for this hotel tenant.' });
}

export async function getAuthStatus(): Promise<{
  needsAdminSetup: boolean;
  providers: Array<{ id: string; name: string; enabled: boolean }>;
}> {
  const users = await db.findAll('users');
  const hasAdmin = users.some((u) => u.role === 'Super Admin');
  const hasEnvPasscode = Boolean(process.env.ADMIN_PASSCODE?.trim());
  const googleEnabled = Boolean(
    process.env.AUTH_GOOGLE_ID?.trim() && process.env.AUTH_GOOGLE_SECRET?.trim()
  );
  return {
    needsAdminSetup: !hasAdmin && !hasEnvPasscode,
    providers: [
      { id: 'credentials', name: 'Email & Password (Credentials)', enabled: true },
      { id: 'google', name: 'Google OAuth (Auth.js Provider)', enabled: googleEnabled },
    ],
  };
}

export function sanitizeUser(record: StoredUserRecord): AuthUser {
  return {
    id: record.id,
    email: record.email,
    name: record.name,
    role: record.role,
    hotelIds: record.hotelIds,
    provider: record.provider,
  };
}
