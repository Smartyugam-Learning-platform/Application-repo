/// <reference types="vite/client" />

// Vite exposes these values to the browser. Never put secrets here.
const firebase = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim() || "",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || "",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() || "",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || "",
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || "",
  appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim() || "",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID?.trim() || "",
} as const;

export const serviceConfig = {
  apiBaseUrl:
    import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, "") || undefined,
  googleClientId: import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim(),
  firebase,
  firebaseConfigured: Boolean(
    firebase.apiKey && firebase.authDomain && firebase.projectId && firebase.appId,
  ),
} as const;
