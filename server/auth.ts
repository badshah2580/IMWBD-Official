import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Request, Response } from 'express';
import type { AuthUser, UserRole } from '../src/types/imwbd.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SITE_BASE = 'https://imwbd.zhlaundry.com';
const DATA_DIR = path.resolve(__dirname, '..', '.data');
const USERS_FILE = path.resolve(DATA_DIR, 'users.json');

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');
function getSessionSecret(): string {
  const envSecret = (process.env.SESSION_SECRET || '').trim();
  return envSecret.length >= 16 ? envSecret : EPHEMERAL_SECRET;
}

const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface StoredLocalUser {
  id: string;
  name: string;
  email: string;
  salt: string;
  passwordHash: string;
  role: 'user';
  createdAt: number;
}

interface TokenPayload {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  provider: 'wordpress' | 'local';
  exp: number;
}

// IP-based sliding window rate limiter for auth endpoints
const authAttempts = new Map<string, { count: number; resetAt: number }>();
const AUTH_WINDOW_MS = 15 * 60 * 1000;
const AUTH_MAX_FAILURES = 8;

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = authAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= AUTH_MAX_FAILURES) {
    return { allowed: false, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  }
  return { allowed: true, retryAfterSec: 0 };
}

function recordFailure(ip: string): void {
  const now = Date.now();
  const entry = authAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    authAttempts.set(ip, { count: 1, resetAt: now + AUTH_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearFailures(ip: string): void {
  authAttempts.delete(ip);
}

async function readLocalUsers(): Promise<StoredLocalUser[]> {
  try {
    const raw = await fs.readFile(USERS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeLocalUsers(users: StoredLocalUser[]): Promise<void> {
  if (!USERS_FILE.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid storage path');
  }
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPasswordHash(password: string, salt: string, storedHex: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const target = Buffer.from(storedHex, 'hex');
  if (derived.length !== target.length) return false;
  return crypto.timingSafeEqual(derived, target);
}

function signToken(payload: TokenPayload): string {
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(data)
    .digest('base64url');
  return `${data}.${sig}`;
}

export function verifyBearerToken(authHeader: string | undefined): AuthUser | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(data)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return null;
    }
    return {
      id: parsed.id,
      name: parsed.name,
      email: parsed.email,
      role: parsed.role === 'admin' ? 'admin' : 'user',
      provider: parsed.provider === 'wordpress' ? 'wordpress' : 'local',
    };
  } catch {
    return null;
  }
}

function extractCookiePairs(res: globalThis.Response): string[] {
  const headersAny = res.headers as unknown as { getSetCookie?: () => string[] };
  const rawList =
    typeof headersAny.getSetCookie === 'function'
      ? headersAny.getSetCookie()
      : (res.headers.get('set-cookie') || '').split(/,(?=\s*[a-zA-Z0-9_]+=)/);
  return rawList
    .map((c) => c.split(';')[0].trim())
    .filter((c) => c.includes('='));
}

function decodeHtmlAttr(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

interface WpVerificationResult {
  ok: boolean;
  lockedMessage?: string;
  user?: AuthUser;
}

async function verifyAgainstWordPress(login: string, password: string): Promise<WpVerificationResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const form = new URLSearchParams({
      log: login,
      pwd: password,
      'wp-submit': 'Log In',
      redirect_to: `${SITE_BASE}/wp-admin/profile.php`,
      testcookie: '1',
    });

    const loginRes = await fetch(`${SITE_BASE}/wp-login.php`, {
      method: 'POST',
      redirect: 'manual',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Cookie: 'hc_js_gate=1; wordpress_test_cookie=WP%20Cookie%20check',
        'User-Agent': 'IMWBD-App/2.0',
      },
      body: form.toString(),
    });

    const cookies = extractCookiePairs(loginRes);
    const hasLoggedInCookie = cookies.some((c) => c.startsWith('wordpress_logged_in_'));

    if (!hasLoggedInCookie || (loginRes.status !== 302 && loginRes.status !== 301)) {
      const body = await loginRes.text().catch(() => '');
      const errMsg = body
        .match(/id="login_error"[^>]*>([\s\S]*?)<\/div>/i)?.[1]
        ?.replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (errMsg && /locked|too many|blocked/i.test(errMsg)) {
        return { ok: false, lockedMessage: errMsg };
      }
      return { ok: false };
    }

    const cookieHeader = ['hc_js_gate=1', ...cookies].join('; ');
    const [profileRes, settingsRes] = await Promise.all([
      fetch(`${SITE_BASE}/wp-admin/profile.php`, {
        signal: controller.signal,
        headers: { Cookie: cookieHeader, 'User-Agent': 'IMWBD-App/2.0' },
      }),
      fetch(`${SITE_BASE}/wp-admin/options-general.php`, {
        signal: controller.signal,
        headers: { Cookie: cookieHeader, 'User-Agent': 'IMWBD-App/2.0' },
      }),
    ]);

    const profileHtml = profileRes.ok ? await profileRes.text().catch(() => '') : '';
    const settingsHtml = settingsRes.ok ? await settingsRes.text().catch(() => '') : '';

    const emailMatch =
      profileHtml.match(/<input[^>]+id="email"[^>]+value="([^"]+)"/i) ||
      profileHtml.match(/<input[^>]+name="email"[^>]+value="([^"]+)"/i);
    const nameMatch =
      profileHtml.match(/<input[^>]+id="display_name"[^>]+value="([^"]+)"/i) ||
      profileHtml.match(/<option[^>]+selected=['"]selected['"][^>]*>([^<]+)<\/option>/i) ||
      profileHtml.match(/<input[^>]+id="user_login"[^>]+value="([^"]+)"/i);

    const wpEmail = decodeHtmlAttr(emailMatch?.[1] || (login.includes('@') ? login : '')).toLowerCase();
    const wpName = decodeHtmlAttr(nameMatch?.[1] || wpEmail.split('@')[0] || login);

    // Check WP administrator capability & site admin email
    const canManageOptions =
      settingsRes.ok &&
      (settingsHtml.includes('name="new_admin_email"') || settingsHtml.includes('id="new_admin_email"'));

    const siteAdminEmailMatch =
      settingsHtml.match(/<input[^>]+id="new_admin_email"[^>]+value="([^"]+)"/i) ||
      settingsHtml.match(/<input[^>]+name="new_admin_email"[^>]+value="([^"]+)"/i);
    const wpSiteAdminEmail = decodeHtmlAttr(siteAdminEmailMatch?.[1] || '').toLowerCase();

    const envAdminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const isAdminEmailMatch =
      (wpSiteAdminEmail !== '' && wpEmail === wpSiteAdminEmail) ||
      (envAdminEmail !== '' && wpEmail === envAdminEmail) ||
      canManageOptions;

    const userIdHash = crypto.createHash('sha256').update(`wp:${wpEmail || login}`).digest('hex').slice(0, 16);

    return {
      ok: true,
      user: {
        id: `wp_${userIdHash}`,
        name: wpName || 'IMWBD Member',
        email: wpEmail || login,
        role: isAdminEmailMatch ? 'admin' : 'user',
        provider: 'wordpress',
      },
    };
  } catch {
    return { ok: false };
  } finally {
    clearTimeout(timer);
  }
}

