import { create } from 'zustand';

/**
 * Memory-only admin authentication state.
 * Admin session tokens are intentionally NEVER written to localStorage or sessionStorage.
 */
interface AdminState {
  sessionToken: string | null;
  expiresAt: string | number | null;
  authenticated: boolean;
  setSession: (token: string, expiresAt: string | number) => void;
  clearSession: () => void;
}

export const useAdminStore = create<AdminState>()((set) => ({
  sessionToken: null,
  expiresAt: null,
  authenticated: false,

  setSession: (token, expiresAt) =>
    set({
      sessionToken: token,
      expiresAt,
      authenticated: Boolean(token),
    }),

  clearSession: () =>
    set({
      sessionToken: null,
      expiresAt: null,
      authenticated: false,
    }),
}));
