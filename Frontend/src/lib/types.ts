export interface Account { id: string; email: string | null; display_name: string | null; role: "student" | "admin" }
export interface Profile { grade_code: string | null; board: string | null; language: string | null; nickname: string | null; school: string | null }

export interface Topic { key: string; title: string; number: string | null; page: number | null }
export interface Chapter {
  key: string; title: string; number: number | null; section: string | null; branch: string | null; theme: string | null;
  page_start: number; page_end: number; topics: Topic[]; question_count: number; completed: boolean; last_page: number | null;
}
export interface Subject { key: string; name: string; chapters: Chapter[] }
export interface Catalog { class_code: string; board: string; title: string; subjects: Subject[] }

export interface Block {
  type: "heading" | "subheading" | "label" | "paragraph" | "list" | "caption" | "labels" | "table" | "equation" | "formula";
  text?: string; number?: string; topic_key?: string; items?: { marker?: string; text: string }[]; rows?: string[][];
}
export interface LessonPage { page: number; blocks: Block[] }
export interface Lesson { chapter: Chapter; subject: string; previous_key: string | null; next_key: string | null; pages: LessonPage[] }

export interface StudyState {
  streak_days: number; last_chapter_key: string | null; reading: Record<string, number>; pages_read: Record<string, number>; labs: Record<string, number[]>;
  completed_chapters: number; total_chapters: number; goals_done: number; goals_total: number; tutor_remaining: number;
}
export interface Note { lesson_key: string; content: string; updated_at: string | null }
export interface Task { id: string; title: string; subject: string | null; due_date: string; high_priority: boolean; is_exam: boolean; done: boolean }
export interface TutorReply { answer: string; citations: { chapter_key: string; chapter_title: string; subject: string; page: number; excerpt: string }[]; source: "textbook" | "model" | "redirect"; remaining: number }

export interface ExamQuestion {
  id: string; kind: "mcq" | "true_false" | "fill" | "written"; prompt: string; options?: string[];
  marks: number; page?: number; chapter_key?: string; chapter_title?: string;
}
export interface AnswerKey { index?: number; accept?: string[]; model?: string }
export interface Outcome { answered: boolean; correct: boolean; awarded: number; marks: number; answer: AnswerKey; explanation: string | null; page: number | null }
export interface ExamSummary {
  id: string; kind: "practice" | "mock"; title: string; subject_name: string | null; status: "active" | "submitted" | "timed_out";
  score: number | null; total: number; question_count: number; started_at: string; deadline: string | null; submitted_at: string | null;
}
export type Answers = Record<string, string | number>;
export interface Exam extends ExamSummary { server_time: string; questions: ExamQuestion[]; answers: Answers; flagged: number[]; results: Outcome[] | null }
export interface Analytics {
  completed_chapters: number; total_chapters: number; tests_taken: number; average_percent: number | null; streak_days: number;
  subjects: { name: string; completed: number; total: number; average_percent: number | null }[];
  weak_topics: { chapter_key: string; chapter_title: string; subject: string; correct: number; total: number }[];
  history: ExamSummary[];
}

export interface Overview {
  days: number; total_students: number; active_today: number; active_range: number; new_students: number;
  groups: { grade_code: string | null; board: string | null; count: number }[];
  lessons_completed: number; tests_taken: number; average_percent: number | null; ai_requests_today: number; ai_quota_hits: number;
  jobs: Record<string, number>; content: { chapters: number; reviewed: number; hidden: number };
  series: { day: string; lessons: number; tests: number }[];
}
export interface StudentRow {
  id: string; name: string | null; email: string | null; grade_code: string | null; board: string | null; school: string | null;
  created_at: string; last_login_at: string | null; last_logout_at: string | null; last_active_at: string | null;
  lessons_completed: number; tests_taken: number; average_percent: number | null; timed_out: number; ai_today: number; ai_total: number;
}
export interface StudentDetail extends StudentRow {
  completed: { title: string; subject: string; completed_at: string }[];
  exams: { id: string; title: string; kind: string; status: string; score: number | null; total: number; started_at: string }[];
  ai_by_status: Record<string, number>;
}
export interface ContentChapter {
  key: string; number: number | null; title: string; section: string | null; branch: string | null; page_start: number; page_end: number;
  topics: number; questions: number; published: boolean; reviewed: boolean; reviewed_at: string | null;
}
export interface ContentTree { title: string; class_code: string; board: string; subjects: { key: string; name: string; chapters: ContentChapter[] }[] }
export interface ReviewChapter {
  key: string; title: string; number: number | null; subject: string; page_start: number; page_end: number;
  topics: { number: string | null; title: string; page: number | null }[]; published: boolean; reviewed: boolean; reviewed_at: string | null;
  pages: (LessonPage & { lost_formulas: number; raw: string })[]; questions: (ExamQuestion & { answer: AnswerKey; explanation?: string })[];
}
export interface AuditPage {
  total: number; actions: string[];
  items: { id: string; admin_email: string | null; action: string; target_type: string; target_label: string | null; before: Record<string, unknown> | null; after: Record<string, unknown> | null; created_at: string }[];
}
