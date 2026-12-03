import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Context, MiddlewareHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { SignJWT, jwtVerify } from 'jose';

const secret = () => {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 32) throw new Error('JWT_SECRET must be set (32+ characters).');
  return new TextEncoder().encode(s);
};

export type Claims = { sub: string; role: 'user' } | { sub: string; role: 'admin' };

export async function signToken(claims: Claims, ttl = claims.role === 'admin' ? '12h' : '180d') {
  return new SignJWT({ role: claims.role }).setProtectedHeader({ alg: 'HS256' }).setSubject(claims.sub).setIssuedAt().setExpirationTime(ttl).sign(secret());
}

async function readClaims(c: Context): Promise<Claims | null> {
  const h = c.req.header('authorization');
  if (!h?.startsWith('Bearer ')) return null;
  try {
    const { payload } = await jwtVerify(h.slice(7), secret());
    if (!payload.sub || (payload.role !== 'user' && payload.role !== 'admin')) return null;
    return { sub: payload.sub, role: payload.role } as Claims;
  } catch {
    return null;
  }
}

type Vars = { userId: string; adminEmail: string; optionalUserId: string | null };
export type AppEnv = { Variables: Vars };

/** Requires a signed-in app user (guest or member). */
export const requireUser: MiddlewareHandler<AppEnv> = async (c, next) => {
  const claims = await readClaims(c);
  if (!claims || claims.role !== 'user') throw new HTTPException(401, { message: 'Sign in required' });
  c.set('userId', claims.sub);
  await next();
};

/** Reads the user if a token is present (catalog: shows which episodes are open). */
export const optionalUser: MiddlewareHandler<AppEnv> = async (c, next) => {
  const claims = await readClaims(c);
  c.set('optionalUserId', claims?.role === 'user' ? claims.sub : null);
  await next();
};

export const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  const claims = await readClaims(c);
  if (!claims || claims.role !== 'admin') throw new HTTPException(401, { message: 'Admin sign-in required' });
  c.set('adminEmail', claims.sub);
  await next();
};

/** Admin login for now: one account from env vars. Replace with real admin users + 2FA later. */
export function checkAdminPassword(email: string, password: string) {
  const e = process.env.ADMIN_EMAIL, p = process.env.ADMIN_PASSWORD;
  if (!e || !p) return false;
  const a = Buffer.from(createHmac('sha256', 'cmp').update(`${email.toLowerCase()}:${password}`).digest('hex'));
  const b = Buffer.from(createHmac('sha256', 'cmp').update(`${e.toLowerCase()}:${p}`).digest('hex'));
  return timingSafeEqual(a, b);
}

export const hashOtp = (phone: string, code: string) => createHmac('sha256', process.env.JWT_SECRET ?? '').update(`${phone}:${code}`).digest('hex');
