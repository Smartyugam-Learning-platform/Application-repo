import { EmailAuthProvider, GoogleAuthProvider, reauthenticateWithCredential, reauthenticateWithPopup, signOut } from "firebase/auth";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { forgetResults } from "../labs/results";
import { api, ApiError } from "../lib/api";
import { authMessage, firebaseAuth } from "../lib/firebase";
import { Confirm, Notice } from "../ui/ui";
import { forgetSubject } from "./plan";

/** Deletes the sign-in and everything saved for the student. The student confirms with a fresh sign-in. */
export function DeleteAccount() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const hasPassword = user?.providerData.some((provider) => provider.providerId === "password");

  const close = () => {
    if (busy) return;
    setOpen(false);
    setPassword("");
    setError("");
  };
  const remove = async () => {
    if (!user || busy) return;
    if (hasPassword && !password) return setError("Type your password first.");
    setBusy(true);
    setError("");
    try {
      if (hasPassword) await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email ?? "", password));
      else await reauthenticateWithPopup(user, new GoogleAuthProvider());
      await api("/auth/me", { method: "DELETE" });
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : authMessage(reason));
      setBusy(false);
      return;
    }
    forgetResults();
    forgetSubject();
    await signOut(firebaseAuth());
    navigate("/login", { replace: true, state: { deleted: true } });
  };

  return (
    <section className="panel stack" style={{ maxWidth: 520 }}>
      <h2>Delete account</h2>
      <p className="muted">This removes your sign-in and everything you saved here: progress, test results, notes, and planner.</p>
      <div className="row"><button type="button" className="btn danger" onClick={() => setOpen(true)}>Delete my account</button></div>
      {open && (
        <Confirm title="Delete your account?" action={busy ? "Deleting…" : "Delete account"} danger busy={busy} onConfirm={remove} onClose={close}>
          <form className="stack" onSubmit={(event) => { event.preventDefault(); void remove(); }}>
            <p>Your progress, test results, notes, and planner will be removed. You cannot get them back.</p>
            {error && <Notice tone="bad">{error}</Notice>}
            {hasPassword ? (
              <label className="field">Type your password to confirm
                <input className="input" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
              </label>
            ) : (
              <p>To confirm, choose your Google account again in the next window.</p>
            )}
          </form>
        </Confirm>
      )}
    </section>
  );
}
