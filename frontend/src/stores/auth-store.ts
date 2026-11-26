import { create } from 'zustand';
import type { User } from '../types';
import { loginApi, logoutApi, getMeApi } from '../lib/api';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isInitialized: boolean;
  isLoading: boolean;
  error: string | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  initialize: () => Promise<void>;
  hasPermission: (permission: string) => boolean;
  hasAnyPermission: (permissions: string[]) => boolean;
  hasRole: (role: string) => boolean;
}

/** Roles that implicitly hold every permission. */
const ALL_ACCESS_ROLES = ['Admin', 'Superadmin'];
const isAllAccess = (roles: string[] | undefined) =>
  !!roles?.some((r) => ALL_ACCESS_ROLES.includes(r));

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isAuthenticated: false,
  isInitialized: false,
  isLoading: false,
  error: null,

  login: async (username: string, password: string) => {
    set({ isLoading: true, error: null });
    try {
      const response = await loginApi(username, password);
      const { user } = response;

      set({
        user,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });
    } catch (err: any) {
      const message = err.response?.data?.message || err.message || 'Login failed';
      set({ isLoading: false, error: message });
      throw new Error(message);
    }
  },

  logout: async () => {
    try {
      await logoutApi();
    } catch {
      // Even if the logout API fails, clear local state
    }
    set({ user: null, isAuthenticated: false });
  },

  /**
   * Called on app mount to check if user has valid httpOnly cookies.
   * Calls /auth/me — if the cookie is valid, the server returns the user.
   * If not (401), the user remains unauthenticated.
   */
  initialize: async () => {
    try {
      const response = await getMeApi();
      // Check for valid user — response will be null or empty on 401
      if (response?.user) {
        const { user } = response;
        set({ user, isAuthenticated: true, isInitialized: true });
      } else {
        // No valid session — stay logged out
        set({ isInitialized: true });
      }
    } catch {
      // Unexpected error — stay logged out
      set({ isInitialized: true });
    }
  },

  hasPermission: (permission: string) => {
    const { user } = get();
    if (!user) return false;
    if (isAllAccess(user.roles)) return true;
    return user.permissions.includes(permission);
  },

  hasAnyPermission: (permissions: string[]) => {
    const { user } = get();
    if (!user) return false;
    if (isAllAccess(user.roles)) return true;
    return permissions.some((p) => user.permissions.includes(p));
  },

  hasRole: (role: string) => {
    const { user } = get();
    return !!user?.roles?.includes(role);
  },
}));
