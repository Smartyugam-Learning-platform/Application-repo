import { Check, FlaskConical } from "lucide-react";
import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { ACTIVITIES, labFor } from "../labs/activities";
import { GOALS } from "../labs/registry";
import type { LabResults } from "../labs/results";
import { plural } from "../lib/format";
import type { Chapter, StudyState, Subject } from "../lib/types";

export const pagesIn = (chapter: Chapter) => chapter.page_end - chapter.page_start + 1;

const SUBJECT = "smartyugam-subject";

/** The subject on the dashboard: the one picked there, or the one studied last. */
export function rememberSubject(key: string) {
  try {
    sessionStorage.setItem(SUBJECT, key);
  } catch {
    // The dashboard then shows the subject saved with the last page read.
  }
}
export function forgetSubject() {
  try {
    sessionStorage.removeItem(SUBJECT);
  } catch {
    // Nothing was kept.
  }
}
export function rememberedSubject() {
  try {
    return sessionStorage.getItem(SUBJECT);
  } catch {
    return null;
  }
}

/** Pages read in a chapter. A chapter marked as finished counts in full. */
export const pagesRead = (chapter: Chapter, state: StudyState | null) =>
  chapter.completed ? pagesIn(chapter) : Math.min(pagesIn(chapter), state?.pages_read[chapter.key] ?? 0);

/** How much there is to study in a subject, and how much is done. */
export function measure(subject: Subject, state: StudyState | null, results: LabResults) {
  const sum = (count: (chapter: Chapter) => number) => subject.chapters.reduce((total, chapter) => total + count(chapter), 0);
  const labs = ACTIVITIES.filter((lab) => subject.chapters.some((chapter) => chapter.key === lab.chapter));
  return {
    chapters: subject.chapters.length,
    finished: sum((chapter) => Number(chapter.completed)),
    pages: sum(pagesIn),
    read: sum((chapter) => pagesRead(chapter, state)),
    challenges: labs.length * GOALS,
    solved: labs.reduce((total, lab) => total + (results[lab.id]?.length ?? 0), 0),
  };
}

/** The chapter to study next in a subject: the one being read, or the first unfinished one. */
export function nextIn(subject: Subject, state: StudyState | null): Chapter {
  const last = subject.chapters.findIndex((chapter) => chapter.key === state?.last_chapter_key);
  const open = (chapter: Chapter) => !chapter.completed;
  return (
    (last >= 0 ? subject.chapters.slice(last).find(open) : undefined) ??
    subject.chapters.find((chapter) => open(chapter) && state?.reading[chapter.key]) ??
    subject.chapters.find(open) ??
    subject.chapters[0]
  );
}

/** Open a chapter: where the student stopped, or from the first page when it is new or finished. */
export const openAt = (chapter: Chapter, state: StudyState | null) => {
  const page = state?.reading[chapter.key];
  return `/lesson/${chapter.key}${page && !chapter.completed ? `?page=${page}` : ""}`;
};

export function ChapterRow({ chapter, index, now, state }: { chapter: Chapter; index: number; now: boolean; state: StudyState | null }) {
  const total = pagesIn(chapter);
  const read = pagesRead(chapter, state);
  const lab = labFor(chapter.key);
  return (
    <li className={chapter.completed ? "done" : now ? "now" : ""} style={{ "--i": index } as CSSProperties}>
      <Link className="chapter" to={openAt(chapter, state)}>
        <span className="node" aria-hidden>{chapter.completed ? <Check size={20} strokeWidth={3} /> : chapter.number}</span>
        <span className="name">
          <span className="ttl">{chapter.completed && `${chapter.number}. `}{chapter.title}</span>
          <span className="small muted">
            {plural(chapter.topics.length, "topic")} · pages {chapter.page_start}–{chapter.page_end}
            {chapter.question_count > 0 && <span className="wide-only"> · {plural(chapter.question_count, "question")}</span>}
          </span>
        </span>
        {lab && <span className="tag gold"><FlaskConical size={15} aria-hidden />{lab.title}</span>}
        <span className="amount">
          <span className="small">{chapter.completed ? <strong>Finished</strong> : <><strong>{read}</strong> of {total} pages read</>}</span>
          <span className="meter" aria-hidden><span style={{ width: `${(100 * read) / total}%` }} /></span>
        </span>
      </Link>
    </li>
  );
}
