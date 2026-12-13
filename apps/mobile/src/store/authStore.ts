import { create } from 'zustand';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
}

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  /** Placeholder: replace with `POST /auth/login` + SecureStore token write. */
  login: (email: string) => void;
  logout: () => void;
}

/**
 * Client-side auth/session state. Server state (profile, applications) lives in
 * TanStack Query; Zustand owns this small, cross-cutting client slice.
 */
export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isAuthenticated: false,
  login: (email) =>
    set({
      user: {
        id: 'placeholder-user',
        name: email.split('@')[0] ?? 'User',
        email,
        role: 'user',
      },
      token: 'placeholder-token',
      isAuthenticated: true,
    }),
  logout: () => set({ user: null, token: null, isAuthenticated: false }),
}));
