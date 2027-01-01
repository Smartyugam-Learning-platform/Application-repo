import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../lib/api";
import { dateTime, plural } from "../lib/format";
import { useApi, useTitle } from "../lib/hooks";
import type { ContentTree, ReviewChapter } from "../lib/types";
import { LessonText } from "../ui/LessonText";
import { Confirm, Empty, Head, Loading, Notice } from "../ui/ui";
import { StatusTags } from "./Content";

function ChapterReview({ chapter, onChange }: { chapter: ReviewChapter; onChange: () => void }) {
  const [page, setPage] = useState(0);
  const [tab, setTab] = useState<"text" | "questions">("text");
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const current = chapter.pages[page];
  const update = async (body: { published?: boolean; reviewed?: boolean }) => {
    setBusy(true);
    setError("");
    try {
      await api("/admin/content", { method: "PATCH", body: { keys: [chapter.key], ...body } });
      onChange();
    } catch (reason) {
      setError((reason as Error).message);
    }
    setBusy(false);
    setAsk(false);
  };
  const lost = chapter.pages.filter((item) => item.lost_formulas);
  return (
    <>
      <section className="panel row spread">
        <div><h2>{chapter.title}</h2><p className="small muted">{plural(chapter.pages.length, "page")} · {plural(chapter.topics.length, "topic")} · {plural(chapter.questions.length, "question")}{chapter.reviewed_at && ` · reviewed ${dateTime(chapter.reviewed_at)}`}</p></div>
        <div className="row"><StatusTags chapter={chapter} />
          <button className="btn quiet" disabled={busy} onClick={() => update({ reviewed: !chapter.reviewed })}>{chapter.reviewed ? "Mark as not reviewed" : "Mark as reviewed"}</button>
          <button className={`btn ${chapter.published ? "danger" : ""}`} disabled={busy} onClick={() => (chapter.published ? setAsk(true) : update({ published: true }))}>{chapter.published ? "Hide chapter" : "Publish chapter"}</button>
        </div>
      </section>
      {error && <Notice tone="bad">{error}</Notice>}
      {lost.length > 0 && <Notice tone="warn"><span>Some formulas on {plural(lost.length, "page")} lost their layout in the source text. Students see “formula, see page” there.</span></Notice>}
      <div className="seg" role="group" aria-label="What to review" style={{ alignSelf: "start" }}><button aria-pressed={tab === "text"} onClick={() => setTab("text")}>Lesson text</button><button aria-pressed={tab === "questions"} onClick={() => setTab("questions")}>Questions and answers</button></div>
      {tab === "text" ? (
        <>
          <div className="row"><button className="btn quiet small" disabled={!page} onClick={() => setPage(page - 1)}>Previous page</button><label className="row gap-s">Page<select className="input" style={{ width: 110 }} value={page} onChange={(event) => setPage(Number(event.target.value))}>{chapter.pages.map((item, index) => <option key={item.page} value={index}>{item.page}</option>)}</select></label><button className="btn quiet small" disabled={page === chapter.pages.length - 1} onClick={() => setPage(page + 1)}>Next page</button></div>
          <div className="split">
            <section className="panel" aria-label="What students see"><h3 style={{ marginBottom: 12 }}>What students see</h3><LessonText pages={[current]} /></section>
            <section className="panel" aria-label="Text in the dataset"><h3 style={{ marginBottom: 12 }}>Text in the dataset</h3><pre className="raw">{current.raw}</pre></section>
          </div>
        </>
      ) : chapter.questions.length ? (
        <section className="panel"><ol style={{ margin: 0, padding: 0, listStyle: "none" }}>
          {chapter.questions.map((item, index) => (
            <li key={item.id} className="review-item">
              <p style={{ fontWeight: 500, whiteSpace: "pre-line" }}>{index + 1}. {item.prompt}</p>
              {item.options?.length ? <ul className="stack gap-s">{item.options.map((option, number) => <li key={number} className={`tag ${number === item.answer.index ? "good" : ""}`} style={{ alignSelf: "start", whiteSpace: "normal" }}>{"ABCDE"[number]}. {option}</li>)}</ul> : <p><span className="tag good" style={{ whiteSpace: "normal", padding: "4px 10px" }}>{item.answer.accept?.join(" or ") ?? item.answer.model}</span></p>}
              <p className="small muted">{item.explanation}{item.page && ` Page ${item.page}.`}</p>
            </li>
          ))}
        </ol></section>
      ) : <div className="panel"><Empty title="No questions yet"><p>This chapter has lesson text only.</p></Empty></div>}
      {ask && <Confirm title={`Hide “${chapter.title}”?`} action="Hide chapter" danger busy={busy} onConfirm={() => update({ published: false })} onClose={() => setAsk(false)}><p>Students will not see this chapter until you publish it again. Their progress is kept.</p></Confirm>}
    </>
  );
}

export default function Review() {
  useTitle("Review");
  const { chapter: param } = useParams();
  const navigate = useNavigate();
  const tree = useApi<ContentTree>("/admin/content");
  const all = tree.data?.subjects.flatMap((subject) => subject.chapters) ?? [];
  const key = param ?? all.find((chapter) => !chapter.reviewed)?.key ?? all[0]?.key;
  const chapter = useApi<ReviewChapter>(key ? `/admin/content/${key}` : null);
  return (
    <>
      <Head title="Review and publish">Compare each lesson with the dataset, then mark it as reviewed.</Head>
      <Loading from={tree}>
        {(data) => (
          <label className="field" style={{ maxWidth: 560 }}>Chapter
            <select className="input" value={key} onChange={(event) => navigate(`/admin/review/${event.target.value}`)}>
              {data.subjects.map((subject) => <optgroup key={subject.key} label={subject.name}>{subject.chapters.map((item) => <option key={item.key} value={item.key}>{item.number}. {item.title}{item.reviewed ? " (reviewed)" : ""}</option>)}</optgroup>)}
            </select>
          </label>
        )}
      </Loading>
      {key && <Loading from={chapter} rows={4}>{(data) => <ChapterReview key={data.key} chapter={data} onChange={() => { chapter.reload(); tree.reload(); }} />}</Loading>}
    </>
  );
}
