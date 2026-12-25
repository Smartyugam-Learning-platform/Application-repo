import type { Grade } from "../curriculum/config";
import type {
  BackendCatalogResponse,
  ChapterContentResponse,
  LearningCatalogResponse,
  LearningProfile,
  LearningProfileUpdate,
  LearningProgressRecord,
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

export function mapCatalogResponse(
  response: BackendCatalogResponse,
): LearningCatalogResponse {
  return {
    class_code: response.class_code,
    subjects: response.syllabi
      .filter(
        (syllabus) =>
          syllabus.published && syllabus.class_code === response.class_code,
      )
      .flatMap((syllabus) =>
        syllabus.subjects.map((subject) => ({
          id: subject.id,
          name: subject.name,
          chapters: subject.chapters.map((chapter) => ({
            id: chapter.id,
            title: chapter.title,
            order_index: chapter.position,
            summary: null,
            topics: chapter.topics.map((topic) => ({
              id: topic.id,
              title: topic.title,
              position: topic.position,
            })),
          })),
        })),
      ),
  };
}

export function mapProgressRecords(
  records: LearningProgressRecord[],
  catalog: LearningCatalogResponse,
): LearningProgressResponse {
  const chapterKeys = new Map<string, string>();
  catalog.subjects.forEach((subject, subjectIndex) => {
    subject.chapters.forEach((chapter, chapterIndex) => {
      chapterKeys.set(chapter.id, `${subjectIndex}-${chapterIndex}`);
    });
  });
  const completedKeys = new Set<string>();
  for (const record of records) {
    const key = chapterKeys.get(record.chapter_id);
    if (key && record.completed) completedKeys.add(key);
  }
  return {
    records,
    completed_keys: [...completedKeys],
    completed_count: completedKeys.size,
  };
}

export const learningApi = {
  updateProfile: (payload: LearningProfileUpdate) =>
    apiRequest<LearningProfile>("/learning/profile", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  getCatalog: async (
    classCode: string = DEFAULT_MVP_CLASS_CODE,
  ): Promise<LearningCatalogResponse> => {
    const response = await apiRequest<BackendCatalogResponse>(
      `/learning/catalog/${encodeURIComponent(classCode)}`,
      { method: "GET" },
    );
    return mapCatalogResponse(response);
  },

  getChapterContent: (chapterId: string) =>
    apiRequest<ChapterContentResponse>(
      `/learning/chapters/${encodeURIComponent(chapterId)}/content`,
      { method: "GET" },
    ),

  getProgress: async (
    catalog: LearningCatalogResponse,
  ): Promise<LearningProgressResponse> => {
    const records = await apiRequest<LearningProgressRecord[]>(
      "/learning/progress",
      { method: "GET" },
    );
    return mapProgressRecords(records, catalog);
  },

  completeLesson: (payload: LessonProgressCompleteRequest) =>
    apiRequest<LearningProgressRecord>("/learning/progress/complete", {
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
