"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch } from "./api";
import { disconnectSocket, getSocket } from "./socket";
import { signOutFirebase } from "./firebase";

export interface AuthUser {
  _id: string;
  name: string;
  email: string;
  role: "business" | "investor" | "consultant" | "partner" | "client" | "admin";
  phone?: string;
  whatsappNumber?: string;
  companyName?: string;
  title?: string;
  bio?: string;
  city?: string;
  linkedinUrl?: string;
  website?: string;
  avatarUrl?: string;
  isEmailVerified: boolean;
  credits: number;
  projectSlots: number;
  profileCompletion: number;
  missingProfileFields?: { key: string; label: string }[];
  savedBusinesses?: string[];
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  setSession: (token: string, user: AuthUser) => void;
  logout: () => Promise<void>;
  updateCredits: (credits: number, projectSlots?: number) => void;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  refreshUser: async () => {},
  setSession: () => {},
  logout: async () => {},
  updateCredits: () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const data = await apiFetch<{ user: AuthUser }>("/auth/me");
      setUser(data.user);
    } catch {
      setUser(null);
      if (typeof window !== "undefined") {
        localStorage.removeItem("ba_token");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    if (user) {
      getSocket();
    }
  }, [user]);

  const setSession = (token: string, nextUser: AuthUser) => {
    localStorage.setItem("ba_token", token);
    setUser(nextUser);
    disconnectSocket();
    getSocket();
  };

  const logout = async () => {
    await signOutFirebase();
    try {
      await apiFetch("/auth/logout", { method: "POST" });
    } catch {
      // ignore
    }
    localStorage.removeItem("ba_token");
    setUser(null);
    disconnectSocket();
  };

  const updateCredits = (credits: number, projectSlots?: number) => {
    setUser((prev) =>
      prev
        ? {
            ...prev,
            credits,
            projectSlots: projectSlots !== undefined ? projectSlots : prev.projectSlots,
          }
        : null
    );
  };

  return (
    <AuthContext.Provider value={{ user, loading, refreshUser, setSession, logout, updateCredits }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
