import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMine, useLesson } from "../store/local";
import type { Question, StudentWorld } from "../data/catalog";
import { GardenBackdrop } from "../art/GardenBackdrop";
import { Momo } from "../art/Momo";
import { Art } from "../art/Art";
import { Btn, I, Panel, Empty } from "../components/ui";
import { practicePath } from "./Learning";

export type Attempt = {
  topic: number;
  answers: number[];
  items: Question[];
  date: number;
  seconds: number;
};
export const score = (a: Attempt) =>
  a.items.filter((q, i) => a.answers[i] === q.answer).length;
export function Assessment({ w }: { w: StudentWorld }) {
  const { id, topics } = useLesson(w);
  const topic = topics[id],
    items = topic.questions;
  const [start] = useState(Date.now);
  const [index, Index] = useState(0);
  const [current, setCurrent] = useState<number>();
  const [first, F] = useState<number[]>([]);
  const [hint, H] = useState(false);
  const [checked, C] = useState(false);
  const [attempts, save] = useMine<Attempt[]>("attempts", []);
  const go = useNavigate();
  const q = items[index];
  function choose(i: number) {
    setCurrent(i);
    C(false);
  }
  function shift(i: number) {
    Index(i);
    setCurrent(undefined);
    C(false);
    H(false);
  }
  function finish() {
    save([
      ...attempts,
      {
        topic: id,
        answers: first,
        items,
        date: Date.now(),
        seconds: Math.round((Date.now() - start) / 1000),
      },
    ]);
    go("/explorers/results", { replace: true });
  }
  return (
    <section className="stack">
      <div className="kicker">
        {topic.name.toUpperCase()} · DEMONSTRATION QUESTIONS
      </div>
      <h1>Adventure quiz</h1>
      <progress
        aria-label="Question progress"
        value={index + 1}
        max={items.length}
      />
      <div className="assessment-grid">
        <article className="panel stack">
          <div className="kicker">
            QUESTION {index + 1} OF {items.length}
          </div>
          <h2>{q.q}</h2>
          {id === 0 && (
            <Art
              kind="story"
              stage={[3, 4, 0][index]}
              label={
                [
                  "A seed with roots",
                  "Leaves in sunlight",
                  "A seed in the earth",
                ][index]
              }
            />
          )}
          <div className="stack">
            {q.choices.map((v, i) => (
              <button
                key={v}
                disabled={checked && current === q.answer}
                className={"choice " + (current === i ? "selected" : "")}
                aria-pressed={current === i}
                onClick={() => choose(i)}
              >
                <span className="option-letter">
                  {String.fromCharCode(65 + i)}
                </span>
                {v}
              </button>
            ))}
          </div>
          {checked && (
            <div role="status" className="feedback">
              {
                <Art
                  kind="momo"
                  className="mobile-only"
                  label="Momo reacts to your answer"
                  mood={current === q.answer ? "celebrating" : "encouraging"}
                />
              }
              <p>
                {current === q.answer ? "Correct! " : "Have another look. "}
                {q.why}
              </p>
            </div>
          )}
          {hint && <p className="bubble">{q.why}</p>}
          <div className="tools">
            {!checked || current !== q.answer ? (
              <button
                disabled={current == null}
                className="btn"
                onClick={() => {
                  if (first[index] == null) {
                    const a = [...first];
                    if (current == null) return;
                    a[index] = current;
                    F(a);
                  }
                  C(true);
                }}
              >
                Check answer
              </button>
            ) : (
              <button
                className="btn"
                onClick={() =>
                  index < items.length - 1 ? shift(index + 1) : finish()
                }
              >
                {index === items.length - 1 ? "See results" : "Next question"}{" "}
                <I n="arrow-right" />
              </button>
            )}
            <button className="chip" onClick={() => H(!hint)}>
              {hint ? "Hide hint" : "Hint"}
            </button>
          </div>
        </article>
        <aside className="stack">
          <div className="companion garden-stage">
            <GardenBackdrop />
            <Art
              kind="momo"
              animated
              mood={
                !checked
                  ? "idle"
                  : current === q.answer
                    ? "celebrating"
                    : "encouraging"
              }
              label="Momo reacts to your answer"
            />
          </div>
        </aside>
      </div>
    </section>
  );
}
export function AnswerReview({ a }: { a: Attempt }) {
  return (
    <Panel title="Review your answers">
      {a.items.map((q, i) => (
        <details className="line-item" key={q.q}>
          <summary>
            {a.answers[i] === q.answer ? "✓" : "○"} {q.q}
          </summary>
          <p>
            Your answer: {q.choices[a.answers[i] ?? -1] || "Unanswered"}.
            Correct answer: {q.choices[q.answer]}.
          </p>
          <p>{q.why}</p>
        </details>
      ))}
    </Panel>
  );
}
export function Results({ w }: { w: StudentWorld }) {
  const { topics } = useLesson(w),
    [history] = useMine<Attempt[]>("attempts", []),
    a = history.at(-1);
  if (!a)
    return (
      <Panel title="Assessment results">
        <Empty>Finish a practice session to see your results.</Empty>
        <Btn to={practicePath(w)}>Start practice</Btn>
      </Panel>
    );
  const correct = score(a),
    blank = a.answers.filter((v) => v == null).length;
  return (
    <div className="stack">
      <div className="kicker">{topics[a.topic].name} · QUIZ</div>
      <h1>Your learning results</h1>
      <div className="result-banner">
        {w === "explorers" && (
          <Momo mood="celebrating" label="Momo celebrating" />
        )}
        <div>
          <h2>
            {correct} / {a.items.length}
          </h2>
          <p>
            {Math.round((correct / a.items.length) * 100)}% accuracy ·{" "}
            {a.seconds}s spent
          </p>
          <small>
            {correct} correct · {a.items.length - correct - blank} incorrect ·{" "}
            {blank} unanswered
          </small>
        </div>
      </div>
      <AnswerReview a={a} />
      <div className="tools">
        <Btn to="/explorers/rewards">Build my castle</Btn>
        <Btn secondary to={practicePath(w)}>
          Practise again
        </Btn>
      </div>
    </div>
  );
}
