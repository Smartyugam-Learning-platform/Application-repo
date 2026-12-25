import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useSession } from "../store/local";
import { homeFor } from "../services/auth";

export function RequireAuth({ children }: { children: ReactNode }) {
  const { profile } = useSession();
  const { backendUser, loading } = useAuth();

  if (loading) {
    return (
      <main id="main" className="wrap" style={{ padding: "2rem 0" }}>
        <p role="status">Verifying session…</p>
      </main>
    );
  }

  if (!profile && !backendUser) {
    return <Navigate to="/signin" replace />;
  }

  return <>{children}</>;
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { profile } = useSession();
  const { backendUser, isAdmin, loading } = useAuth();

  if (loading) {
    return (
      <main id="main" className="wrap" style={{ padding: "2rem 0" }}>
        <p role="status">Checking permissions…</p>
      </main>
    );
  }

  if (!profile && !backendUser) {
    return <Navigate to="/signin" replace />;
  }

  if (!isAdmin) {
    return (
      <Navigate to={profile ? homeFor(profile) : "/syllabi"} replace />
    );
  }

  return <>{children}</>;
}
