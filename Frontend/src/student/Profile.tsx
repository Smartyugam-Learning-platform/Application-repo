import { useState, type FormEvent } from "react";
import { useAuth } from "../auth/AuthProvider";
import { api } from "../lib/api";
import { SYLLABUS } from "../lib/format";
import { useTitle } from "../lib/hooks";
import type { Profile } from "../lib/types";
import { Head, Notice } from "../ui/ui";
import { DeleteAccount } from "./DeleteAccount";

export default function ProfilePage() {
  useTitle("Profile");
  const { account, profile, setProfile, signOut } = useAuth();
  const [name, setName] = useState(profile?.nickname ?? "");
  const [school, setSchool] = useState(profile?.school ?? "");
  const [message, setMessage] = useState<{ tone: "good" | "bad"; text: string } | null>(null);
  const save = async (event: FormEvent) => {
    event.preventDefault();
    try {
      setProfile(await api<Profile>("/learning/profile", { method: "PATCH", body: { nickname: name.trim(), school: school.trim() || null } }));
      setMessage({ tone: "good", text: "Your profile is saved." });
    } catch (reason) {
      setMessage({ tone: "bad", text: (reason as Error).message });
    }
  };
  return (
    <>
      <Head title="Profile">{account?.email}</Head>
      <form className="panel stack" style={{ maxWidth: 520 }} onSubmit={save}>
        {message && <Notice tone={message.tone}>{message.text}</Notice>}
        <label className="field">Your name<input className="input" required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} /></label>
        <label className="field">School<input className="input" maxLength={120} value={school} onChange={(event) => setSchool(event.target.value)} /></label>
        <p className="muted">{SYLLABUS}</p>
        <div className="row"><button className="btn" disabled={!name.trim()}>Save</button><button type="button" className="btn quiet" onClick={signOut}>Sign out</button></div>
      </form>
      <DeleteAccount />
    </>
  );
}
