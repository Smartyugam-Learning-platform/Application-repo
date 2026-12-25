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
  removeStudentProfile,
  signUpWithFirebaseUser,
  updateStudentProfile,
  type Profile,
} from "../services/auth";
import {
  firebaseConfigured,
  getFirebaseAuth,
  isGoogleAuthUser,
  reauthenticateAndDeleteUser,
} from "../services/firebase";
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

const stoneLockedStyle = {
  background: "#e2e8f0",
  color: "#475569",
  border: "1px solid #cbd5e1",
  borderRadius: "10px",
  padding: "0.65rem 0.85rem",
  cursor: "not-allowed",
  opacity: 0.9,
  fontWeight: 600,
} as const;

export function ProfilePage({ setup = false }: { setup?: boolean }) {
  const navigate = useNavigate();
  const [query] = useSearchParams();
  const requestedClass = classes.find((c) => c.id === query.get("class"));
  const { profile, enter, set, values, notice, logout } = useSession();
  const { backendUser, role, syncWithBackend, clearAuth } = useAuth();

  const firebaseUser = firebaseConfigured
    ? getFirebaseAuth().currentUser
    : null;

  if (!profile && !firebaseUser) {
    return <Navigate to="/signin" replace />;
  }

  const initialPref =
    profile && typeof values[profile.id + ".preference"] === "string"
      ? (values[profile.id + ".preference"] as string)
      : setup
        ? ""
        : preferences[0];

  const [name, setName] = useState(profile?.name || "");
  const [grade, setGrade] = useState<Grade | "">(
    profile?.grade ?? requestedClass?.grade ?? (setup ? "" : "3"),
  );
  const [board, setBoard] = useState(
    profile?.board || (setup ? "" : boardNames[0]),
  );
  const [preference, setPreference] = useState(initialPref);
  const [school, setSchool] = useState(profile?.school || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const isEditMode = !setup && Boolean(profile);
  const usesGoogle = isGoogleAuthUser(firebaseUser);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (!grade) {
      setError("Please select your standard / class.");
      return;
    }
    if (!board) {
      setError("Please select your syllabus / board.");
      return;
    }
    if (name.trim().length < 2) {
      setError("Enter a nickname with at least two characters.");
      return;
    }
    if (!preference) {
      setError("Please select your learning preference.");
      return;
    }

    setSaving(true);
    try {
      let saved: Profile;
      if (profile) {
        saved = updateStudentProfile(profile.id, {
          name,
          grade: profile.grade,
          board: profile.board,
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

  async function handleDeleteProfile() {
    if (!profile) return;
    setDeleteError("");
    setDeleting(true);
    try {
      if (firebaseConfigured && firebaseUser) {
        await reauthenticateAndDeleteUser(usesGoogle ? undefined : deletePassword);
      }
      removeStudentProfile(profile.id);
      clearAuth();
      logout();
      notice("Your profile has been deleted.");
      navigate("/", { replace: true });
    } catch (err) {
      const code =
        typeof err === "object" && err && "code" in err
          ? String((err as { code?: unknown }).code)
          : "";
      if (code === "auth/wrong-password" || code === "auth/invalid-credential") {
        setDeleteError("Incorrect password. Please try again.");
      } else if (code === "auth/popup-closed-by-user") {
        setDeleteError("Google verification was cancelled. Try again.");
      } else if (err instanceof Error && err.message) {
        setDeleteError(err.message);
      } else {
        setDeleteError("Could not verify your account. Please try again.");
      }
    } finally {
      setDeleting(false);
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
              : "Your Little Explorers profile."}
          </h2>
        </aside>
        <div className="stack" style={{ gap: "1.25rem" }}>
          <form className="panel onboard-form" onSubmit={handleSubmit}>
            <div
              style={{
                background:
                  "linear-gradient(135deg, #fef3c7 0%, #fce7f3 50%, #e0f2fe 100%)",
                border: "1px solid rgba(245, 158, 11, 0.28)",
                borderRadius: "14px",
                padding: "1rem 1.15rem",
                marginBottom: "0.75rem",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "0.75rem",
                flexWrap: "wrap",
              }}
            >
              <div>
                <div className="kicker" style={{ marginBottom: "0.2rem" }}>
                  {setup ? "NEW STUDENT SETUP" : "LITTLE EXPLORERS PROFILE"}
                </div>
                <strong style={{ fontSize: "1.15rem" }}>
                  {name.trim() || "Explorer"}
                </strong>
              </div>
              <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
                {grade && <span className="chip">{gradeName(grade)}</span>}
                {board && <span className="chip">{board}</span>}
              </div>
            </div>

            <h1>
              {setup ? "Complete your student details." : "Edit your profile."}
            </h1>
            <p>
              {setup
                ? "Choose your nickname, standard, and syllabus so we load the right lessons for you."
                : "Update your nickname, learning preference, or school. Your standard and syllabus stay locked to this email."}
            </p>

            {isEditMode ? (
              <div
                style={{
                  background: "#f1f5f9",
                  border: "1px solid #cbd5e1",
                  borderRadius: "12px",
                  padding: "0.9rem 1rem",
                  display: "grid",
                  gap: "0.65rem",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.45rem",
                    color: "#475569",
                    fontSize: "0.85rem",
                    fontWeight: 700,
                  }}
                >
                  <I n="lock-fill" /> Locked Academic Track (one standard &amp;
                  one syllabus per email)
                </div>
                <label>
                  Standard / Class
                  <input
                    value={gradeName(grade)}
                    disabled
                    readOnly
                    style={stoneLockedStyle}
                  />
                </label>
                <label>
                  Syllabus / Board
                  <input
                    value={boardLabel(board)}
                    disabled
                    readOnly
                    style={stoneLockedStyle}
                  />
                </label>
              </div>
            ) : (
              <>
                <label>
                  Standard / Class
                  <select
                    required
                    value={grade}
                    onChange={(e) => setGrade(e.target.value as Grade | "")}
                  >
                    <option value="">Select your standard / class</option>
                    {classes.map((c) => (
                      <option key={c.grade} value={c.grade}>
                        {c.displayName}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Syllabus / Board
                  <select
                    required
                    value={board}
                    onChange={(e) => setBoard(e.target.value)}
                  >
                    <option value="">Select your syllabus / board</option>
                    {boardNames.map((b) => (
                      <option key={b} value={b}>
                        {boardLabel(b)}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}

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
              <label>
                Learning preference
                <select
                  required
                  value={preference}
                  onChange={(e) => setPreference(e.target.value)}
                >
                  <option value="">Select your learning preference</option>
                  {preferences.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <DictSelect
                label="Learning preference"
                value={preference}
                items={preferences}
                change={setPreference}
              />
            )}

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

          {isEditMode && (
            <section
              className="panel"
              style={{
                border: "1px solid rgba(220, 38, 38, 0.28)",
                background: "#fff5f5",
              }}
            >
              <h2 style={{ color: "#991b1b" }}>Delete profile</h2>
              <p style={{ fontSize: "0.92rem" }}>
                Picked the wrong standard or syllabus? Delete this profile to
                start fresh with a new registration.
              </p>

              {!confirmDelete ? (
                <button
                  type="button"
                  className="btn secondary"
                  style={{
                    borderColor: "#dc2626",
                    color: "#991b1b",
                  }}
                  onClick={() => {
                    setConfirmDelete(true);
                    setDeleteError("");
                  }}
                >
                  <I n="trash" /> Delete profile
                </button>
              ) : (
                <div className="stack" style={{ gap: "0.75rem" }}>
                  {firebaseConfigured && firebaseUser && !usesGoogle && (
                    <label>
                      Enter your password to confirm deletion
                      <input
                        type="password"
                        autoComplete="current-password"
                        placeholder="Your account password"
                        value={deletePassword}
                        onChange={(e) => setDeletePassword(e.target.value)}
                      />
                    </label>
                  )}
                  {firebaseConfigured && firebaseUser && usesGoogle && (
                    <p style={{ fontSize: "0.9rem" }}>
                      Click below to verify with <strong>Continue with Google</strong>{" "}
                      and permanently delete this profile.
                    </p>
                  )}
                  {deleteError && <p role="alert">{deleteError}</p>}
                  <div className="actions">
                    <button
                      type="button"
                      className="btn secondary"
                      disabled={deleting}
                      onClick={() => {
                        setConfirmDelete(false);
                        setDeletePassword("");
                        setDeleteError("");
                      }}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="btn"
                      style={{ background: "#dc2626", borderColor: "#dc2626" }}
                      disabled={deleting}
                      onClick={() => void handleDeleteProfile()}
                    >
                      {deleting
                        ? "Verifying…"
                        : usesGoogle
                          ? "Continue with Google & Delete"
                          : "Verify password & Delete"}
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
