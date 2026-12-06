import type { AuthResult, User } from './types';

const BASE = ((import.meta.env.VITE_API_URL as string | undefined) || '/api').replace(/\/$/, '');
const KEY = 'vocab_auth';

export interface Stored { accessToken: string; refreshToken: string; user: User }

export const authStore = {
  get(): Stored | null {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; }
  },
  set(s: Stored) { localStorage.setItem(KEY, JSON.stringify(s)); },
  clear() { localStorage.removeItem(KEY); },
};

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

let refreshing: Promise<boolean> | null = null;

async function doRefresh(): Promise<boolean> {
  const s = authStore.get();
  if (!s) return false;
  try {
    const res = await fetch(`${BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: s.refreshToken }),
    });
    if (!res.ok) return false;
    const data: AuthResult = await res.json();
    authStore.set({ accessToken: data.accessToken, refreshToken: data.refreshToken, user: data.user });
    return true;
  } catch { return false; }
}

function refreshOnce() {
  refreshing ??= doRefresh().finally(() => { refreshing = null; });
  return refreshing;
}

interface Opts { method?: string; json?: unknown; form?: FormData; asText?: boolean; noAuth?: boolean }

async function send(path: string, o: Opts): Promise<Response> {
  const headers: Record<string, string> = {};
  const token = authStore.get()?.accessToken;
  if (token && !o.noAuth) headers.Authorization = `Bearer ${token}`;
  let body: BodyInit | undefined;
  if (o.json !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(o.json); }
  if (o.form) body = o.form;
  try {
    return await fetch(`${BASE}${path}`, { method: o.method ?? (body ? 'POST' : 'GET'), headers, body });
  } catch {
    throw new ApiError('Không kết nối được máy chủ. Nếu server vừa "ngủ" (Render miễn phí), hãy đợi ~30 giây rồi thử lại.', 0);
  }
}

export async function request<T>(path: string, o: Opts = {}): Promise<T> {
  let res = await send(path, o);
  if (res.status === 401 && !o.noAuth && authStore.get()) {
    if (await refreshOnce()) res = await send(path, o);
    else { authStore.clear(); window.dispatchEvent(new Event('vocab:logout')); }
  }
  if (!res.ok) {
    let msg = `Lỗi ${res.status}`;
    try {
      const b = await res.json();
      msg = Array.isArray(b.message) ? b.message.join('. ') : b.message || msg;
    } catch { /* body không phải JSON */ }
    throw new ApiError(msg, res.status);
  }
  return (o.asText ? await res.text() : await res.json()) as T;
}

export const get = <T,>(p: string) => request<T>(p);
export const post = <T,>(p: string, json?: unknown) => request<T>(p, { method: 'POST', json: json ?? {} });
export const patch = <T,>(p: string, json: unknown) => request<T>(p, { method: 'PATCH', json });
export const del = <T,>(p: string) => request<T>(p, { method: 'DELETE' });
