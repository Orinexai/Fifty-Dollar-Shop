import { create } from 'zustand';
import type { WCCustomer } from '../types/woocommerce';
import { authApi } from '../services/api';

interface AuthState {
  user: WCCustomer | null;
  authenticated: boolean;
  initialized: boolean;
  hydrate: () => Promise<void>;
  setUser: (user: WCCustomer | null) => void;
  logout: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  authenticated: false,
  initialized: false,

  hydrate: async () => {
    try {
      const res = await authApi.getMe();
      set({
        user: res.user,
        authenticated: res.authenticated,
        initialized: true,
      });
    } catch {
      set({
        user: null,
        authenticated: false,
        initialized: true,
      });
    }
  },

  setUser: (user) =>
    set({
      user,
      authenticated: Boolean(user),
      initialized: true,
    }),

  logout: async () => {
    try {
      await authApi.logout();
    } finally {
      set({ user: null, authenticated: false });
    }
  },
}));
