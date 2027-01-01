import { sendEmailVerification, type User } from "firebase/auth";
import { useState, type FormEvent } from "react";
import { api } from "../lib/api";
import { authMessage } from "../lib/firebase";
import { SYLLABUS } from "../lib/format";
import { useTitle } from "../lib/hooks";
import type { Profile } from "../lib/types";
import { Brand } from "../ui/Brand";
import { Notice } from "../ui/ui";
import { useAuth } from "./AuthProvider";

export function VerifyEmail() {
  const { user, refresh, signOut } = useAuth();
  const [message, setMessage] = useState<{ tone: "good" | "bad"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useTitle("Confirm your email");

  const check = async () => {
    setBusy(true);
    await refresh().catch(() => undefined);
    setBusy(false);
    setMessage({ tone: "bad", text: "Your email is not confirmed yet. Open the link in the email first." });
  };
  const resend = async () => {
    try {
      if (user) await sendEmailVerification(user);
      setMessage({ tone: "good", text: "We sent the email again." });
    } catch (reason) {
      setMessage({ tone: "bad", text: authMessage(reason) });
    }
  };
  return (
    <main className="center">
      <div className="door">
        <Brand />
        <h1>Confirm your email</h1>
        <p>We sent a link to <strong>{user?.email}</strong>. Open it, then come back here.</p>
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
        <div className="row">
          <button className="btn" disabled={busy} onClick={check}>I have confirmed it</button>
          <button className="btn quiet" onClick={resend}>Send again</button>
        </div>
        <button className="link small" style={{ alignSelf: "start" }} onClick={signOut}>Use another account</button>
      </div>
    </main>
  );
}

/** The name the student typed when signing up. A Google account name is not used. */
const typedName = (user: User | null) =>
  user?.providerData.some((provider) => provider.providerId === "google.com") ? "" : (user?.displayName ?? "");

export function Setup() {
  const { user, profile, setProfile, signOut } = useAuth();
  const [name, setName] = useState(profile?.nickname ?? typedName(user));
  const [school, setSchool] = useState(profile?.school ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useTitle("Set up your profile");

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      setProfile(
        await api<Profile>("/learning/profile", {
          method: "PATCH",
          body: { grade_code: "class-09", nickname: name.trim(), school: school.trim() || null },
        }),
      );
    } catch (reason) {
      setError((reason as Error).message);
      setBusy(false);
    }
  };
  return (
    <main className="center">
      <form className="door" onSubmit={save}>
        <Brand />
        <div>
          <h1>Set up your profile</h1>
          <p className="muted" style={{ marginTop: 6 }}>{SYLLABUS}</p>
        </div>
        {error && <Notice tone="bad">{error}</Notice>}
        <label className="field">Your name
          <input className="input" required maxLength={80} autoComplete="given-name" placeholder="What should we call you?" value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label className="field">School (optional)
          <input className="input" maxLength={120} value={school} onChange={(event) => setSchool(event.target.value)} />
        </label>
        <p className="small muted" style={{ marginTop: -8 }}>You can change your name and school later.</p>
        <button className="btn" disabled={busy || !name.trim()}>{busy ? "Saving…" : "Start learning"}</button>
        <button type="button" className="link small" style={{ alignSelf: "start" }} onClick={signOut}>Sign out</button>
      </form>
    </main>
  );
}

export function Blocked({ title, text, retry }: { title: string; text: string; retry?: () => void }) {
  const { user, signOut } = useAuth();
  return (
    <main className="center">
      <div className="door">
        <Brand />
        <h1>{title}</h1>
        <p>{text}</p>
        <div className="row">
          {retry && <button className="btn" onClick={retry}>Try again</button>}
          {user && <button className="btn quiet" onClick={signOut}>Sign out</button>}
        </div>
      </div>
    </main>
  );
}
