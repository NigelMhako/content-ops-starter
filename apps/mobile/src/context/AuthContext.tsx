import { createContext, useContext, useMemo, useState } from 'react';

import { apiClient } from '../api/client';
import type { Role, User } from '../types/app';

type AuthContextType = {
  user: User | null;
  activeRole: Role | null;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, phone: string, password: string) => Promise<void>;
  logout: () => void;
  switchRole: (role: Role) => void;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [activeRole, setActiveRole] = useState<Role | null>(null);

  const login = async (email: string, password: string) => {
    const result = await apiClient.login({ email, password });
    apiClient.setTokens({ accessToken: result.accessToken, refreshToken: result.refreshToken });
    setUser(result.user);
    setActiveRole(result.user.roles[0] ?? null);
  };

  const register = async (email: string, phone: string, password: string) => {
    const result = await apiClient.register({ email, phone, password });
    apiClient.setTokens({ accessToken: result.accessToken, refreshToken: result.refreshToken });
    setUser(result.user);
    setActiveRole(result.user.roles[0] ?? null);
  };

  const logout = () => {
    apiClient.setTokens(null);
    setUser(null);
    setActiveRole(null);
  };

  const switchRole = (role: Role) => {
    if (!user?.roles.includes(role)) return;
    setActiveRole(role);
  };

  const value = useMemo(
    () => ({ user, activeRole, login, register, logout, switchRole }),
    [user, activeRole],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
};
