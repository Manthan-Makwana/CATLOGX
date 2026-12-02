import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiRequest, setAccessToken, refreshAccessToken } from '../services/apiClient';
import type { AuthUser } from '../types/catalog';

interface RegisterInput {
  name: string;
  username: string;
  email: string;
  password: string;
}

interface UpdateProfileInput {
  name?: string;
  username?: string;
  email?: string;
  phone?: string;
  bio?: string;
  currentPassword?: string;
  newPassword?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  login: (identifier: string, password: string) => Promise<AuthUser>;
  register: (payload: RegisterInput) => Promise<AuthUser>;
  updateProfile: (payload: UpdateProfileInput) => Promise<AuthUser>;
  deleteAccount: (password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const token = await refreshAccessToken();
      if (!token) {
        setUser(null);
        return;
      }
      const res = await apiRequest<AuthUser>('/auth/me', { skipAuthRefresh: true });
      setUser(res.data);
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const login = useCallback(async (identifier: string, password: string) => {
    const res = await apiRequest<{ user: AuthUser; accessToken: string }>('/auth/login', {
      method: 'POST',
      body: { identifier, password },
      skipAuthRefresh: true,
    });
    setAccessToken(res.data.accessToken);
    setUser(res.data.user);
    return res.data.user;
  }, []);

  const register = useCallback(async (payload: RegisterInput) => {
    const res = await apiRequest<{ user: AuthUser; accessToken: string }>('/auth/register', {
      method: 'POST',
      body: payload,
      skipAuthRefresh: true,
    });
    setAccessToken(res.data.accessToken);
    setUser(res.data.user);
    return res.data.user;
  }, []);

  const updateProfile = useCallback(async (payload: UpdateProfileInput) => {
    const res = await apiRequest<AuthUser>('/auth/me', {
      method: 'PATCH',
      body: payload,
    });
    setUser(res.data);
    return res.data;
  }, []);

  const deleteAccount = useCallback(async (password: string) => {
    await apiRequest('/auth/me', {
      method: 'DELETE',
      body: { password },
    });
    setAccessToken(null);
    setUser(null);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST', skipAuthRefresh: true });
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        login,
        register,
        updateProfile,
        deleteAccount,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
