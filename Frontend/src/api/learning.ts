import type { Grade } from "../curriculum/config";
import type {
  ChapterContentResponse,
  LearningCatalogResponse,
  LearningProfile,
  LearningProfileUpdate,
  LearningProgressResponse,
  LearningRewardsResponse,
  LessonProgressCompleteRequest,
  QuizAttemptRequest,
  QuizAttemptResponse,
} from "../types/learning";
import { apiRequest } from "./client";

export const DEFAULT_MVP_CLASS_CODE =
  import.meta.env.VITE_MVP_CLASS_CODE?.trim() || "class-03";

const GRADE_TO_CLASS_CODE: Record<Grade, string> = {
  LKG: "lkg",
  UKG: "ukg",
  "1": "class-01",
  "2": "class-02",
  "3": "class-03",
  "4": "class-04",
  "5": "class-05",
};

export function classCodeForGrade(grade: Grade | string): string {
  if (grade in GRADE_TO_CLASS_CODE) {
    return GRADE_TO_CLASS_CODE[grade as Grade];
  }
  return grade.toLowerCase();
}

export function isMvpClassGrade(grade: Grade | string): boolean {
  return classCodeForGrade(grade) === DEFAULT_MVP_CLASS_CODE;
}

export const learningApi = {
  updateProfile: (payload: LearningProfileUpdate) =>
    apiRequest<LearningProfile>("/learning/profile", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  getCatalog: (classCode: string = DEFAULT_MVP_CLASS_CODE) =>
    apiRequest<LearningCatalogResponse>(
      `/learning/catalog/${encodeURIComponent(classCode)}`,
      { method: "GET" },
    ),

  getChapterContent: (chapterId: string) =>
    apiRequest<ChapterContentResponse>(
      `/learning/chapters/${encodeURIComponent(chapterId)}/content`,
      { method: "GET" },
    ),

  getProgress: () =>
    apiRequest<LearningProgressResponse>("/learning/progress", {
      method: "GET",
    }),

  completeLesson: (payload: LessonProgressCompleteRequest) =>
    apiRequest<LearningProgressResponse>("/learning/progress/complete", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getQuizAttempts: () =>
    apiRequest<QuizAttemptResponse[]>("/learning/quiz-attempts", {
      method: "GET",
    }),

  submitQuizAttempt: (payload: QuizAttemptRequest) =>
    apiRequest<QuizAttemptResponse>("/learning/quiz-attempts", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getRewards: () =>
    apiRequest<LearningRewardsResponse>("/learning/rewards", {
      method: "GET",
    }),
};
