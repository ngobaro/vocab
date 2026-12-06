import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { authStore, post } from './api';
import type { AuthResult, User } from './types';

interface Ctx {
  user: User | null;
  login(phone: string, password: string): Promise<void>;
  register(phone: string, password: string): Promise<void>;
  logout(): void;
}
const AuthCtx = createContext<Ctx>(null!);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => authStore.get()?.user ?? null);

  const save = (r: AuthResult) => {
    authStore.set({ accessToken: r.accessToken, refreshToken: r.refreshToken, user: r.user });
    setUser(r.user);
  };
  const logout = useCallback(() => { authStore.clear(); setUser(null); }, []);

  useEffect(() => {
    window.addEventListener('vocab:logout', logout);
    return () => window.removeEventListener('vocab:logout', logout);
  }, [logout]);

  const value: Ctx = {
    user,
    logout,
    login: async (phone, password) => save(await request('/auth/login', { phone, password })),
    register: async (phone, password) => save(await request('/auth/register', { phone, password })),
  };
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

function request(path: string, body: unknown) {
  return post<AuthResult>(path, body);
}
