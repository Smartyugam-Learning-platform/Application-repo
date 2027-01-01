import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { plural } from "../lib/format";
import { useApi, useTitle } from "../lib/hooks";
import type { ContentChapter, ContentTree } from "../lib/types";
import { Confirm, Head, Loading, Notice } from "../ui/ui";

export function StatusTags({ chapter }: { chapter: { published: boolean; reviewed: boolean } }) {
  return <span className="row gap-s"><span className={`tag ${chapter.published ? "good" : "warn"}`}>{chapter.published ? "Published" : "Hidden"}</span>{chapter.reviewed && <span className="tag">Reviewed</span>}</span>;
}

export default function Content() {
  useTitle("Content");
  const tree = useApi<ContentTree>("/admin/content");
  const [key, setKey] = useState("");
  const [target, setTarget] = useState<ContentChapter | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const change = async (chapter: ContentChapter) => {
    setBusy(true);
    setError("");
    try {
      await api("/admin/content", { method: "PATCH", body: { keys: [chapter.key], published: !chapter.published } });
      tree.reload();
    } catch (reason) {
      setError((reason as Error).message);
    }
    setTarget(null);
    setBusy(false);
  };
  return (
    <>
      <Head title="Content">Class 9 lessons come from the textbook files in the app. Here you control what students can open.</Head>
      {error && <Notice tone="bad">{error}</Notice>}
      <Loading from={tree} rows={4}>
        {(data) => {
          const subject = data.subjects.find((item) => item.key === key) ?? data.subjects[0];
          const sum = (pick: (chapter: ContentChapter) => number) => subject.chapters.reduce((total, chapter) => total + pick(chapter), 0);
          return (
            <>
              <div className="seg" role="group" aria-label="Subject" style={{ alignSelf: "start" }}>{data.subjects.map((item) => <button key={item.key} aria-pressed={item.key === subject.key} onClick={() => setKey(item.key)}>{item.name}</button>)}</div>
              <section className="panel">
                <div className="row spread" style={{ marginBottom: 12 }}><h2>{subject.name}</h2><span className="small muted">{plural(subject.chapters.length, "chapter")} · {plural(sum((item) => item.topics), "topic")} · {plural(sum((item) => item.page_end - item.page_start + 1), "page")} · {plural(sum((item) => item.questions), "question")}</span></div>
                <div className="scroll">
                  <table className="tbl">
                    <thead><tr><th scope="col">Chapter</th><th scope="col">Pages</th><th scope="col" className="n">Topics</th><th scope="col" className="n">Questions</th><th scope="col">Status</th><th scope="col"><span className="sr">Actions</span></th></tr></thead>
                    <tbody>
                      {subject.chapters.map((chapter) => (
                        <tr key={chapter.key}>
                          <th scope="row">{chapter.number}. {chapter.title}<span className="small muted" style={{ display: "block", fontWeight: 400 }}>{chapter.section ?? chapter.branch}</span></th>
                          <td style={{ whiteSpace: "nowrap" }}>{chapter.page_start}–{chapter.page_end}</td><td className="n">{chapter.topics}</td><td className="n">{chapter.questions || "None yet"}</td>
                          <td><StatusTags chapter={chapter} /></td>
                          <td><span className="row gap-s" style={{ justifyContent: "flex-end", flexWrap: "nowrap" }}><Link className="btn quiet small" to={`/admin/review/${chapter.key}`}>Review</Link><button className="btn quiet small" aria-label={`${chapter.published ? "Hide" : "Publish"} ${chapter.title}`} onClick={() => (chapter.published ? setTarget(chapter) : change(chapter))}>{chapter.published ? "Hide" : "Publish"}</button></span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          );
        }}
      </Loading>
      {target && <Confirm title={`Hide “${target.title}”?`} action="Hide chapter" danger busy={busy} onConfirm={() => change(target)} onClose={() => setTarget(null)}><p>Students will not see this chapter, its questions, or the tutor for it. Their progress and notes are kept.</p></Confirm>}
    </>
  );
}
