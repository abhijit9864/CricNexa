'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

export interface SessionUser {
  id: string;
  fullName: string;
  email: string;
  phone?: string | null;
  role: 'SUPER_ADMIN' | 'ORGANIZER' | 'SCORER' | 'VIEWER';
  isEmailVerified?: boolean;
  isPhoneVerified?: boolean;
  organizerProfile?: {
    organizationName: string;
    city?: string | null;
    state?: string | null;
    bio?: string | null;
    website?: string | null;
  } | null;
  activeSubscription?: {
    id: string;
    status: string;
    billingCycle: string;
    currentPeriodEnd?: string | null;
    plan: {
      code: 'FREE' | 'PRO' | 'PREMIUM';
      name: string;
      maxActiveTournaments: number | null;
      maxTeamsPerTournament: number | null;
      maxPlayersPerTeam: number | null;
      maxSimultaneousCameras: number;
      allowCameraSwitching: boolean;
    };
  } | null;
}

interface AuthContextValue {
  user: SessionUser | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  setSession: (user: SessionUser, accessToken?: string) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  refreshUser: async () => {},
  setSession: () => {},
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('cn_access_token') : null;
      if (!token) {
        setUser(null);
        setLoading(false);
        return;
      }
      const res = await apiFetch<SessionUser>('/auth/me');
      if (res.data) setUser(res.data);
    } catch {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('cn_access_token');
      }
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const setSession = useCallback((nextUser: SessionUser, accessToken?: string) => {
    if (accessToken && typeof window !== 'undefined') {
      localStorage.setItem('cn_access_token', accessToken);
    }
    setUser(nextUser);
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // ignore network error on signout
    }
    if (typeof window !== 'undefined') {
      localStorage.removeItem('cn_access_token');
    }
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, refreshUser, setSession, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
