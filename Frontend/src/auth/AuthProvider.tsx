import { onIdTokenChanged, signOut as firebaseSignOut, type User } from "firebase/auth";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api } from "../lib/api";
import { firebaseAuth, isConfigured } from "../lib/firebase";
import type { Account, Profile } from "../lib/types";

type Status = "loading" | "signed-out" | "unverified" | "ready" | "error";

interface AuthValue {
  status: Status;
  user: User | null;
  account: Account | null;
  profile: Profile | null;
  error: string;
  setProfile: (profile: Profile) => void;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const Context = createContext<AuthValue | null>(null);

const needsVerification = (user: User) =>
  !user.emailVerified && user.providerData.every((provider) => provider.providerId === "password");

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>(isConfigured ? "loading" : "error");
  const [user, setUser] = useState<User | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState(isConfigured ? "" : "The website settings are missing. Fill in .env.local first.");
  const loadedFor = useRef<string | null>(null);
  const pending = useRef<{ uid: string; work: Promise<void> } | null>(null);

  const open = useCallback(async (next: User) => {
    try {
      const { user: synced } = await api<{ user: Account }>("/auth/sync", { method: "POST" });
      const saved = synced.role === "admin" ? null : await api<Profile | null>("/learning/profile");
      loadedFor.current = next.uid;
      setAccount(synced);
      setProfile(saved);
      setStatus("ready");
    } catch (reason) {
      setError((reason as Error).message);
      setStatus("error");
    }
  }, []);

  const load = useCallback((next: User): Promise<void> => {
    setUser(next);
    if (needsVerification(next)) {
      setStatus("unverified");
      return Promise.resolve();
    }
    // A token refresh and the button can ask at the same time. Share one request.
    if (pending.current?.uid === next.uid) return pending.current.work;
    const work = open(next).finally(() => (pending.current = null));
    pending.current = { uid: next.uid, work };
    return work;
  }, [open]);

  useEffect(() => {
    if (!isConfigured) return;
    return onIdTokenChanged(firebaseAuth(), (next) => {
      if (!next) {
        loadedFor.current = null;
        setUser(null);
        setAccount(null);
        setProfile(null);
        setStatus("signed-out");
      } else if (loadedFor.current !== next.uid) {
        void load(next);
      }
    });
  }, [load]);

  const refresh = useCallback(async () => {
    const current = firebaseAuth().currentUser;
    if (!current) return;
    await current.reload();
    await current.getIdToken(true);
    await load(firebaseAuth().currentUser ?? current);
  }, [load]);

  const signOut = useCallback(async () => {
    await api("/auth/logout", { method: "POST" }).catch(() => undefined);
    await firebaseSignOut(firebaseAuth());
  }, []);

  const value = useMemo(
    () => ({ status, user, account, profile, error, setProfile, refresh, signOut }),
    [status, user, account, profile, error, refresh, signOut],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(Context);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
