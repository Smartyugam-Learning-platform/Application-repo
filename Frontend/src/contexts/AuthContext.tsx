import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  apiClient,
  ApiError,
  isApiConfigured,
  type BackendUser,
  type UserRole,
} from "../api/client";
import { subscribeAuthState } from "../services/firebase";

interface AuthContextValue {
  backendUser: BackendUser | null;
  role: UserRole;
  isAdmin: boolean;
  loading: boolean;
  syncError: string | null;
  syncWithBackend: () => Promise<BackendUser | null>;
  clearAuth: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [backendUser, setBackendUser] = useState<BackendUser | null>(null);
  const [loading, setLoading] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const syncWithBackend = useCallback(async (): Promise<BackendUser | null> => {
    if (!isApiConfigured()) {
      return null;
    }
    setLoading(true);
    setSyncError(null);
    try {
      await apiClient.syncAuth();
      const me = await apiClient.getMe();
      setBackendUser(me);
      return me;
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : "Unable to sync user profile with backend.";
      setSyncError(message);
      setBackendUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const clearAuth = useCallback(() => {
    setBackendUser(null);
    setSyncError(null);
  }, []);

  useEffect(() => {
    return subscribeAuthState((firebaseUser) => {
      if (!firebaseUser) {
        clearAuth();
        return;
      }
      if (isApiConfigured()) {
        void syncWithBackend();
      }
    });
  }, [clearAuth, syncWithBackend]);

  const role: UserRole = backendUser?.role === "admin" ? "admin" : "student";

  return (
    <AuthContext.Provider
      value={{
        backendUser,
        role,
        isAdmin: role === "admin",
        loading,
        syncError,
        syncWithBackend,
        clearAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }
  return ctx;
}
