import { create } from 'zustand';

import type { AuthSession, AuthUser } from '../api/types';
import {
  deleteStoredSession,
  readStoredSession,
  writeStoredSession,
} from '../storage/sessionStorage';

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  /** Restores a persisted session on startup. */
  hydrate: () => Promise<void>;
  /** Stores the session returned by `POST /auth/login` (or register). */
  setSession: (session: AuthSession) => Promise<void>;
  clearSession: () => Promise<void>;
}

/**
 * Client-side auth/session state. Server state (profile, applications) lives in
 * TanStack Query; Zustand owns this small, cross-cutting client slice. The
 * bearer token is mirrored to SecureStore/localStorage so it survives reloads.
 */
export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isAuthenticated: false,
  hydrate: async () => {
    const session = await readStoredSession();
    if (session) {
      set({ user: session.user, token: session.token, isAuthenticated: true });
    }
  },
  setSession: async (session) => {
    await writeStoredSession(session);
    set({ user: session.user, token: session.token, isAuthenticated: true });
  },
  clearSession: async () => {
    await deleteStoredSession();
    set({ user: null, token: null, isAuthenticated: false });
  },
}));
