import type { Grade } from "../curriculum/config";
import type { Question } from "../data/catalog";

export interface LearningProfile {
  user_id?: string;
  class_code: string;
  grade: Grade | string;
  board: string;
}

export interface LearningProfileUpdate {
  class_code: string;
  grade: string;
  board: string;
}

export interface LearningQuestion {
  id?: string;
  q?: string;
  prompt?: string;
  choices: string[];
  answer: number;
  why?: string;
  explanation?: string;
}

export interface LearningChapter {
  id: string;
  title: string;
  summary?: string | null;
  order_index?: number;
  document_id?: string | null;
}

export interface LearningSubject {
  id: string;
  name: string;
  place?: string | null;
  icon?: string | null;
  chapters: LearningChapter[];
  questions?: LearningQuestion[];
}

export interface LearningCatalogResponse {
  class_code: string;
  syllabus_id?: string;
  title?: string;
  board?: string | null;
  grade?: string | null;
  subjects: LearningSubject[];
}

export interface ChapterPageContent {
  page_number: number;
  content: string;
}

export interface ChapterContentResponse {
  chapter_id: string;
  title?: string;
  summary?: string | null;
  pages: ChapterPageContent[];
}

export interface LessonProgressCompleteRequest {
  class_code: string;
  chapter_key: string;
  subject_id?: string;
  chapter_id?: string;
}

export interface LearningProgressResponse {
  class_code?: string;
  completed_keys: string[];
  completed_count?: number;
}

export interface QuizAttemptRequest {
  class_code: string;
  topic_index: number;
  subject_id?: string;
  answers: number[];
  items: Question[];
  seconds: number;
}

export interface QuizAttemptResponse {
  id?: string;
  class_code?: string;
  topic_index: number;
  score: number;
  total: number;
  answers: number[];
  items: Question[];
  seconds: number;
  created_at?: string;
}

export interface LearningRewardsResponse {
  class_code?: string;
  earned_parts: number;
  placed_parts?: number[];
}
