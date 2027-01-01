import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { useApi } from "../lib/hooks";
import type { Note } from "../lib/types";
import { Loading } from "../ui/ui";

function Editor({ note }: { note: Note }) {
  const [text, setText] = useState(note.content);
  const [status, setStatus] = useState<"saved" | "saving" | "failed">("saved");
  const pending = useRef<string | null>(null);
  const path = `/learning/scholar/notes/${note.lesson_key}`;

  const save = async (content: string) => {
    setStatus("saving");
    try {
      await api(path, { method: "PUT", body: { content } });
      if (pending.current === content) pending.current = null;
      setStatus(pending.current === null ? "saved" : "saving");
    } catch {
      setStatus("failed");
    }
  };
  useEffect(() => {
    if (pending.current === null) return;
    const timer = setTimeout(() => void save(text), 800);
    return () => clearTimeout(timer);
  }, [text]);
  useEffect(
    () => () => {
      if (pending.current !== null) void api(path, { method: "PUT", body: { content: pending.current }, keepalive: true }).catch(() => undefined);
    },
    [path],
  );

  return (
    <div className="stack gap-s">
      <textarea className="input" aria-label="Chapter notes" rows={14} maxLength={20000} placeholder="Write your notes for this chapter" value={text} onChange={(event) => { pending.current = event.target.value; setStatus("saving"); setText(event.target.value); }} />
      <div className="row spread small muted" aria-live="polite">
        <span>{status === "saved" ? (text ? "Saved" : "Only you can see your notes") : status === "saving" ? "Saving…" : "Not saved"}</span>
        {status === "failed" && <button className="link" onClick={() => save(text)}>Try again</button>}
      </div>
    </div>
  );
}

export function NotePanel({ chapterKey }: { chapterKey: string }) {
  const note = useApi<Note>(`/learning/scholar/notes/${chapterKey}`);
  return <Loading from={note} rows={2}>{(data) => <Editor key={data.lesson_key} note={data} />}</Loading>;
}
