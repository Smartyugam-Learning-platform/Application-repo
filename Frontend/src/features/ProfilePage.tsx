import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { Art } from "../art/Art";
import { isApiConfigured } from "../api/client";
import { classCodeForGrade, learningApi } from "../api/learning";
import { Brand, DictSelect, I } from "../components/ui";
import { useAuth } from "../contexts/AuthContext";
import { classes } from "../curriculum/classes";
import type { Grade } from "../curriculum/config";
import { boardNames, gradeName } from "../data/catalog";
import {
  homeFor,
  signUpWithFirebaseUser,
  updateStudentProfile,
  type Profile,
} from "../services/auth";
import { firebaseConfigured, getFirebaseAuth } from "../services/firebase";
import { useSession } from "../store/local";

const preferences = [
  "Illustrated stories",
  "Visual experiments",
  "Listen and learn",
  "Guided practice",
];

function boardLabel(board: string): string {
  return board === "Tamil Nadu State Board"
    ? "Tamil Nadu State Board (Samacheer Kalvi)"
    : board;
}

export function ProfilePage({ setup = false }: { setup?: boolean }) {
  const navigate = useNavigate();
  const [query] = useSearchParams();
  const requestedClass = classes.find((c) => c.id === query.get("class"));
  const { profile, enter, set, values, notice } = useSession();
  const { backendUser, role, syncWithBackend } = useAuth();

  const firebaseUser = firebaseConfigured
    ? getFirebaseAuth().currentUser
    : null;

  if (!profile && !firebaseUser) {
    return <Navigate to="/signin" replace />;
  }

  const initialPref =
    profile && typeof values[profile.id + ".preference"] === "string"
      ? (values[profile.id + ".preference"] as string)
      : preferences[0];

  const [name, setName] = useState(
    profile?.name ||
      firebaseUser?.displayName ||
      firebaseUser?.email?.split("@")[0] ||
      "",
  );
  const [grade, setGrade] = useState<Grade>(
    profile?.grade ?? requestedClass?.grade ?? "3",
  );
  const [board, setBoard] = useState(profile?.board || boardNames[0]);
  const [preference, setPreference] = useState(initialPref);
  const [school, setSchool] = useState(profile?.school || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (name.trim().length < 2) {
      setError("Enter a nickname with at least two characters.");
      return;
    }

    setSaving(true);
    try {
      let saved: Profile;
      if (profile) {
        saved = updateStudentProfile(profile.id, {
          name,
          grade,
          board,
          school,
          role: backendUser?.role ?? profile.role ?? role,
        });
      } else if (firebaseUser) {
        const synced = await syncWithBackend();
        saved = signUpWithFirebaseUser(
          { name, grade, board, preference },
          firebaseUser.uid,
          firebaseUser.email,
          synced?.role ?? "student",
          school,
        );
      } else {
        setError("Please sign in first.");
        return;
      }

      if (isApiConfigured() && (backendUser || firebaseUser)) {
        await learningApi.updateProfile({
          class_code: classCodeForGrade(saved.grade),
          grade: saved.grade,
          board: saved.board,
        });
      }

      set(saved.id + ".preference", preference);
      enter(saved);
      notice(setup ? "Your learning space is ready." : "Profile updated.");
      navigate(homeFor(saved), { replace: true });
    } catch {
      setError("Could not save your profile. Please check your inputs.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="onboarding">
      <header className="wrap nav-wrap">
        <Brand />
        {profile && (
          <Link className="btn secondary" to={homeFor(profile)}>
            <I n="house" /> Back to dashboard
          </Link>
        )}
      </header>
      <main id="main" className="onboard-grid">
        <aside>
          <Art kind="island" label="LearnPlay learning island" />
          <h2>
            {setup
              ? "Tell us about you before we start."
              : "Your student profile."}
          </h2>
        </aside>
        <form className="panel onboard-form" onSubmit={handleSubmit}>
          <div className="kicker">
            {setup ? "STUDENT PROFILE SETUP" : "COMMON STUDENT PROFILE"}
          </div>
          <h1>
            {setup ? "Complete your student details." : "Edit your profile."}
          </h1>
          <p>
            Choose your nickname, standard, and syllabus so we load the right
            lessons for you.
          </p>

          <label>
            Student nickname
            <input
              required
              minLength={2}
              maxLength={40}
              placeholder="e.g. Alex"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>

          {setup ? (
            <DictSelect
              label="Standard / Class"
              value={gradeName(grade)}
              items={classes.map((c) => c.displayName)}
              change={(label) => {
                const choice = classes.find((c) => c.displayName === label);
                if (choice) setGrade(choice.grade);
              }}
            />
          ) : (
            <label>
              Standard / Class (one class per email)
              <input value={gradeName(grade)} disabled readOnly />
            </label>
          )}

          <DictSelect
            label="Syllabus / Board"
            value={boardLabel(board)}
            items={boardNames.map(boardLabel)}
            change={(label) => {
              const match = boardNames.find((b) => boardLabel(b) === label);
              if (match) setBoard(match);
            }}
          />

          <DictSelect
            label="Learning preference"
            value={preference}
            items={preferences}
            change={setPreference}
          />

          <label>
            School name (optional)
            <input
              maxLength={100}
              placeholder="e.g. Smartyugam Public School"
              value={school}
              onChange={(e) => setSchool(e.target.value)}
            />
          </label>

          {error && <p role="alert">{error}</p>}

          <div className="actions">
            <button type="submit" className="btn" disabled={saving}>
              {saving
                ? "Saving…"
                : setup
                  ? "Save & enter dashboard"
                  : "Save profile"}{" "}
              <I n="arrow-right" />
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
