import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";

const env = import.meta.env;

const config = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

export const isConfigured = Boolean(config.apiKey && config.projectId && env.VITE_API_BASE_URL);

let cached: Auth | null = null;

export function firebaseAuth(): Auth {
  if (!cached) {
    cached = getAuth(initializeApp(config));
    if (env.VITE_FIREBASE_AUTH_EMULATOR) {
      connectAuthEmulator(cached, env.VITE_FIREBASE_AUTH_EMULATOR, { disableWarnings: true });
    }
  }
  return cached;
}

/** Turn a Firebase error code into a message a student can act on. */
export function authMessage(error: unknown): string {
  const code = (error as { code?: string })?.code ?? "";
  const messages: Record<string, string> = {
    "auth/invalid-credential": "The email or password is not correct.",
    "auth/wrong-password": "The email or password is not correct.",
    "auth/user-not-found": "The email or password is not correct.",
    "auth/email-already-in-use": "This email already has an account. Sign in instead.",
    "auth/weak-password": "Use a password with at least 6 characters.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
    "auth/popup-closed-by-user": "The Google window was closed before you finished.",
    "auth/cancelled-popup-request": "The Google window was closed before you finished.",
    "auth/account-exists-with-different-credential": "This email already has an account. Sign in with your password instead.",
    "auth/user-mismatch": "Choose the same Google account that you use here.",
    "auth/popup-blocked": "Your browser blocked the Google window. Allow pop-ups and try again.",
    "auth/network-request-failed": "No connection. Check your internet and try again.",
    "auth/unauthorized-domain": "This website is not allowed to use Google sign-in yet.",
  };
  return messages[code] ?? "Sign-in did not work. Please try again.";
}
