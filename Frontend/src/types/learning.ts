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
  topics?: LearningTopic[];
}

export interface LearningTopic {
  id: string;
  title: string;
  position?: number;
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
  subjects: LearningSubject[];
}

export interface BackendCatalogTopic {
  id: string;
  title: string;
  position: number;
}

export interface BackendCatalogChapter {
  id: string;
  title: string;
  position: number;
  topics: BackendCatalogTopic[];
}

export interface BackendCatalogSubject {
  id: string;
  name: string;
  position: number;
  chapters: BackendCatalogChapter[];
}

export interface BackendCatalogSyllabus {
  id: string;
  title: string;
  class_code: string | null;
  published: boolean;
  subjects: BackendCatalogSubject[];
}

export interface BackendCatalogPage {
  syllabus_id: string;
  document_id: string;
  document_title: string;
  page_number: number;
  text: string;
  section_title: string | null;
}

export interface BackendCatalogResponse {
  class_code: string;
  syllabi: BackendCatalogSyllabus[];
  document_pages: BackendCatalogPage[];
}

export interface ChapterPageContent {
  page_number: number;
  text: string;
  section_title: string | null;
}

export interface ChapterContentResponse {
  chapter_id: string;
  title?: string;
  syllabus_id: string;
  pages: ChapterPageContent[];
}

export interface LessonProgressCompleteRequest {
  chapter_id: string;
  topic_id?: string | null;
  completed?: boolean;
}

export interface LearningProgressRecord {
  id: string;
  chapter_id: string;
  topic_id: string | null;
  completed_at: string | null;
  completed: boolean;
}

export interface LearningProgressResponse {
  records: LearningProgressRecord[];
  completed_keys: string[];
  completed_count: number;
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
