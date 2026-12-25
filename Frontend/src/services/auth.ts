import { classes } from "../curriculum/classes";
import type { Grade } from "../curriculum/config";
import { demos, boardNames } from "../data/catalog";
import { firebaseSignOut } from "./firebase";

export type UserRole = "student" | "admin";
export type Profile = {
  id: string;
  name: string;
  grade: Grade;
  board: string;
  world: "explorers";
  firebaseUid?: string;
  email?: string;
  role?: UserRole;
  school?: string;
};
export type Registration = Pick<Profile, "name" | "grade" | "board"> & {
  preference: string;
};

const sessionKey = "learnplay.explorers.session.v1";
const directoryKey = "learnplay.explorers.accounts.v1";
type Directory = {
  students: Profile[];
  google: Record<string, string>;
};

function directory(): Directory {
  const raw = localStorage.getItem(directoryKey);
  return raw ? JSON.parse(raw) : { students: [], google: {} };
}

export function classFor(profile: Profile) {
  return classes.find((c) => c.grade === profile.grade);
}

export function homeFor(profile: Profile) {
  const config = classFor(profile);
  if (!config) throw new Error("Unsupported class.");
  return "/explorers/" + config.id + "/home";
}

// Local demo only. Replace these operations with the team's session API.
export function demoProfiles(): Profile[] {
  return demos.map((d) => ({ ...d, board: boardNames[0] }));
}

function students(includeGoogle: boolean) {
  try {
    const accounts = directory();
    const linked = new Set(Object.values(accounts.google));
    return [
      ...accounts.students.filter(
        (s) => classFor(s) && (includeGoogle || !linked.has(s.id)),
      ),
      ...demoProfiles(),
    ];
  } catch {
    return demoProfiles();
  }
}

export function listStudents() {
  return students(false);
}

function startSession(profile?: Profile) {
  if (!profile) throw new Error("Student unavailable.");
  sessionStorage.setItem(sessionKey, profile.id);
  return profile;
}

export function signIn(id: string) {
  return startSession(listStudents().find((student) => student.id === id));
}

export function signInWithGoogle(key: string) {
  const accounts = directory();
  const id = accounts.google[key];
  if (!id) return null;
  return startSession(
    accounts.students.find((s) => s.id === id && classFor(s)),
  );
}

export function signInWithFirebaseUser(uid: string) {
  const accounts = directory();
  const key = "firebase:" + uid;
  const id = accounts.google[key];
  if (!id) return null;
  return startSession(
    accounts.students.find((s) => s.id === id && classFor(s)),
  );
}

export function signUpWithFirebaseUser(
  { name, grade, board }: Registration,
  uid: string,
  email?: string | null,
  role: UserRole = "student",
  school?: string,
) {
  const existing = signInWithFirebaseUser(uid);
  if (existing) return existing;
  const accounts = directory();
  const profile: Profile = {
    id: crypto.randomUUID(),
    name: name.trim(),
    grade,
    board,
    world: "explorers",
    firebaseUid: uid,
    email: email || undefined,
    role,
    school: school?.trim() || undefined,
  };
  if (
    !classFor(profile) ||
    !boardNames.includes(board) ||
    profile.name.length < 2
  )
    throw new Error("Invalid student profile.");
  accounts.students.unshift(profile);
  accounts.google["firebase:" + uid] = profile.id;
  localStorage.setItem(directoryKey, JSON.stringify(accounts));
  return startSession(profile);
}

export function updateStudentProfile(
  id: string,
  updates: Partial<Pick<Profile, "name" | "grade" | "board" | "school" | "role">>,
): Profile {
  const accounts = directory();
  const index = accounts.students.findIndex((s) => s.id === id);
  if (index < 0) throw new Error("Student profile not found.");
  const current = accounts.students[index];
  const next: Profile = {
    ...current,
    ...updates,
    name: (updates.name ?? current.name).trim(),
    school:
      updates.school !== undefined
        ? updates.school.trim() || undefined
        : current.school,
  };
  if (!classFor(next) || !boardNames.includes(next.board) || next.name.length < 2) {
    throw new Error("Invalid student profile.");
  }
  accounts.students[index] = next;
  localStorage.setItem(directoryKey, JSON.stringify(accounts));
  return startSession(next);
}

export function signUp(
  { name, grade, board }: Registration,
  googleKey?: string,
) {
  const existing = googleKey && signInWithGoogle(googleKey);
  if (existing) return existing;
  const accounts = directory();
  const profile: Profile = {
    id: crypto.randomUUID(),
    name: name.trim(),
    grade,
    board,
    world: "explorers",
  };
  if (
    !classFor(profile) ||
    !boardNames.includes(board) ||
    profile.name.length < 2
  )
    throw new Error("Invalid student profile.");
  accounts.students.unshift(profile);
  if (googleKey) accounts.google[googleKey] = profile.id;
  localStorage.setItem(directoryKey, JSON.stringify(accounts));
  return startSession(profile);
}

export function restoreSession() {
  try {
    const id = sessionStorage.getItem(sessionKey);
    return students(true).find((student) => student.id === id) ?? null;
  } catch {
    return null;
  }
}

export function removeStudentProfile(id: string): void {
  const accounts = directory();
  accounts.students = accounts.students.filter((s) => s.id !== id);
  for (const [key, value] of Object.entries(accounts.google)) {
    if (value === id) {
      delete accounts.google[key];
    }
  }
  localStorage.setItem(directoryKey, JSON.stringify(accounts));
  sessionStorage.removeItem(sessionKey);
}

export function signOut() {
  sessionStorage.removeItem(sessionKey);
  void firebaseSignOut().catch(() => {});
}

export function resetDemo() {
  signOut();
  localStorage.removeItem(directoryKey);
}
