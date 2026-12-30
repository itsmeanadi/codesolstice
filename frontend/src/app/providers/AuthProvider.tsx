import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  deleteAccount as apiDeleteAccount,
  fetchCurrentUser,
  loginAccount,
  loginDemoAccount,
  logoutAccount,
  registerAccount,
  type LoginInput,
  type RegisterInput,
} from "../../lib/api/auth";
import { ApiClientError, fetchHealth } from "../../lib/api/client";
import type { User } from "../../types/api";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  demoMode: boolean;
  aiProvider: "openai" | "demo";
  login: (input: LoginInput) => Promise<User>;
  register: (input: RegisterInput) => Promise<User>;
  loginDemo: () => Promise<User>;
  logout: () => Promise<void>;
  deleteAccount: (password?: string) => Promise<void>;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [demoMode, setDemoMode] = useState(false);
  const [aiProvider, setAiProvider] = useState<"openai" | "demo">("demo");

  const bootstrap = useCallback(async () => {
    setLoading(true);
    try {
      const [healthResult, meResult] = await Promise.allSettled([
        fetchHealth(),
        fetchCurrentUser(),
      ]);

      if (healthResult.status === "fulfilled") {
        setDemoMode(healthResult.value.demo_mode);
        setAiProvider(healthResult.value.ai_provider);
      }

      if (meResult.status === "fulfilled") {
        setUser(meResult.value);
      } else {
        setUser(null);
        // Only unexpected non-401 errors matter; unauthenticated visitors land on sign-in.
        if (
          meResult.reason instanceof ApiClientError &&
          meResult.reason.status !== 401
        ) {
          // Leave user null and let pages surface connectivity errors on user actions.
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  const login = useCallback(async (input: LoginInput) => {
    const nextUser = await loginAccount(input);
    setUser(nextUser);
    return nextUser;
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const nextUser = await registerAccount(input);
    setUser(nextUser);
    return nextUser;
  }, []);

  const loginDemo = useCallback(async () => {
    const nextUser = await loginDemoAccount();
    setUser(nextUser);
    return nextUser;
  }, []);

  const logout = useCallback(async () => {
    await logoutAccount();
    setUser(null);
  }, []);

  const deleteAccount = useCallback(async (password?: string) => {
    await apiDeleteAccount(password);
    setUser(null);
  }, []);

  const refreshMe = useCallback(async () => {
    try {
      const me = await fetchCurrentUser();
      setUser(me);
    } catch {
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        demoMode,
        aiProvider,
        login,
        register,
        loginDemo,
        logout,
        deleteAccount,
        refreshMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
