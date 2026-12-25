import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";
import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from "firebase/auth";
import { serviceConfig } from "./config";

export const firebaseConfigured = serviceConfig.firebaseConfigured;

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let analyticsInitialized = false;

export function getFirebaseApp(): FirebaseApp {
  if (!firebaseConfigured) {
    throw new Error("Firebase is not configured in environment variables.");
  }
  if (!cachedApp) {
    cachedApp = getApps().length
      ? getApp()
      : initializeApp(serviceConfig.firebase);
  }
  if (!analyticsInitialized && typeof window !== "undefined" && serviceConfig.firebase.measurementId) {
    analyticsInitialized = true;
    void isSupported()
      .then((supported) => {
        if (supported && cachedApp) {
          getAnalytics(cachedApp);
        }
      })
      .catch(() => {});
  }
  return cachedApp;
}

export function getFirebaseAuth(): Auth {
  if (!cachedAuth) {
    cachedAuth = getAuth(getFirebaseApp());
  }
  return cachedAuth;
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const credential = await signInWithEmailAndPassword(
    getFirebaseAuth(),
    email.trim(),
    password,
  );
  return credential.user;
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName?: string,
): Promise<User> {
  const credential = await createUserWithEmailAndPassword(
    getFirebaseAuth(),
    email.trim(),
    password,
  );
  if (displayName?.trim()) {
    await updateProfile(credential.user, { displayName: displayName.trim() });
  }
  return credential.user;
}

export async function signInWithGooglePopup(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const credential = await signInWithPopup(getFirebaseAuth(), provider);
  return credential.user;
}

export async function sendPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(getFirebaseAuth(), email.trim());
}

export async function sendVerificationEmail(user?: User): Promise<void> {
  const target = user ?? getFirebaseAuth().currentUser;
  if (!target) {
    throw new Error("No signed-in user available for verification.");
  }
  await sendEmailVerification(target);
}

export async function reloadCurrentUser(): Promise<User | null> {
  const user = getFirebaseAuth().currentUser;
  if (!user) return null;
  await user.reload();
  return getFirebaseAuth().currentUser;
}

export function isGoogleAuthUser(user?: User | null): boolean {
  const target = user ?? (firebaseConfigured ? getFirebaseAuth().currentUser : null);
  if (!target) return false;
  return target.providerData.some((p) => p.providerId === "google.com");
}

export async function reauthenticateAndDeleteUser(password?: string): Promise<void> {
  const user = getFirebaseAuth().currentUser;
  if (!user) {
    throw new Error("No signed-in user found.");
  }
  if (isGoogleAuthUser(user)) {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    await reauthenticateWithPopup(user, provider);
  } else {
    if (!user.email || !password) {
      throw new Error("Enter your password to verify before deleting.");
    }
    const credential = EmailAuthProvider.credential(user.email, password);
    await reauthenticateWithCredential(user, credential);
  }
  await deleteUser(user);
}

export async function firebaseSignOut(): Promise<void> {
  if (!firebaseConfigured) return;
  await signOut(getFirebaseAuth());
}

export async function getFirebaseIdToken(forceRefresh = false): Promise<string | null> {
  if (!firebaseConfigured) return null;
  const user = getFirebaseAuth().currentUser;
  if (!user) return null;
  return user.getIdToken(forceRefresh);
}

export async function getAuthHeaders(): Promise<Record<string, string>> {
  const token = await getFirebaseIdToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function subscribeAuthState(callback: (user: User | null) => void): () => void {
  if (!firebaseConfigured) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(getFirebaseAuth(), callback);
}
