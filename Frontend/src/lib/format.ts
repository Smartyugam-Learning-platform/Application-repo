const DAY = 86_400_000;

/** Today's date in India as YYYY-MM-DD, the same day boundary the server uses. */
export function todayIso(offset = 0): string {
  return new Date(Date.now() + offset * DAY).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

export function shortDate(iso: string): string {
  const date = iso.length === 10 ? new Date(`${iso}T12:00:00+05:30`) : new Date(iso);
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
}

export function dateTime(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
}

export function dueLabel(iso: string): string {
  if (iso === todayIso()) return "Today";
  if (iso === todayIso(1)) return "Tomorrow";
  if (iso === todayIso(-1)) return "Yesterday";
  return shortDate(iso);
}

export const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/** The one syllabus this website teaches. */
export const SYLLABUS = "Class 9 · Tamil Nadu State Board";

export const gradeName = (code: string | null) =>
  !code ? "Not chosen" : code.startsWith("class-") ? `Class ${Number(code.slice(6))}` : code.toUpperCase();
