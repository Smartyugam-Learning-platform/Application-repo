import { Link } from "react-router-dom";
import { dateTime } from "../lib/format";
import { useApi, useTitle } from "../lib/hooks";
import type { Note } from "../lib/types";
import { Empty, Head, Loading } from "../ui/ui";
import { useChapter } from "./catalog";

function NoteCard({ note }: { note: Note }) {
  const found = useChapter(note.lesson_key);
  return (
    <section className="panel stack gap-s">
      <div className="row spread"><h2>{found?.chapter.title ?? "Chapter"}</h2><span className="small muted">{found?.subject.name} · {dateTime(note.updated_at)}</span></div>
      <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{note.content}</p>
      {found && <Link className="link small" to={`/lesson/${note.lesson_key}`}>Open chapter</Link>}
    </section>
  );
}

export default function Notes() {
  useTitle("Notes");
  const notes = useApi<Note[]>("/learning/scholar/notes");
  return (
    <>
      <Head title="Notes">Only you can see these.</Head>
      <Loading from={notes}>{(items) => (items.length ? <div className="stack">{items.map((note) => <NoteCard key={note.lesson_key} note={note} />)}</div> : <div className="panel"><Empty title="No notes yet"><p>Open a chapter and choose “My notes” to write one.</p><Link className="btn" to="/subjects">Open subjects</Link></Empty></div>)}</Loading>
    </>
  );
}
