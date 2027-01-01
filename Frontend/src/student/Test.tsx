import { ArrowLeft, Check, Flag, Timer, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { api, ApiError } from "../lib/api";
import { plural } from "../lib/format";
import { useApi, useTitle } from "../lib/hooks";
import type { Answers, Exam, ExamQuestion, Outcome } from "../lib/types";
import { Brand } from "../ui/Brand";
import { Confirm, Loading, Meter, Notice } from "../ui/ui";

export const correctText = (question: ExamQuestion, outcome: Outcome) =>
  outcome.answer.index !== undefined ? question.options?.[outcome.answer.index] : (outcome.answer.accept?.[0] ?? outcome.answer.model);

export function AnswerInput({ question, value, outcome, onChange, disabled }: { question: ExamQuestion; value: string | number | undefined; outcome?: Outcome | null; onChange?: (value: string | number) => void; disabled?: boolean }) {
  if (question.kind === "mcq" || question.kind === "true_false") {
    return (
      <div className="opts" role="radiogroup" aria-label="Choose one answer">
        {question.options?.map((option, index) => {
          const chosen = value === index;
          const mark = outcome ? (index === outcome.answer.index ? "right" : chosen ? "wrong" : "") : "";
          return (
            <label key={index} className={`opt ${mark}`}>
              <input type="radio" name={`${question.id}${outcome ? "-review" : ""}`} checked={chosen} disabled={disabled} onChange={() => onChange?.(index)} />
              <span className="muted" aria-hidden style={{ fontWeight: 600 }}>{"ABCDE"[index]}</span>
              <span style={{ flex: 1 }}>{option}</span>
              {mark === "right" && <Check size={20} aria-label="Correct answer" />}
              {mark === "wrong" && <X size={20} aria-label="Your answer, not correct" />}
            </label>
          );
        })}
      </div>
    );
  }
  return question.kind === "fill" ? (
    <input className="input" aria-label="Your answer" autoComplete="off" placeholder="Type the missing word" disabled={disabled} value={value ?? ""} onChange={(event) => onChange?.(event.target.value)} />
  ) : (
    <textarea className="input" aria-label="Your answer" rows={7} maxLength={4000} placeholder="Write your answer" disabled={disabled} value={value ?? ""} onChange={(event) => onChange?.(event.target.value)} />
  );
}

export function Verdict({ question, outcome }: { question: ExamQuestion; outcome: Outcome }) {
  const answer = correctText(question, outcome);
  return (
    <Notice tone={outcome.correct ? "good" : outcome.awarded ? "warn" : "bad"}>
      <div>
        <strong style={{ color: "inherit" }}>{outcome.correct ? "Correct" : !outcome.answered ? "Not answered" : outcome.awarded ? `${outcome.awarded} of ${outcome.marks} marks` : "Not correct"}</strong>
        {(!outcome.correct || question.kind === "written") && answer && <p>{question.kind === "written" ? "Model answer" : "Answer"}: {answer}</p>}
        {outcome.explanation && <p>{outcome.explanation}</p>}
        {outcome.page && question.chapter_key && <Link className="link small" style={{ color: "inherit" }} to={`/lesson/${question.chapter_key}?page=${outcome.page}`}>Read page {outcome.page}</Link>}
      </div>
    </Notice>
  );
}

function useCountdown(exam: Exam, onEnd: () => void) {
  const [left, setLeft] = useState(() => (exam.deadline ? Date.parse(exam.deadline) - Date.parse(exam.server_time) : 0));
  const end = useRef(onEnd);
  end.current = onEnd;
  useEffect(() => {
    if (!exam.deadline) return;
    const finish = performance.now() + Date.parse(exam.deadline) - Date.parse(exam.server_time);
    const timer = setInterval(() => {
      const value = finish - performance.now();
      setLeft(Math.max(0, value));
      if (value <= 0) {
        clearInterval(timer);
        end.current();
      }
    }, 500);
    return () => clearInterval(timer);
  }, [exam.deadline, exam.server_time]);
  const seconds = Math.ceil(left / 1000);
  return { seconds, text: `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}` };
}

function TestView({ exam }: { exam: Exam }) {
  const navigate = useNavigate();
  const mock = exam.kind === "mock";
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Answers>(exam.answers);
  const [flagged, setFlagged] = useState<number[]>(exam.flagged);
  const [checked, setChecked] = useState<Record<number, Outcome>>({});
  const [saving, setSaving] = useState<"saved" | "saving" | "failed">("saved");
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dirty = useRef(false);
  const latest = useRef({ answers, flagged });
  latest.current = { answers, flagged };
  const question = exam.questions[index];
  const answered = exam.questions.filter((_, item) => answers[item] !== undefined && answers[item] !== "").length;

  const save = useCallback(async () => {
    setSaving("saving");
    dirty.current = false;
    try {
      const saved = await api<Exam>(`/learning/scholar/exams/${exam.id}/answers`, { method: "PUT", body: latest.current });
      if (saved.status !== "active") navigate(`/results/${exam.id}`, { replace: true });
      if (!dirty.current) setSaving("saved");
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 409) navigate(`/results/${exam.id}`, { replace: true });
      dirty.current = true;
      setSaving("failed");
    }
  }, [exam.id, navigate]);

  useEffect(() => {
    if (!dirty.current) return;
    const timer = setTimeout(save, 700);
    return () => clearTimeout(timer);
  }, [answers, flagged, save]);

  const submit = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      await api(`/learning/scholar/exams/${exam.id}/submit`, { method: "POST", body: latest.current });
      navigate(`/results/${exam.id}`, { replace: true });
    } catch (reason) {
      setError((reason as Error).message);
      setBusy(false);
      setAsking(false);
    }
  }, [exam.id, navigate]);
  const clock = useCountdown(exam, submit);

  const change = (value: string | number) => {
    dirty.current = true;
    setAnswers((old) => ({ ...old, [index]: value }));
  };
  const flag = () => {
    dirty.current = true;
    setFlagged((old) => (old.includes(index) ? old.filter((item) => item !== index) : [...old, index]));
  };
  const check = async () => {
    setBusy(true);
    setError("");
    try {
      const outcome = await api<Outcome>(`/learning/scholar/exams/${exam.id}/check`, { method: "POST", body: { index, answer: answers[index] } });
      setChecked((old) => ({ ...old, [index]: outcome }));
    } catch (reason) {
      setError((reason as Error).message);
    }
    setBusy(false);
  };
  const last = index === exam.questions.length - 1;
  const outcome = checked[index];
  const empty = answers[index] === undefined || answers[index] === "";

  return (
    <div className="app solo">
      <main className="main mid">
        <div className="row spread"><Brand />{mock ? <span className={`clock ${clock.seconds < 120 ? "low" : ""}`} role="timer" aria-label="Time left"><Timer size={22} aria-hidden />{clock.text}</span> : <Link className="link" to="/practice">Leave practice</Link>}</div>
        <header>
          <h1>{exam.title}</h1>
          <div style={{ margin: "14px 0 8px" }}><Meter value={answered} max={exam.questions.length} label="Questions answered" /></div>
          <p className="muted small" aria-live="polite">{answered} of {exam.questions.length} answered{mock && ` · ${saving === "saved" ? "Answers saved" : saving === "saving" ? "Saving…" : "Not saved, check your connection"}`}</p>
        </header>
        {error && <Notice tone="bad">{error}</Notice>}
        <div className="two">
          <section className="panel stack" aria-label={`Question ${index + 1}`}>
            <div className="row spread small muted"><span>Question {index + 1} of {exam.questions.length}</span><span>{plural(question.marks, "mark")}</span></div>
            <div className="stack slidein" key={index}>
            <p className="question">{question.prompt}</p>
            <AnswerInput question={question} value={answers[index]} outcome={outcome} disabled={Boolean(outcome)} onChange={change} />
            </div>
            {outcome && <Verdict question={question} outcome={outcome} />}
            <div className="row spread moves" style={{ marginTop: 8 }}>
              <button className="btn quiet" aria-label="Previous" disabled={index === 0} onClick={() => setIndex(index - 1)}><ArrowLeft size={18} aria-hidden /><span className="word">Previous</span></button>
              <div className="row">
                {mock && <button className="btn quiet" aria-pressed={flagged.includes(index)} onClick={flag}><Flag size={17} aria-hidden fill={flagged.includes(index) ? "currentColor" : "none"} />{flagged.includes(index) ? "Flagged" : "Flag"}</button>}
                {!mock && !outcome && <button className="btn" disabled={busy || empty} onClick={check}>Check answer</button>}
                {last ? <button className={`btn ${!mock && !outcome ? "quiet" : ""}`} onClick={() => setAsking(true)}>{mock ? "Submit test" : "Finish"}</button> : <button className={`btn ${!mock && !outcome ? "quiet" : ""}`} onClick={() => setIndex(index + 1)}>Next</button>}
              </div>
            </div>
          </section>
          <section className="panel stack" aria-label="All questions">
            <h2>Questions</h2>
            <div className="palette">
              {exam.questions.map((item, number) => {
                const done = answers[number] !== undefined && answers[number] !== "";
                const marked = flagged.includes(number);
                return <button key={item.id} className={`${done ? "done" : ""} ${number === index ? "here" : ""} ${marked ? "flag" : ""}`} aria-current={number === index ? "true" : undefined} aria-label={`Question ${number + 1}, ${done ? "answered" : "not answered"}${marked ? ", flagged" : ""}`} onClick={() => setIndex(number)}>{number + 1}</button>;
              })}
            </div>
            <p className="small muted">Filled means answered.{mock && " An orange dot means flagged."}</p>
            <button className="btn quiet" onClick={() => setAsking(true)}>{mock ? "Submit test" : "Finish practice"}</button>
          </section>
        </div>
      </main>
      {asking && (
        <Confirm title={mock ? "Submit your test?" : "Finish this practice?"} action={busy ? "Submitting…" : mock ? "Submit test" : "Finish"} busy={busy} onConfirm={submit} onClose={() => setAsking(false)}>
          <p>{answered < exam.questions.length ? `${plural(exam.questions.length - answered, "question")} not answered yet. ` : "You have answered every question. "}You cannot change your answers after this.</p>
        </Confirm>
      )}
    </div>
  );
}

export default function Test() {
  const { id } = useParams();
  const exam = useApi<Exam>(`/learning/scholar/exams/${id}`);
  useTitle(exam.data?.title ?? "Test");
  if (!exam.data) return <div className="center"><div style={{ width: "min(100%, 480px)" }}><Loading from={exam}>{() => null}</Loading></div></div>;
  if (exam.data.status !== "active") return <Navigate to={`/results/${id}`} replace />;
  return <TestView key={exam.data.id} exam={exam.data} />;
}
