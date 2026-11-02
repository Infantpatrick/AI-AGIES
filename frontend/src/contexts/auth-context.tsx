"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  type UserResponse,
  ApiClientError,
  getMe,
  login as apiLogin,
  logout as apiLogout,
  refreshToken,
  register as apiRegister,
} from "@/lib/api-client";

interface AuthState {
  user: UserResponse | null;
  loading: boolean;
}

interface AuthContextValue extends AuthState {
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({ user: null, loading: true });

  // On mount, try to fetch the current user (uses HttpOnly cookies)
  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      try {
        const user = await getMe();
        if (!cancelled) setState({ user, loading: false });
      } catch {
        // Not authenticated — try silent refresh
        try {
          await refreshToken();
          const user = await getMe();
          if (!cancelled) setState({ user, loading: false });
        } catch {
          if (!cancelled) setState({ user: null, loading: false });
        }
      }
    };
    init();
    return () => {
      cancelled = true;
    };
  }, []);

  // Silent refresh every 13 minutes (access token expires at 15)
  useEffect(() => {
    if (!state.user) return;
    const id = setInterval(
      async () => {
        try {
          await refreshToken();
          const user = await getMe();
          setState((s) => ({ ...s, user }));
        } catch {
          setState({ user: null, loading: false });
        }
      },
      13 * 60 * 1000
    );
    return () => clearInterval(id);
  }, [state.user]);

  const login = useCallback(async (email: string, password: string) => {
    const user = await apiLogin(email, password);
    setState({ user, loading: false });
  }, []);

  const register = useCallback(async (email: string, password: string) => {
    const user = await apiRegister(email, password);
    setState({ user, loading: false });
  }, []);

  const logout = useCallback(async () => {
    await apiLogout();
    setState({ user: null, loading: false });
  }, []);

  const refresh = useCallback(async () => {
    await refreshToken();
    const user = await getMe();
    setState({ user, loading: false });
  }, []);

  return (
    <AuthContext.Provider
      value={{ ...state, login, register, logout, refresh }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}

/** Export ApiClientError for use in components */
export { ApiClientError };
