import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../lib/api";
import { dateTime, plural } from "../lib/format";
import { useApi, useTitle } from "../lib/hooks";
import type { Catalog, Exam, ExamSummary } from "../lib/types";
import { Empty, Head, Loading, Notice } from "../ui/ui";
import { WithCatalog } from "./catalog";

export const percent = (item: { score: number | null; total: number }) => (item.total ? Math.round((100 * (item.score ?? 0)) / item.total) : 0);

export function TestHistory({ items }: { items: ExamSummary[] }) {
  if (!items.length) return <Empty title="No tests yet"><p>Your results will show here after your first test.</p></Empty>;
  return (
    <div className="scroll">
      <table className="tbl">
        <thead><tr><th scope="col">Test</th><th scope="col" className="wide-only">Date</th><th scope="col" className="n">Score</th><th scope="col"><span className="sr">Open</span></th></tr></thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id}>
              <th scope="row">{item.title}{item.status === "timed_out" && <span className="small muted" style={{ display: "block", fontWeight: 400 }}>Time ran out</span>}</th>
              <td className="wide-only" style={{ whiteSpace: "nowrap" }}>{dateTime(item.started_at)}</td>
              <td className="n" style={{ whiteSpace: "nowrap" }}>{item.status === "active" ? "In progress" : `${item.score}/${item.total} (${percent(item)}%)`}</td>
              <td className="n"><Link className="link" to={item.status === "active" ? `/test/${item.id}` : `/results/${item.id}`}>{item.status === "active" ? "Resume" : "Review"}</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Builder({ catalog, active }: { catalog: Catalog; active: Exam | null }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const wanted = params.get("chapter");
  const withQuestions = useMemo(
    () => catalog.subjects.map((subject) => ({ ...subject, chapters: subject.chapters.filter((chapter) => chapter.question_count > 0) })).filter((subject) => subject.chapters.length),
    [catalog],
  );
  const [subjectKey, setSubject] = useState(withQuestions.find((subject) => subject.chapters.some((chapter) => chapter.key === wanted))?.key ?? withQuestions[0]?.key);
  const [chapter, setChapter] = useState(wanted && withQuestions.some((subject) => subject.chapters.some((item) => item.key === wanted)) ? wanted : "");
  const [mode, setMode] = useState<"practice" | "mock">("practice");
  const [count, setCount] = useState(10);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const subject = withQuestions.find((item) => item.key === subjectKey);
  if (!subject) return <div className="panel"><Empty title="Questions are being prepared"><p>You can read every chapter in the meantime.</p></Empty></div>;
  const available = subject.chapters.filter((item) => !chapter || item.key === chapter).reduce((sum, item) => sum + item.question_count, 0);

  const start = async () => {
    setBusy(true);
    setError("");
    try {
      const exam = await api<Exam>("/learning/scholar/exams", {
        method: "POST",
        body: { mode, subject_key: subject.key, chapter_keys: chapter ? [chapter] : [], question_count: count, include_written: false },
      });
      navigate(`/test/${exam.id}`);
    } catch (reason) {
      setError((reason as Error).message);
      setBusy(false);
    }
  };

  return (
    <section className="panel stack" aria-labelledby="new-test">
      <h2 id="new-test">Start a test</h2>
      <div className="seg" role="group" aria-label="Type of test" style={{ alignSelf: "start" }}>
        <button aria-pressed={mode === "practice"} onClick={() => setMode("practice")}>Practice</button>
        <button aria-pressed={mode === "mock"} onClick={() => setMode("mock")}>Timed mock test</button>
      </div>
      <p className="muted">{mode === "practice" ? "No timer. You see the answer after each question." : "The timer starts straight away. Answers are shown after you submit."}</p>
      <div className="grid" style={{ gap: 16 }}>
        <label className="field">Subject
          <select className="input" value={subject.key} onChange={(event) => { setSubject(event.target.value); setChapter(""); }}>
            {withQuestions.map((item) => <option key={item.key} value={item.key}>{item.name}</option>)}
          </select>
        </label>
        <label className="field">Chapter
          <select className="input" value={chapter} onChange={(event) => setChapter(event.target.value)}>
            <option value="">All chapters with questions</option>
            {subject.chapters.map((item) => <option key={item.key} value={item.key}>{item.number}. {item.title}</option>)}
          </select>
        </label>
        <label className="field">Number of questions
          <select className="input" value={count} onChange={(event) => setCount(Number(event.target.value))}>
            {[5, 10, 20, 30].map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
      </div>
      {available < count && <p className="small muted">This choice has {plural(available, "question")}, so the test may be shorter.</p>}
      {error && <Notice tone="bad">{error}</Notice>}
      {mode === "mock" && active ? (
        <Notice tone="warn"><span>Finish your running test before you start another.</span><Link className="btn small" to={`/test/${active.id}`}>Resume test</Link></Notice>
      ) : (
        <button className="btn" style={{ alignSelf: "start" }} disabled={busy} onClick={start}>{busy ? "Starting…" : mode === "mock" ? "Start mock test" : "Start practice"}</button>
      )}
    </section>
  );
}

export default function Practice() {
  useTitle("Practice and tests");
  const active = useApi<Exam | null>("/learning/scholar/exams/active");
  const history = useApi<ExamSummary[]>("/learning/scholar/exams");
  return (
    <>
      <Head title="Practice and tests">Questions come from the exercises in your textbook.</Head>
      <WithCatalog>{(catalog) => <Builder catalog={catalog} active={active.data} />}</WithCatalog>
      <section className="panel stack" aria-labelledby="history"><h2 id="history">Your tests</h2><Loading from={history} rows={2}>{(items) => <TestHistory items={items} />}</Loading></section>
    </>
  );
}
