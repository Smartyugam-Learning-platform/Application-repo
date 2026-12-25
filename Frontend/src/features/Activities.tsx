import { useState } from "react";
import { useSpeech } from "../hooks/speech";
import { I } from "../components/ui";
import { figures, abc } from "../curriculum/visuals";
export function MatchShapes({ onComplete }: { onComplete: () => void }) {
  const [token, T] = useState(""),
    [matched, M] = useState<string[]>([]),
    [message, S] = useState("Choose a shape, then choose its matching name.");
  function place(value: string, target: string) {
    if (matched.includes(target)) return;
    if (!value) {
      S("Choose a shape first.");
      return;
    }
    if (value !== target) {
      S("Look at the sides and try again.");
      return;
    }
    const next = [...matched, target];
    M(next);
    T("");
    S(
      next.length === 3
        ? "All three shapes matched!"
        : target + " matched. Choose another shape.",
    );
    if (next.length === 3) onComplete();
  }
  return (
    <div className="stack">
      <p>Match each shape to its name. Tap a shape or drag it to a label.</p>
      <div className="tools">
        {figures.map((n) => (
          <button
            key={n}
            className={"shape-token " + (token === n ? "selected" : "")}
            draggable={!matched.includes(n)}
            disabled={matched.includes(n)}
            aria-label={"Select " + n.toLowerCase() + " shape"}
            onDragStart={(e) => {
              e.dataTransfer.setData("text/plain", n);
              T(n);
            }}
            onClick={() => T(n)}
          >
            <span className={"shape " + n} />
          </button>
        ))}
      </div>
      <div className="tools">
        {[figures[2], figures[0], figures[1]].map((n) => (
          <button
            key={n}
            className="chip"
            disabled={matched.includes(n)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              place(e.dataTransfer.getData("text/plain"), n);
            }}
            onClick={() => place(token, n)}
          >
            {matched.includes(n) ? "✓ " : ""}
            {n}
          </button>
        ))}
      </div>
      <p role="status">{message}</p>
      <button
        className="chip"
        onClick={() => {
          M([]);
          T("");
          S("Choose a shape to begin again.");
        }}
      >
        Reset activity
      </button>
    </div>
  );
}
export function Letters({ onComplete }: { onComplete: () => void }) {
  const [idx, S] = useState(0),
    speech = useSpeech();
  return (
    <div className="stack">
      <div className="letter-display">
        {abc[idx][0]}
        <small>{abc[idx]}</small>
      </div>
      <div className="tools">
        {abc.map((w, i) => (
          <button
            className="chip"
            key={w}
            onClick={() => {
              S(i);
              onComplete();
            }}
          >
            {w[0]}
          </button>
        ))}
        <button
          className="chip"
          onClick={() =>
            speech.speaking
              ? speech.stop()
              : speech.say(abc[idx][0] + " as in " + abc[idx])
          }
        >
          <I n="volume-up" />
          {speech.speaking ? "Stop" : "Hear the letter"}
        </button>
      </div>
      <p role="status">{speech.status}</p>
    </div>
  );
}
