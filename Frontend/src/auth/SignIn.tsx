import { createUserWithEmailAndPassword, GoogleAuthProvider, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, updateProfile } from "firebase/auth";
import { Eye, EyeOff } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { authMessage, firebaseAuth } from "../lib/firebase";
import { useTitle } from "../lib/hooks";
import { Brand } from "../ui/Brand";
import { Notice } from "../ui/ui";

type Mode = "in" | "up" | "reset";
const TITLES: Record<Mode, string> = { in: "Sign in", up: "Create your account", reset: "Reset your password" };
const PATHS: Record<Mode, string> = { in: "/login", up: "/signup", reset: "/reset" };

const GoogleIcon = () => (
  <svg width="19" height="19" viewBox="0 0 48 48" aria-hidden>
    <path fill="#EA4335" d="M24 9.500c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z" />
    <path fill="#4285F4" d="M46.980 24.550c0-1.570-.15-3.090-.38-4.550H24v9.020h12.940c-.58 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z" />
    <path fill="#FBBC05" d="M10.530 28.590c-.48-1.450-.76-2.990-.76-4.590s.27-3.140.76-4.590l-7.980-6.190C.92 16.460 0 20.120 0 24c0 3.880.92 7.540 2.560 10.780l7.970-6.190z" />
    <path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z" />
  </svg>
);

/** The two strokes of the logo, large, behind the sign-in card. */
export const Ribbons = () => (
  <>
  <svg className="ribbons" viewBox="0 0 1440 900" preserveAspectRatio="xMinYMid slice" aria-hidden>
    <g>
      <path pathLength={1} stroke="#8b0e3a" d="M-90 850L210 655C300 595 300 545 215 485L70 385C-40 300-20 150 110 100L330 50" />
      <circle cx="130" cy="706" r="86" fill="#8b0e3a" style={{ animationDelay: "0.3s" }} />
    </g>
  </svg>
  <svg className="ribbons" viewBox="0 0 1440 900" preserveAspectRatio="xMaxYMid slice" aria-hidden>
    <g>
      <path pathLength={1} stroke="#eea92a" style={{ animationDelay: "0.35s" }} d="M1530 60L1230 300C1160 360 1180 410 1250 460L1370 550C1480 640 1450 800 1310 830L1080 850" />
      <circle cx="1318" cy="230" r="86" fill="#eea92a" style={{ animationDelay: "0.8s" }} />
    </g>
  </svg>
  </>
);

export function SignIn({ mode }: { mode: Mode }) {
  const navigate = useNavigate();
  const deleted = Boolean((useLocation().state as { deleted?: boolean } | null)?.deleted);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  useTitle(TITLES[mode]);

  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (reason) {
      setError(authMessage(reason));
    } finally {
      setBusy(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const auth = firebaseAuth();
    const address = email.trim();
    void run(async () => {
      if (mode === "in") await signInWithEmailAndPassword(auth, address, password);
      if (mode === "up") {
        const { user } = await createUserWithEmailAndPassword(auth, address, password);
        if (name.trim()) await updateProfile(user, { displayName: name.trim() });
        await sendEmailVerification(user);
      }
      if (mode === "reset") {
        await sendPasswordResetEmail(auth, address);
        setSent(true);
      }
    });
  };

  // Google makes the account on the first visit, so this works for new and returning students.
  const google = () =>
    run(() => {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      return signInWithPopup(firebaseAuth(), provider);
    });

  const change = (next: Mode) => {
    setError("");
    setSent(false);
    navigate(PATHS[next]);
  };

  return (
    <main className="gate">
      <Ribbons />
      <div className="door">
        <Link className="brand" to="/" aria-label="Smartyugam.Ai home"><Brand size={42} draw /></Link>
        <h1>{TITLES[mode]}</h1>
        {error && <Notice tone="bad">{error}</Notice>}
        {deleted && !error && <Notice tone="good">Your account and everything saved in it are deleted.</Notice>}
        {sent && <Notice tone="good">If that email has an account, a reset link is on its way.</Notice>}
        {mode !== "reset" && (
          <>
            <button className="btn quiet block" type="button" disabled={busy} onClick={google}><GoogleIcon />Continue with Google</button>
            <div className="or">or</div>
          </>
        )}
        <form className="stack" onSubmit={submit}>
          {mode === "up" && (
            <label className="field">Name
              <input className="input" autoComplete="name" required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} />
            </label>
          )}
          <label className="field">Email
            <input className="input" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>
          {mode !== "reset" && (
            <div className="field"><label htmlFor="password">Password</label>
              <span className="reveal">
                <input id="password" className="input" type={visible ? "text" : "password"} autoComplete={mode === "up" ? "new-password" : "current-password"} required minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} />
                <button type="button" aria-label={visible ? "Hide password" : "Show password"} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={19} aria-hidden /> : <Eye size={19} aria-hidden />}</button>
              </span>
            </div>
          )}
          <button className="btn block" disabled={busy}>{busy ? "Please wait…" : mode === "reset" ? "Send reset link" : mode === "up" ? "Create account" : "Sign in"}</button>
        </form>
        <div className="row spread small">
          {mode === "in" ? (
            <>
              <button className="link" onClick={() => change("up")}>Create an account</button>
              <button className="link" onClick={() => change("reset")}>Forgot password?</button>
            </>
          ) : (
            <button className="link" style={{ margin: "0 auto" }} onClick={() => change("in")}>{mode === "up" ? "I already have an account" : "Back to sign in"}</button>
          )}
        </div>
      </div>
    </main>
  );
}
