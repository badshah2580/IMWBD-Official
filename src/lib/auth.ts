import { Capacitor } from '@capacitor/core';
import type { AuthUser } from '../types/imwbd.ts';
import { nativeLoginAccount, nativeRegisterAccount } from './nativeWpClient.ts';

export interface AuthSession {
  user: AuthUser;
  token: string;
}

const API_BASE = (import.meta.env.VITE_API_BASE || '').trim().replace(/\/$/, '');

function useNativeDirect(): boolean {
  return Capacitor.isNativePlatform() && !API_BASE;
}

function buildApiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

export async function loginAccount(login: string, password: string): Promise<AuthSession> {
  if (useNativeDirect()) {
    return nativeLoginAccount(login, password);
  }
  const res = await fetch(buildApiUrl('/api/auth/login'), {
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
  if (useNativeDirect()) {
    return nativeRegisterAccount(name, email, password);
  }
  const res = await fetch(buildApiUrl('/api/auth/register'), {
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
  if (!token || useNativeDirect()) return;
  await fetch(buildApiUrl('/api/auth/logout'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => {});
}
