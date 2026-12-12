import type { AuthUser } from '../types/imwbd.ts';

export interface AuthSession {
  user: AuthUser;
  token: string;
}

export async function loginAccount(login: string, password: string): Promise<AuthSession> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ login, password }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    user?: AuthUser;
    token?: string;
    error?: string;
  };
  if (!res.ok || !data.user || !data.token) {
    throw new Error(data.error || 'Invalid credentials.');
  }
  return { user: data.user, token: data.token };
}

export async function registerAccount(
  name: string,
  email: string,
  password: string,
): Promise<AuthSession> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password }),
  });
  const data = (await res.json().catch(() => ({}))) as {
    user?: AuthUser;
    token?: string;
    error?: string;
  };
  if (!res.ok || !data.user || !data.token) {
    throw new Error(data.error || 'Registration failed.');
  }
  return { user: data.user, token: data.token };
}

export async function logoutAccount(token: string | null): Promise<void> {
  if (!token) return;
  await fetch('/api/auth/logout', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => {});
}
