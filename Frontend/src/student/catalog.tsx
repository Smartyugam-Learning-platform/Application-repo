import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useApi, type Loaded } from "../lib/hooks";
import type { Catalog, Chapter, Subject } from "../lib/types";
import { Loading } from "../ui/ui";

const Context = createContext<Loaded<Catalog> | null>(null);

export function CatalogProvider({ children }: { children: ReactNode }) {
  return <Context.Provider value={useApi<Catalog>("/learning/scholar/catalog")}>{children}</Context.Provider>;
}

export function useCatalog(): Loaded<Catalog> {
  const value = useContext(Context);
  if (!value) throw new Error("useCatalog must be used inside CatalogProvider");
  return value;
}

export function useChapter(key: string | null | undefined): { chapter: Chapter; subject: Subject } | null {
  const { data } = useCatalog();
  return useMemo(() => {
    for (const subject of data?.subjects ?? []) {
      const chapter = subject.chapters.find((item) => item.key === key);
      if (chapter) return { chapter, subject };
    }
    return null;
  }, [data, key]);
}

/** Render a page once the syllabus is loaded. */
export function WithCatalog({ children }: { children: (catalog: Catalog) => ReactNode }) {
  return <Loading from={useCatalog()} rows={4}>{children}</Loading>;
}
