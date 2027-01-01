import { useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { dateTime, plural } from "../lib/format";
import { useApi, useTitle } from "../lib/hooks";
import type { Exam } from "../lib/types";
import { Count, Empty, Head, Loading, Ring } from "../ui/ui";
import { percent } from "./Practice";
import { AnswerInput, Verdict } from "./Test";

function ResultView({ exam }: { exam: Exam }) {
  const results = exam.results ?? [];
  const [wrongOnly, setWrongOnly] = useState(false);
  const count = (test: (item: (typeof results)[number]) => boolean) => results.filter(test).length;
  const shown = exam.questions.map((question, index) => ({ question, index, outcome: results[index] })).filter((item) => item.outcome && (!wrongOnly || !item.outcome.correct));
  return (
    <>
      <Head title="Your result" actions={<><Link className="btn quiet" to="/practice">All tests</Link><Link className="btn" to={exam.questions[0]?.chapter_key ? `/practice?chapter=${exam.questions[0].chapter_key}` : "/practice"}>Practise again</Link></>}>
        {exam.title} · {dateTime(exam.submitted_at)}{exam.status === "timed_out" && " · Time ran out, so we marked the answers you had saved."}
      </Head>
      <section className="panel row" style={{ gap: "24px 44px" }}>
        <Ring percent={percent(exam)} size={150} label="Score" />
        <dl className="reads" style={{ gap: "16px 44px" }}>
          <div><dt>Score</dt><dd style={{ fontSize: 32 }}>{exam.score}/{exam.total}</dd></div>
          <div><dt>Correct</dt><dd style={{ fontSize: 32 }}><Count value={count((item) => item.correct)} /></dd></div>
          <div><dt>Not correct</dt><dd style={{ fontSize: 32 }}><Count value={count((item) => item.answered && !item.correct)} /></dd></div>
          <div><dt>Not answered</dt><dd style={{ fontSize: 32 }}><Count value={count((item) => !item.answered)} /></dd></div>
        </dl>
      </section>
      <section className="panel">
        <div className="row spread" style={{ marginBottom: 12 }}>
          <h2>Review your answers</h2>
          <label className="check"><input type="checkbox" checked={wrongOnly} onChange={(event) => setWrongOnly(event.target.checked)} /><span>Only show mistakes</span></label>
        </div>
        {shown.length === 0 && <Empty title="No mistakes"><p>You got every question right.</p></Empty>}
        {shown.map(({ question, index, outcome }) => (
          <article key={question.id} className="review-item">
            <div className="row spread small muted"><span>Question {index + 1} · {question.chapter_title}</span><span>{outcome.awarded} of {plural(outcome.marks, "mark")}</span></div>
            <p className="question" style={{ fontSize: 17 }}>{question.prompt}</p>
            <AnswerInput question={question} value={exam.answers[index]} outcome={outcome} disabled />
            <Verdict question={question} outcome={outcome} />
          </article>
        ))}
      </section>
    </>
  );
}

export default function Results() {
  const { id } = useParams();
  const exam = useApi<Exam>(`/learning/scholar/exams/${id}`);
  useTitle("Your result");
  return <Loading from={exam} rows={4}>{(data) => (data.status === "active" ? <Navigate to={`/test/${data.id}`} replace /> : <ResultView exam={data} />)}</Loading>;
}
