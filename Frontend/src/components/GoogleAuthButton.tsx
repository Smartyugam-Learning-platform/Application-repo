import { useEffect, useRef, useState } from "react";
import type { User } from "firebase/auth";
import {
  firebaseConfigured,
  signInWithGooglePopup,
} from "../services/firebase";
import {
  googleConfigured,
  googleProfileKey,
  renderGoogleButton,
} from "../services/googleAuth";

export function GoogleAuthButton({
  signIn,
  onSuccess,
  onFirebaseSuccess,
}: {
  signIn: boolean;
  onSuccess: (profileKey: string) => void;
  onFirebaseSuccess?: (user: User) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const success = useRef(onSuccess);
  const firebaseSuccess = useRef(onFirebaseSuccess);
  const [retry, setRetry] = useState(0);
  const [status, setStatus] = useState<
    "loading" | "ready" | "checking" | "error"
  >(firebaseConfigured ? "ready" : "loading");

  useEffect(() => {
    success.current = onSuccess;
  }, [onSuccess]);

  useEffect(() => {
    firebaseSuccess.current = onFirebaseSuccess;
  }, [onFirebaseSuccess]);

  useEffect(() => {
    if (firebaseConfigured || !googleConfigured || !host.current) return;
    const controller = new AbortController();
    const { signal } = controller;
    setStatus("loading");
    function fail() {
      if (signal.aborted) return;
      controller.abort();
      setStatus("error");
    }
    async function receive(credential: string) {
      try {
        setStatus("checking");
        const key = await googleProfileKey(credential);
        if (!signal.aborted) success.current(key);
      } catch {
        fail();
      }
    }
    renderGoogleButton(host.current, signIn, receive, signal)
      .then(() => {
        if (!signal.aborted) setStatus("ready");
      })
      .catch(fail);
    return () => controller.abort();
  }, [signIn, retry]);

  async function handleFirebaseGoogle() {
    try {
      setStatus("checking");
      const user = await signInWithGooglePopup();
      firebaseSuccess.current?.(user);
    } catch {
      setStatus("error");
    }
  }

  return (
    <div className="google-auth">
      {firebaseConfigured ? (
        <button
          type="button"
          className="google-fallback"
          disabled={status === "checking"}
          onClick={handleFirebaseGoogle}
        >
          <img src="/art/google-g.png" alt="" width="20" height="20" />
          {status === "checking"
            ? "Connecting Google…"
            : status === "error"
              ? "Retry Google sign-in"
              : signIn
                ? "Sign in with Google"
                : "Sign up with Google"}
        </button>
      ) : !googleConfigured || status === "error" ? (
        <button
          type="button"
          className="google-fallback"
          disabled={!googleConfigured}
          onClick={() => {
            setStatus("loading");
            setRetry(retry + 1);
          }}
        >
          <img src="/art/google-g.png" alt="" width="20" height="20" />
          {status === "error"
            ? "Retry Google sign-in"
            : signIn
              ? "Sign in with Google"
              : "Sign up with Google"}
        </button>
      ) : (
        <div
          ref={host}
          className="google-button-host"
          inert={status === "checking"}
        />
      )}
      <small role="status">
        {firebaseConfigured
          ? status === "error"
            ? "Google sign-in failed or was cancelled. Try again."
            : status === "checking"
              ? "Checking your Google account…"
              : "Secured by Firebase Authentication."
          : !googleConfigured
            ? "Google sign-in is not configured for this demo yet."
            : status === "error"
              ? "Google sign-in failed. Try again or use a demo profile."
              : status === "loading"
                ? "Loading Google sign-in…"
                : status === "checking"
                  ? "Checking your Google account…"
                  : "Your demo profile and progress stay in this browser."}
      </small>
      <div className="auth-divider">or</div>
    </div>
  );
}
