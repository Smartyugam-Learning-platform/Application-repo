import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { World } from "../data/catalog";
import { getCurriculum } from "../services/curriculum";
import {
  resetDemo,
  restoreSession,
  signOut,
  type Profile,
} from "../services/auth";

type Values = Record<string, unknown>;
type Store = {
  values: Values;
  set: (key: string, value: unknown) => void;
  notice: (message: string) => void;
  profile: Profile;
  logout: () => void;
  reset: () => void;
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
  const [profile, enter] = useState(restoreSession);
  const [values, update] = useState(read);
  const [message, notice] = useState("");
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
  function logout() {
    signOut();
    enter(null);
  }
  function reset() {
    resetDemo();
    localStorage.removeItem(dataKey);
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
      value={{ profile, enter, values, set, notice, reset, logout }}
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
  const { profile } = useStore();
  const course = useMemo(() => getCurriculum(profile), [profile]);
  const [selected, setId] = useMine("subject", course.ids[0]);
  const [chapter, setChapter] = useMine("chapter", 0);
  const id = course.ids.includes(selected) ? selected : course.ids[0];
  return {
    ...course,
    world,
    id,
    chapter: course.topics[id].chapters[chapter] ? chapter : 0,
    setChapter,
    select: (i: number) => {
      setId(i);
      setChapter(0);
    },
  };
}
