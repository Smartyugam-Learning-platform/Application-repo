import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { isApiConfigured } from "../api/client";
import {
  classCodeForGrade,
  isMvpClassGrade,
  learningApi,
} from "../api/learning";
import { useAuth } from "../contexts/AuthContext";
import type { Topic, World } from "../data/catalog";
import { getCurriculum } from "../services/curriculum";
import {
  resetDemo,
  restoreSession,
  signOut,
  type Profile,
} from "../services/auth";
import type {
  LearningCatalogResponse,
  LearningRewardsResponse,
} from "../types/learning";

type Values = Record<string, unknown>;
type Store = {
  values: Values;
  set: (key: string, value: unknown) => void;
  notice: (message: string) => void;
  profile: Profile;
  logout: () => void;
  reset: () => void;
  catalog: LearningCatalogResponse | null;
  rewards: LearningRewardsResponse | null;
  completeChapter: (
    key: string,
    chapterId?: string,
    subjectId?: string,
  ) => Promise<void>;
  refreshRewards: () => Promise<void>;
};
const Context = createContext<
  | (Omit<Store, "profile"> & {
      profile: Profile | null;
      enter: (profile: Profile) => void;
    })
  | null
>(null);

const dataKey = "learnplay.explorers.activity.v1";
function read(): Values {
  try {
    return JSON.parse(localStorage.getItem(dataKey) || "{}") || {};
  } catch {
    return {};
  }
}

export function Provider({ children }: { children: ReactNode }) {
  const { backendUser } = useAuth();
  const [profile, enter] = useState(restoreSession);
  const [values, update] = useState(read);
  const [message, notice] = useState("");
  const [catalog, setCatalog] = useState<LearningCatalogResponse | null>(null);
  const [rewards, setRewards] = useState<LearningRewardsResponse | null>(null);

  const set = useCallback((key: string, value: unknown) => {
    update((old) => ({ ...old, [key]: value }));
    try {
      localStorage.setItem(
        dataKey,
        JSON.stringify({ ...read(), [key]: value }),
      );
    } catch {
      notice("This browser could not save your changes.");
    }
  }, []);

  const refreshRewards = useCallback(async () => {
    if (!backendUser || !isApiConfigured()) return;
    try {
      const next = await learningApi.getRewards();
      setRewards(next);
    } catch {
      // Keep local rewards fallback when endpoint is unavailable.
    }
  }, [backendUser]);

  const completeChapter = useCallback(
    async (key: string, chapterId?: string, subjectId?: string) => {
      if (!profile) return;
      const completedKey = profile.id + ".completed";
      const existing = Array.isArray(values[completedKey])
        ? (values[completedKey] as string[])
        : [];
      const nextDone = existing.includes(key) ? existing : [...existing, key];
      set(completedKey, nextDone);

      if (backendUser && isApiConfigured() && isMvpClassGrade(profile.grade)) {
        try {
          const progress = await learningApi.completeLesson({
            class_code: classCodeForGrade(profile.grade),
            chapter_key: key,
            chapter_id: chapterId,
            subject_id: subjectId,
          });
          if (Array.isArray(progress.completed_keys)) {
            set(completedKey, progress.completed_keys);
          }
          await refreshRewards();
        } catch {
          // Local completion remains saved as fallback.
        }
      }
    },
    [backendUser, profile, refreshRewards, set, values],
  );

  useEffect(() => {
    if (!profile || !backendUser || !isApiConfigured()) {
      setCatalog(null);
      setRewards(null);
      return;
    }
    if (!isMvpClassGrade(profile.grade)) {
      setCatalog(null);
      setRewards(null);
      return;
    }
    let active = true;
    const classCode = classCodeForGrade(profile.grade);
    Promise.all([
      learningApi.getCatalog(classCode).catch(() => null),
      learningApi.getProgress().catch(() => null),
      learningApi.getRewards().catch(() => null),
      learningApi.getQuizAttempts().catch(() => null),
    ]).then(([nextCatalog, nextProgress, nextRewards, nextAttempts]) => {
      if (!active) return;
      if (nextCatalog && nextCatalog.subjects?.length) {
        setCatalog(nextCatalog);
      }
      if (nextProgress && Array.isArray(nextProgress.completed_keys)) {
        set(profile.id + ".completed", nextProgress.completed_keys);
      }
      if (nextRewards) {
        setRewards(nextRewards);
      }
      if (Array.isArray(nextAttempts) && nextAttempts.length > 0) {
        set(
          profile.id + ".attempts",
          nextAttempts.map((a) => ({
            topic: a.topic_index,
            answers: a.answers,
            items: a.items,
            date: a.created_at ? Date.parse(a.created_at) : Date.now(),
            seconds: a.seconds,
            backendScore: a.score,
            backendTotal: a.total,
          })),
        );
      }
    });
    return () => {
      active = false;
    };
  }, [backendUser, profile, set]);

  function logout() {
    signOut();
    setCatalog(null);
    setRewards(null);
    enter(null);
  }
  function reset() {
    resetDemo();
    localStorage.removeItem(dataKey);
    setCatalog(null);
    setRewards(null);
    update({});
    enter(null);
  }
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => notice(""), 3200);
    return () => clearTimeout(timer);
  }, [message]);
  useEffect(() => {
    document.documentElement.classList.toggle(
      "reduce-motion",
      !!values.reducedMotion,
    );
  }, [values.reducedMotion]);
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === dataKey && event.storageArea === localStorage) {
        update(read());
        if (!event.newValue) enter(null);
      }
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  return (
    <Context.Provider
      value={{
        profile,
        enter,
        values,
        set,
        notice,
        reset,
        logout,
        catalog,
        rewards,
        completeChapter,
        refreshRewards,
      }}
    >
      {children}
      <div role="status" aria-live="polite" className={message ? "toast" : ""}>
        {message}
      </div>
    </Context.Provider>
  );
}

