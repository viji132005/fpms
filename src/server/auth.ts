import type { Request, Response, NextFunction } from 'express';
import { randomBytes } from 'node:crypto';
import { db, type User } from './db.ts';
import { hashPassword, temporaryPassword, validEmail, verifyPassword } from './password.ts';

export interface AuthenticatedRequest extends Request { user?: User }

const lifetime = 8 * 60 * 60 * 1000;
const idle = 30 * 60 * 1000;
const sessions = new Map<string, { id: string; expires: number; last: number }>();
const failures = new Map<string, { count: number; expires: number }>();
const dummy = hashPassword(temporaryPassword());
const cookie = 'fpms_session';
const options = { httpOnly: true, sameSite: 'lax' as const, path: '/', secure: process.env.NODE_ENV === 'production' };
const expired = (s: { expires: number; last: number }) => s.expires <= Date.now() || s.last + idle <= Date.now();

setInterval(() => {
  for (const [key, s] of sessions) if (expired(s)) sessions.delete(key);
  for (const [key, f] of failures) if (f.expires <= Date.now()) failures.delete(key);
}, 60000).unref();

export function revoke(id: string) {
  for (const [key, session] of sessions) if (session.id === id) sessions.delete(key);
}

function active(user?: User) {
  if (!user || user.status !== 'ACTIVE') return false;
  return user.departmentId === null ? user.role === 'ADMIN' :
    db.getData().departments.some(d => d.id === user.departmentId && d.active);
}

export function sessionUser(req: Request) {
  const session = sessions.get(req.cookies?.[cookie]);
  if (!session || expired(session)) return;
  const user = db.getData().users.find(u => u.id === session.id);
  if (!active(user)) return;
  session.last = Date.now();
  return user;
}

export function issue(req: Request, res: Response, id: string) {
  sessions.delete(req.cookies?.[cookie]);
  const key = randomBytes(32).toString('base64url');
  sessions.set(key, { id, expires: Date.now() + lifetime, last: Date.now() });
  res.cookie(cookie, key, { ...options, maxAge: lifetime });
}

export function logout(req: Request, res: Response) {
  sessions.delete(req.cookies?.[cookie]);
  res.clearCookie(cookie, options);
  return res.json({ success: true });
}

export function me(user: User) {
  const { staffProfiles, departments, institution } = db.getData();
  const profile = staffProfiles.find(p => p.userId === user.id) ?? null;
  const dept = departments.find(d => d.id === user.departmentId);
  const { passwordHash, ...safeUser } = user;
  return { user: safeUser, profile, department: dept ? { ...dept, savedCredentials: undefined } : null, institution };
}

export function login(req: Request, res: Response) {
  const { email, password } = req.body ?? {};
  const name = validEmail(email) ? email.toLowerCase() : '';
  const keys = ['ip:' + req.ip, 'account:' + name];
  if (keys.some((k, i) => {
    const f = failures.get(k);
    return f && f.expires > Date.now() && f.count >= (i ? 6 : 60);
  })) return res.status(429).json({ error: 'Too many failed attempts. Try again in 15 minutes.' });
  const user = db.getData().users.find(u => u.email === name);
  if (!verifyPassword(password, user?.passwordHash ?? dummy) || !user || !active(user)) {
    for (const key of keys) {
      const f = failures.get(key);
      if (f && f.expires > Date.now()) f.count++;
      else failures.set(key, { count: 1, expires: Date.now() + 900000 });
    }
    return res.status(401).json({ error: 'Check your email and password or contact your administrator.' });
  }
  failures.delete(keys[1]);
  issue(req, res, user.id);
  return res.json(me(user));
}

export function authMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const user = sessionUser(req);
  if (!user) return res.status(401).json({ error: 'Sign in again to continue.' });
  const route = req.route.path as string;
  const master = user.role === 'ADMIN' && user.departmentId === null;
  if (user.mustChangePassword && !['/auth/me', '/auth/change-password'].includes(route)) {
    return res.status(403).json({ error: 'Change your temporary password first.' });
  }
  if (!master) {
    const requested = [req.query.departmentId, req.body?.departmentId].filter(Boolean);
    const institutional = (route.startsWith('/departments') && req.method !== 'GET' &&
      !(['/departments/:id/hod-details', '/departments/:id/assign-hod'].includes(route) && req.params.id === user.departmentId)) ||
      route === '/institution' || route.startsWith('/admin/');
    if (institutional || requested.some(d => d !== user.departmentId)) {
      return res.status(403).json({ error: 'Outside your department or role.' });
    }
  }
  if (['FACULTY', 'NON_TEACHING'].includes(user.role) &&
      /^\/(students|section-allocations|mentor-allocation(?!\/my-students)|reports|analytics)(\/|$)/.test(route)) {
    return res.status(403).json({ error: 'Department administrator or HOD access required.' });
  }
  db.run(user, tx => {
    req.user = tx.data.users.find(u => u.id === user.id)!;
    const json = res.json.bind(res);
    res.json = (body: unknown) => {
      res.json = json;
      if (res.statusCode < 400 && !['GET', 'HEAD'].includes(req.method)) tx.commit();
      return json(body);
    };
    next();
  });
}