export async function handleLogin(req: Request, res: Response): Promise<void> {
  const ip = getClientIp(req);
  const limit = checkRateLimit(ip);
  if (!limit.allowed) {
    res.status(429).json({
      error: `Too many failed login attempts. Try again in ${Math.ceil(limit.retryAfterSec / 60)} minute(s).`,
    });
    return;
  }

  const login = typeof req.body?.login === 'string' ? req.body.login.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!login || login.length > 160 || !password || password.length > 200) {
    res.status(400).json({ error: 'Please enter a valid email/username and password.' });
    return;
  }

  const normalizedEmail = login.toLowerCase();
  const localUsers = await readLocalUsers();
  const localMatch = localUsers.find((u) => u.email === normalizedEmail);

  if (localMatch && verifyPasswordHash(password, localMatch.salt, localMatch.passwordHash)) {
    clearFailures(ip);
    const user: AuthUser = {
      id: localMatch.id,
      name: localMatch.name,
      email: localMatch.email,
      role: 'user',
      provider: 'local',
    };
    const token = signToken({ ...user, exp: Date.now() + TOKEN_TTL_MS });
    res.json({ user, token });
    return;
  }

  // Verify against live WordPress site (checks WP Admin email & capabilities)
  const wpResult = await verifyAgainstWordPress(login, password);
  if (wpResult.ok && wpResult.user) {
    clearFailures(ip);
    const token = signToken({ ...wpResult.user, exp: Date.now() + TOKEN_TTL_MS });
    res.json({ user: wpResult.user, token });
    return;
  }

  recordFailure(ip);
  res.status(401).json({
    error: wpResult.lockedMessage || 'Invalid email/username or password.',
  });
}

export async function handleRegister(req: Request, res: Response): Promise<void> {
  const ip = getClientIp(req);
  const limit = checkRateLimit(ip);
  if (!limit.allowed) {
    res.status(429).json({ error: 'Too many attempts. Please wait a few minutes.' });
    return;
  }

  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (name.length < 2 || name.length > 60) {
    res.status(400).json({ error: 'Name must be between 2 and 60 characters.' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (password.length < 6 || password.length > 200) {
    res.status(400).json({ error: 'Password must be at least 6 characters.' });
    return;
  }

  const envAdminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  if (envAdminEmail && email === envAdminEmail) {
    res.status(403).json({
      error: 'Administrator accounts must sign in with WordPress credentials.',
    });
    return;
  }

  const users = await readLocalUsers();
  if (users.some((u) => u.email === email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const passwordHash = hashPassword(password, salt);
  const newUser: StoredLocalUser = {
    id: `usr_${crypto.randomUUID()}`,
    name,
    email,
    salt,
    passwordHash,
    role: 'user',
    createdAt: Date.now(),
  };

  users.push(newUser);
  await writeLocalUsers(users);

  const authUser: AuthUser = {
    id: newUser.id,
    name: newUser.name,
    email: newUser.email,
    role: 'user',
    provider: 'local',
  };
  const token = signToken({ ...authUser, exp: Date.now() + TOKEN_TTL_MS });
  res.status(201).json({ user: authUser, token });
}

export function handleGetMe(req: Request, res: Response): void {
  const user = verifyBearerToken(req.headers.authorization);
  if (!user) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }
  res.json({ user });
}