export function useSession() {
  const store = useContext(Context);
  if (!store) throw new Error("Missing student provider");
  return store;
}
export function useStore(): Store {
  const store = useSession();
  if (!store.profile) throw new Error("Missing student session");
  return { ...store, profile: store.profile };
}
export function useLocal<T>(key: string, fallback: T): [T, (v: T) => void] {
  const { values, set } = useSession();
  return [(values[key] ?? fallback) as T, (value: T) => set(key, value)];
}
export function useMine<T>(key: string, fallback: T) {
  const { profile } = useStore();
  return useLocal(profile.id + "." + key, fallback);
}

export function useLesson(world: World) {
  const { profile, catalog } = useStore();
  const course = useMemo(() => {
    const fallback = getCurriculum(profile);
    if (!catalog || !catalog.subjects.length) {
      return {
        ...fallback,
        subjectIds: [] as string[],
        chapterIdsBySubject: [] as string[][],
      };
    }
    const mappedTopics: Topic[] = catalog.subjects.map((subject, idx) => {
      const base = fallback.topics[idx] ?? fallback.topics[0];
      const chapters = subject.chapters.length
        ? subject.chapters.map((c) => c.title)
        : base.chapters;
      const text = subject.chapters.length
        ? subject.chapters.map((c, ci) => c.summary || base.text[ci] || "")
        : base.text;
      const questions =
        subject.questions && subject.questions.length
          ? subject.questions.map((q) => ({
              q: q.q || q.prompt || "",
              choices: q.choices,
              answer: q.answer,
              why: q.why || q.explanation || "",
            }))
          : base.questions;
      return {
        name: subject.name || base.name,
        place: subject.place || subject.name || base.place,
        icon: subject.icon || base.icon,
        chapters,
        text,
        questions,
      };
    });
    return {
      ...fallback,
      topics: mappedTopics,
      ids: mappedTopics.map((_, i) => i),
      subjectIds: catalog.subjects.map((s) => s.id),
      chapterIdsBySubject: catalog.subjects.map((s) =>
        s.chapters.map((c) => c.id),
      ),
    };
  }, [catalog, profile]);

  const [selected, setId] = useMine("subject", course.ids[0]);
  const [chapter, setChapter] = useMine("chapter", 0);
  const id = course.ids.includes(selected) ? selected : course.ids[0];
  const currentChapters = course.topics[id]?.chapters ?? [];
  const safeChapter = currentChapters[chapter] ? chapter : 0;

  return {
    ...course,
    world,
    id,
    chapter: safeChapter,
    subjectId: course.subjectIds[id],
    chapterId: course.chapterIdsBySubject[id]?.[safeChapter],
    setChapter,
    select: (i: number) => {
      setId(i);
      setChapter(0);
    },
  };
}
