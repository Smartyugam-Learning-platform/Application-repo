import { useState, type FormEvent } from "react";
import type { User } from "firebase/auth";
import {
  Link,
  Navigate,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { Art } from "../art/Art";
import { Brand, DictSelect, I } from "../components/ui";
import { GoogleAuthButton } from "../components/GoogleAuthButton";
import { classes } from "../curriculum/classes";
import { boardNames, gradeName } from "../data/catalog";
import { useSession } from "../store/local";
import { useAuth } from "../contexts/AuthContext";
import { isApiConfigured } from "../api/client";
import { classCodeForGrade, learningApi } from "../api/learning";
import {
  firebaseConfigured,
  reloadCurrentUser,
  sendPasswordReset,
  sendVerificationEmail,
  signInWithEmail,
  signUpWithEmail,
} from "../services/firebase";
import {
  homeFor,
  listStudents,
  signIn,
  signInWithFirebaseUser,
  signInWithGoogle,
  signUp,
  type Profile,
  type Registration,
} from "../services/auth";

const steps = ["register", "board", "class", "preferences"];
const headings = [
  "Begin your learning journey.",
  "Choose your curriculum.",
  "Choose your class.",
  "How do you like to learn?",
];
const preferences = [
  "Illustrated stories",
  "Visual experiments",
  "Listen and learn",
  "Guided practice",
];
function pathFor(index: number) {
  return index === 0 ? "/register" : "/onboarding/" + steps[index];
}

function firebaseErrorMessage(err: unknown): string {
  const code =
    typeof err === "object" && err && "code" in err
      ? String((err as { code?: unknown }).code)
      : "";
  if (
    code === "auth/invalid-credential" ||
    code === "auth/wrong-password" ||
    code === "auth/user-not-found"
  )
    return "No account found or invalid email/password. Please sign up first.";
  if (code === "auth/email-already-in-use")
    return "An account with this email already exists. Try signing in.";
  if (code === "auth/weak-password")
    return "Password must be at least 6 characters.";
  if (code === "auth/invalid-email")
    return "Please enter a valid email address.";
  return "Authentication failed. Please try again.";
}

export function Onboarding({ sign = false }: { sign?: boolean }) {
  const navigate = useNavigate();
  const { step = "register" } = useParams();
  const [query] = useSearchParams();
  const requestedClass = classes.find((c) => c.id === query.get("class"));
  const index = steps.indexOf(step);
  const { enter, profile, set, notice } = useSession();
  const { syncWithBackend } = useAuth();
  const [students] = useState(listStudents);
  const [selected, pick] = useState(students[0].id);
  const [draft, save] = useState<Registration>({
    name: "",
    grade: requestedClass?.grade ?? "LKG",
    board: boardNames[0],
    preference: preferences[0],
  });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [useDemo, setUseDemo] = useState(!firebaseConfigured);
  const [submitting, setSubmitting] = useState(false);
  const [pendingVerifyEmail, setPendingVerifyEmail] = useState<string | null>(
    null,
  );
  const [googleKey, linkGoogle] = useState("");
  const [error, showError] = useState("");

  if (profile) return <Navigate replace to={homeFor(profile)} />;
  if (!sign && !firebaseConfigured && (index < 0 || (index > 0 && draft.name.trim().length < 2)))
    return <Navigate replace to="/register" />;

  function openStudent(student: Profile) {
    enter(student);
    navigate(homeFor(student), { replace: true });
  }

  async function syncLearningProfile(student: Profile) {
    if (!isApiConfigured()) return;
    try {
      await learningApi.updateProfile({
        class_code: classCodeForGrade(student.grade),
        grade: student.grade,
        board: student.board,
      });
    } catch {
      // Fall back to local profile state if backend profile endpoint is unavailable.
    }
  }

  async function proceedAfterFirebaseAuth(user: User) {
    const synced = await syncWithBackend();
    const existing = signInWithFirebaseUser(user.uid);
    if (existing) {
      const nextStudent = synced ? { ...existing, role: synced.role } : existing;
      await syncLearningProfile(nextStudent);
      openStudent(nextStudent);
      return;
    }
    const setupPath = requestedClass
      ? `/profile-setup?class=${encodeURIComponent(requestedClass.id)}`
      : "/profile-setup";
    navigate(setupPath, { replace: true });
  }

  function google(key: string) {
    try {
      const existing = signInWithGoogle(key);
      if (existing) return openStudent(existing);
      linkGoogle(key);
      showError("");
      save({ ...draft, name: "" });
      if (sign) navigate("/register", { replace: true });
    } catch {
      showError(
        "We couldn’t open this profile. Check browser storage and try again.",
      );
    }
  }

  async function handleFirebaseGoogle(user: User) {
    showError("");
    setSubmitting(true);
    try {
      await proceedAfterFirebaseAuth(user);
    } catch {
      showError(
        "We couldn’t open this profile. Check browser storage and try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCheckVerification() {
    showError("");
    setSubmitting(true);
    try {
      const refreshed = await reloadCurrentUser();
      if (!refreshed) {
        showError("Session expired. Please sign in with your email and password.");
        setPendingVerifyEmail(null);
        return;
      }
      if (!refreshed.emailVerified) {
        showError(
          "Your email is not verified yet. Open the link in your inbox, then try again.",
        );
        return;
      }
      setPendingVerifyEmail(null);
      await proceedAfterFirebaseAuth(refreshed);
    } catch (err) {
      showError(firebaseErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendVerification() {
    showError("");
    try {
      await sendVerificationEmail();
      notice("Verification email sent. Check your inbox.");
    } catch (err) {
      showError(firebaseErrorMessage(err));
    }
  }

  async function handlePasswordReset() {
    showError("");
    if (!email.trim()) {
      showError("Enter your email address first to reset your password.");
      return;
    }
    try {
      await sendPasswordReset(email);
      notice("Password reset email sent. Check your inbox.");
    } catch (err) {
      showError(firebaseErrorMessage(err));
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    showError("");

    if (sign && firebaseConfigured && !useDemo) {
      if (!email.trim() || !password) {
        showError("Enter your email and password.");
        return;
      }
      setSubmitting(true);
      try {
        const user = await signInWithEmail(email, password);
        if (!user.emailVerified) {
          setPendingVerifyEmail(user.email || email.trim());
          showError(
            "Please verify your email address before signing in. Check your inbox for the verification link.",
          );
          return;
        }
        await proceedAfterFirebaseAuth(user);
      } catch (err) {
        showError(firebaseErrorMessage(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!sign && firebaseConfigured) {
      if (!email.trim()) {
        showError("Enter a valid email address.");
        return;
      }
      if (password.length < 6) {
        showError("Password must be at least 6 characters.");
        return;
      }
      if (password !== confirmPassword) {
        showError("Passwords do not match.");
        return;
      }
      setSubmitting(true);
      try {
        const user = await signUpWithEmail(email, password);
        await sendVerificationEmail(user);
        setPendingVerifyEmail(user.email || email.trim());
        notice("Verification email sent. Check your inbox.");
      } catch (err) {
        showError(firebaseErrorMessage(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    try {
      if (sign) return openStudent(signIn(selected));
      if (draft.name.trim().length < 2) {
        showError("Enter a nickname with at least two characters.");
        return;
      }
      if (index < steps.length - 1)
        return navigate(pathFor(index + 1), { replace: true });
      const student = signUp(draft, googleKey);
      set(student.id + ".preference", draft.preference);
      notice("Your learning space is ready.");
      openStudent(student);
    } catch {
      showError(
        "We couldn’t save this session. Allow browser storage and try again.",
      );
    }
  }

  return (
    <div className="onboarding">
      <header className="wrap nav-wrap">
        <Brand />
        <Link
          replace
          to={sign ? "/register" : "/signin"}
          onClick={() => {
            linkGoogle("");
            setPendingVerifyEmail(null);
            showError("");
          }}
        >
          {sign ? "Sign up" : "Sign in"}
        </Link>
      </header>
      <main id="main" className="onboard-grid">
        <aside>
          <Art kind="island" label="LearnPlay learning island" />
          <h2>Your next discovery awaits.</h2>
        </aside>
        <form className="panel onboard-form" onSubmit={submit}>
          <Link className="back-home" to="/">
            <I n="arrow-left" /> Back to home
          </Link>
          <div className="kicker">
            {sign || firebaseConfigured
              ? "LITTLE EXPLORERS · LKG TO CLASS 5"
              : "GETTING STARTED · STEP " + (index + 1) + " OF " + steps.length}
          </div>
          {!sign && !firebaseConfigured && (
            <progress
              value={index + 1}
              max={steps.length}
              aria-label="Signup progress"
            />
          )}
          <h1 aria-live="polite">
            {pendingVerifyEmail
              ? "Verify your email."
              : sign
                ? "Welcome back."
                : firebaseConfigured
                  ? "Create your account."
                  : headings[index]}
          </h1>
          {pendingVerifyEmail ? (
            <div className="stack">
              <p>
                We sent a verification link to <strong>{pendingVerifyEmail}</strong>.
                Click the link in your inbox, then press{" "}
                <strong>I&apos;ve verified my email</strong> to complete your
                profile.
              </p>
              {error && <p role="alert">{error}</p>}
              <div className="actions">
                <button
                  type="button"
                  className="btn"
                  disabled={submitting}
                  onClick={() => void handleCheckVerification()}
                >
                  {submitting ? "Checking…" : "I've verified my email"}{" "}
                  <I n="arrow-right" />
                </button>
                <button
                  type="button"
                  className="btn secondary"
                  disabled={submitting}
                  onClick={() => void handleResendVerification()}
                >
                  Resend verification email
                </button>
              </div>
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setPendingVerifyEmail(null);
                  showError("");
                }}
              >
                Use a different email
              </button>
            </div>
          ) : (
            <>
              {(sign || index === 0 || firebaseConfigured) &&
                (googleKey && !sign ? (
                  <div className="google-connected">
                    <img src="/art/google-g.png" alt="" width={20} height={20} />
                    Google account selected
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => linkGoogle("")}
                    >
                      Disconnect
                    </button>
                  </div>
                ) : (
                  <GoogleAuthButton
                    key={sign ? "signin" : "register"}
                    signIn={sign}
                    onSuccess={google}
                    onFirebaseSuccess={handleFirebaseGoogle}
                  />
                ))}
              {sign ? (
                firebaseConfigured && !useDemo ? (
                  <>
                    <p>Sign in with your email and password.</p>
                    <label>
                      Email
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        placeholder="student@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </label>
                    <label>
                      Password
                      <input
                        type="password"
                        required
                        autoComplete="current-password"
                        placeholder="Enter your password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                    </label>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: "1rem",
                        flexWrap: "wrap",
                      }}
                    >
                      <button
                        type="button"
                        className="text-button"
                        onClick={handlePasswordReset}
                      >
                        Forgot password?
                      </button>
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => {
                          showError("");
                          setUseDemo(true);
                        }}
                      >
                        Use a demo profile instead
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <p>
                      Choose a local demo profile to enter your learning village.
                    </p>
                    <label>
                      Student profile
                      <select
                        value={selected}
                        onChange={(e) => pick(e.target.value)}
                      >
                        {students.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} · {gradeName(s.grade)} · {s.board}
                          </option>
                        ))}
                      </select>
                    </label>
                    {firebaseConfigured && (
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => {
                          showError("");
                          setUseDemo(false);
                        }}
                      >
                        Sign in with email instead
                      </button>
                    )}
                  </>
                )
              ) : firebaseConfigured ? (
                <>
                  <p>
                    {requestedClass &&
                      "Signing up for " + requestedClass.displayName + ". "}
                    Enter your email and password to create your account.
                  </p>
                  <label>
                    Email
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="student@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </label>
                  <label>
                    Password
                    <input
                      type="password"
                      required
                      minLength={6}
                      autoComplete="new-password"
                      placeholder="At least 6 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </label>
                  <label>
                    Confirm password
                    <input
                      type="password"
                      required
                      minLength={6}
                      autoComplete="new-password"
                      placeholder="Re-enter your password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                    />
                  </label>
                </>
              ) : index === 0 ? (
                <>
                  <p>
                    {requestedClass &&
                      "Signing up for " + requestedClass.displayName + ". "}
                    Use a nickname for this demo. Progress stays in this browser.
                  </p>
                  <label>
                    Student nickname
                    <input
                      required
                      autoComplete="off"
                      maxLength={40}
                      placeholder="e.g. Alex"
                      value={draft.name}
                      onChange={(e) => save({ ...draft, name: e.target.value })}
                    />
                  </label>
                </>
              ) : index === 2 ? (
                <DictSelect
                  label="Class level"
                  value={gradeName(draft.grade)}
                  items={classes.map((c) => c.displayName)}
                  change={(label) => {
                    const choice = classes.find((c) => c.displayName === label);
                    if (choice) save({ ...draft, grade: choice.grade });
                  }}
                />
              ) : (
                (index === 1 ? boardNames : preferences).map((option, i) => {
                  const field = index === 1 ? "board" : "preference";
                  const chosen = option === draft[field];
                  return (
                    <button
                      type="button"
                      key={option}
                      aria-pressed={chosen}
                      className={"choice " + (chosen ? "selected" : "")}
                      onClick={() => save({ ...draft, [field]: option })}
                    >
                      <I n={["book", "lightbulb", "mic", "pencil"][i]} />
                      <span>{option}</span>
                      <I n={chosen ? "check-circle-fill" : "circle"} />
                    </button>
                  );
                })
              )}
              {error && <p role="alert">{error}</p>}
              <div className="actions">
                {!sign && !firebaseConfigured && index > 0 && (
                  <button
                    type="button"
                    className="btn secondary"
                    onClick={() =>
                      navigate(pathFor(index - 1), { replace: true })
                    }
                  >
                    Back
                  </button>
                )}
                <button type="submit" className="btn" disabled={submitting}>
                  {submitting
                    ? "Please wait…"
                    : sign
                      ? "Sign in"
                      : firebaseConfigured
                        ? "Create account"
                        : index === steps.length - 1
                          ? "Enter my village"
                          : "Continue"}{" "}
                  <I n="arrow-right" />
                </button>
              </div>
              {sign ? (
                <p>
                  New here?{" "}
                  <Link replace className="text-button" to="/register">
                    Create a student account
                  </Link>
                </p>
              ) : (
                <p>
                  Already have an account?{" "}
                  <Link
                    replace
                    className="text-button"
                    to="/signin"
                    onClick={() => linkGoogle("")}
                  >
                    Sign in
                  </Link>
                </p>
              )}
            </>
          )}
        </form>
      </main>
    </div>
  );
}
