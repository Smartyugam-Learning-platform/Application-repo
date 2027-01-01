import { useSyncExternalStore } from "react";
import { api } from "../lib/api";
import { firebaseAuth } from "../lib/firebase";

/** Finished challenges: experiment id to challenge numbers. */
export type LabResults = Record<string, number[]>;

// The database keeps the results. This browser keeps a copy, so nothing is lost while offline.
const keyNow = () => `smartyugam-labs:${firebaseAuth().currentUser?.uid ?? "guest"}`;
const listeners = new Set<() => void>();
let held: { key: string; results: LabResults } = { key: "", results: {} };

export function readResults(): LabResults {
  const key = keyNow();
  if (held.key !== key) {
    let results: LabResults = {};
    try {
      results = JSON.parse(localStorage.getItem(key) ?? "{}") as LabResults;
    } catch {
      // Private windows can block storage.
    }
    held = { key, results };
  }
  return held.results;
}

function keep(results: LabResults) {
  held = { key: keyNow(), results };
  try {
    localStorage.setItem(held.key, JSON.stringify(results));
  } catch {
    // The results are still shown, and still go to the database.
  }
  listeners.forEach((tell) => tell());
}

/** Remove this browser's copy, after the account is deleted. */
export function forgetResults() {
  try {
    localStorage.removeItem(keyNow());
  } catch {
    // There is no copy when storage is blocked.
  }
  held = { key: "", results: {} };
}

const union = (left: number[] = [], right: number[] = []) => [...new Set([...left, ...right])].sort();
const send = (lab: string, done: number[]) =>
  api(`/learning/scholar/labs/${lab}`, { method: "PUT", body: { done }, keepalive: true }).catch(() => undefined);

export function addResult(lab: string, done: number[]) {
  const results = readResults();
  const all = union(results[lab], done);
  if (all.length === (results[lab]?.length ?? 0)) return;
  keep({ ...results, [lab]: all });
  void send(lab, all);
}

/** Join the database's results with this browser's, and send what the database is missing. */
export function joinResults(saved: LabResults) {
  const mine = readResults();
  const joined: LabResults = {};
  for (const lab of new Set([...Object.keys(saved), ...Object.keys(mine)])) {
    joined[lab] = union(saved[lab], mine[lab]);
    if (joined[lab].length > (saved[lab]?.length ?? 0)) void send(lab, joined[lab]);
  }
  keep(joined);
}

export function useResults(): LabResults {
  return useSyncExternalStore((tell) => {
    listeners.add(tell);
    return () => listeners.delete(tell);
  }, readResults);
}
