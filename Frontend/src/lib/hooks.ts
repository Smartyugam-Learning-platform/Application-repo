import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { api } from "./api";

export interface Loaded<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  reload: () => void;
  setData: (value: T) => void;
}

/** Load a JSON endpoint and keep the last result while it reloads. */
export function useApi<T>(path: string | null): Loaded<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(path));
  const [version, setVersion] = useState(0);
  const loadedPath = useRef<string | null>(null);

  useEffect(() => {
    if (!path) return;
    let live = true;
    if (loadedPath.current?.split("?")[0] !== path.split("?")[0]) setData(null);
    setLoading(true);
    setError(null);
    api<T>(path)
      .then((value) => {
        if (!live) return;
        loadedPath.current = path;
        setData(value);
      })
      .catch((reason: Error) => live && setError(reason.message))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [path, version]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);
  return { data, error, loading, reload, setData };
}

/** The widths and heights that the styles use for phones. */
export const PHONE = "(max-width: 760px)";
export const SNUG = "(max-width: 1000px), (max-height: 480px)";

/** Follow a CSS media query while the screen turns or changes size. */
export function useMedia(query: string): boolean {
  const follow = useCallback(
    (tell: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", tell);
      return () => list.removeEventListener("change", tell);
    },
    [query],
  );
  return useSyncExternalStore(follow, () => window.matchMedia(query).matches);
}

/** Set the browser tab title for a page. */
export function useTitle(title: string): void {
  useEffect(() => {
    document.title = title ? `${title} · Smartyugam.Ai` : "Smartyugam.Ai";
  }, [title]);
}
