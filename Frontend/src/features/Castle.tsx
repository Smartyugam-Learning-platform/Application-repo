import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Btn, I, Panel } from "../components/ui";
import { useMine, useStore } from "../store/local";
import { subjectIds, topics, type World } from "../data/catalog";
import type { Attempt } from "./Assessment";
import "../styles/castle.css";

const pieces = [
  "Gatehouse",
  "West tower",
  "East tower",
  "Great hall",
  "West roof",
  "East roof",
  "Royal roof",
  "Flag",
] as const;
const symbols = [
  "door-open",
  "bricks",
  "bricks",
  "building",
  "triangle-fill",
  "triangle-fill",
  "triangle-fill",
  "flag-fill",
];
const colours = ["#7146c5", "#057a83", "#c03c51"];
export function useParts() {
  const { rewards } = useStore(),
    [done] = useMine<string[]>("completed", []),
    [attempts] = useMine<Attempt[]>("attempts", []),
    [seen] = useMine<string[]>("experiments", []),
    [story] = useMine("storyRead", false),
    [placed, place] = useMine<number[]>("castle.placed", []);
  const subjects = new Set(
    attempts
      .filter((a) => a.answers.some((v) => v != null))
      .map((a) => a.topic),
  );
  const localCount =
    new Set(done).size + subjects.size + new Set(seen).size + Number(story);
  const count =
    rewards && typeof rewards.earned_parts === "number"
      ? rewards.earned_parts
      : localCount;
  return {
    earned: Math.min(pieces.length, count),
    placed: rewards?.placed_parts?.length ? rewards.placed_parts : placed,
    place,
    done,
    subjects,
    seen,
    story,
  };
}
export function CastleLink({ w }: { w: World }) {
  const { earned, placed } = useParts();
  return (
    <Link className="castle-link" to={"/" + w + "/rewards"}>
      <I n="bricks" size={24} />
      <span>
        <strong>Castle builder</strong>
        <small>
          {placed.length === pieces.length
            ? "Your castle is complete. Play a matching game!"
            : earned > placed.length
              ? earned -
                placed.length +
                (earned - placed.length === 1
                  ? " new part ready to place"
                  : " new parts ready to place")
              : "Finish a new lesson to unlock a part."}
        </small>
      </span>
      <b>
        {placed.length} / {pieces.length}
      </b>
      <I n="arrow-right" />
    </Link>
  );
}
const pairs = [
  ["moon-stars-fill", "Moon"],
  ["sun-fill", "Sun"],
  ["tree-fill", "Tree"],
  ["gem", "Gem"],
  ["flower1", "Flower"],
  ["balloon-fill", "Balloon"],
];
function shuffle(count: number) {
  const deck = Array.from({ length: 2 * count }, (_, i) => i % count);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
function Memory({ count, win }: { count: number; win: () => void }) {
  const [deck, setDeck] = useState(() => shuffle(count)),
    [open, flip] = useState<number[]>([]),
    [found, match] = useState<number[]>([]),
    [moves, move] = useState(0);
  useEffect(() => {
    if (open.length !== 2) return;
    const id = setTimeout(() => flip([]), 850);
    return () => clearTimeout(id);
  }, [open]);
  function turn(i: number) {
    if (open.length > 1 || open.includes(i) || found.includes(deck[i])) return;
    if (!open.length) {
      flip([i]);
      return;
    }
    move(moves + 1);
    if (deck[i] === deck[open[0]]) {
      match([...found, deck[i]]);
      flip([]);
      if (found.length + 1 === count) win();
    } else flip([...open, i]);
  }
  return (
    <div className="pair-game">
      <div className="row spread">
        <h2>Garden pairs</h2>
        <button
          className="chip"
          onClick={() => {
            setDeck(shuffle(count));
            match([]);
            flip([]);
            move(0);
          }}
        >
          <I n="arrow-clockwise" />
          Shuffle
        </button>
      </div>
      <p role="status">
        {found.length === count
          ? "Garden unlocked! See your flowers at the castle."
          : "Turn two cards at a time. Match every pair to grow flowers at your gate."}
      </p>
      <div className="pair-deck">
        {deck.map((item, i) => {
          const shown = open.includes(i) || found.includes(item);
          return (
            <button
              key={i}
              className={
                found.includes(item) ? "solved" : shown ? "turned" : ""
              }
              disabled={found.includes(item)}
              aria-label={
                "Card " + (i + 1) + (shown ? " · " + pairs[item][1] : "")
              }
              onClick={() => turn(i)}
            >
              <I n={shown ? pairs[item][0] : "question-lg"} />
            </button>
          );
        })}
      </div>
      <strong aria-live="polite">
        {found.length} / {count} pairs · {moves} turns
      </strong>
    </div>
  );
}
export function Castle({ w }: { w: World }) {
  const { earned, placed, place, done, subjects, story } = useParts(),
    [theme, paint] = useMine("castle.colour", 0),
    [garden, grow] = useMine("castle.garden", false),
    [selected, select] = useState<number | null>(null),
    [note, say] = useState(""),
    [play, game] = useState(false),
    [preview, show] = useState(false);
  const ready = pieces
    .map((_, i) => i)
    .filter((i) => i < earned && !placed.includes(i));
  const active =
    selected !== null && ready.includes(selected) ? selected : ready[0];
  const finished = placed.length === pieces.length,
    prefix = "/" + w + "/";
  const subject = subjectIds(w).find((id) =>
    topics[id].chapters.some((_, i) => !done.includes(id + "-" + i)),
  );
  const [, saveSubject] = useMine("subject", 0),
    [, saveChapter] = useMine("chapter", 0);
  function build(i: number) {
    if (i !== active) {
      say("Try the outline numbered " + (active + 1) + ".");
      return;
    }
    place([...placed, i]);
    select(null);
    say(pieces[i] + " in place!");
  }
  return (
    <section className="stack construction">
      <div className="row spread">
        <h1>Castle builder</h1>
        <div className="tools">
          <button
            className="chip"
            aria-pressed={!play}
            onClick={() => game(false)}
          >
            <I n="bricks" />
            Build
          </button>
          <button
            className="chip"
            aria-pressed={play}
            onClick={() => game(true)}
          >
            <I n="grid-fill" />
            Garden pairs
          </button>
        </div>
      </div>
      <div className="build-layout">
        <div className="build-site">
          <div
            className="castle-land"
            style={{ "--roof": colours[theme] } as React.CSSProperties}
          >
            <i className="castle-sun" />
            <i className="castle-cloud" />
            <i className="castle-cloud far" />
            <div className="castle-hill" />
            <div className="castle-hill near" />
            <i className="castle-path" />
            {[5, 13, 81, 89].map((x, i) => (
              <i
                className="castle-pine"
                key={x}
                style={{ left: x + "%", bottom: (i % 2 ? 17 : 21) + "%" }}
              />
            ))}
            <div className="fort">
              {pieces.map((name, i) =>
                placed.includes(i) || preview ? (
                  <div
                    className={"fort-part part-" + i}
                    key={i}
                    aria-label={name}
                    role="img"
                  >
                    <i />
                    <b />
                  </div>
                ) : (
                  <button
                    key={i}
                    className={
                      "fort-space part-" + i + (active === i ? " wanted" : "")
                    }
                    disabled={active === undefined || play}
                    aria-label={"Place " + name + " at " + (i + 1)}
                    onClick={() => build(i)}
                  >
                    <span>{i + 1}</span>
                  </button>
                ),
              )}
            </div>
            {garden &&
              [12, 20, 28, 68, 76, 84].map((x, i) => (
                <i
                  key={x}
                  aria-hidden="true"
                  className="garden-flower"
                  style={{ left: x + "%", bottom: 6 + (i % 3) * 3 + "%" }}
                />
              ))}
          </div>
          <div className="row spread castle-controls">
            <div className="tools">
              {colours.map((colour, i) => (
                <button
                  key={colour}
                  className="roof-colour"
                  style={{ background: colour }}
                  aria-label={["Violet", "Teal", "Coral"][i] + " roofs"}
                  aria-pressed={i === theme}
                  onClick={() => paint(i)}
                />
              ))}
            </div>
            {!finished && (
              <button
                className="chip"
                aria-pressed={preview}
                onClick={() => show(!preview)}
              >
                <I n="eye" />
                {preview ? "Back to building" : "Preview castle"}
              </button>
            )}
            {finished && (
              <strong>
                <I n="stars" /> Castle complete!
              </strong>
            )}
          </div>
        </div>
        {play ? (
          <Panel>
            {earned ? (
              <Memory count={4} win={() => grow(true)} />
            ) : (
              <>
                <h2>Garden pairs</h2>
                <p>Earn your first castle part to unlock the matching game.</p>
                <Btn to={prefix + "lesson"}>Start a lesson</Btn>
              </>
            )}
          </Panel>
        ) : (
          <Panel>
            <div className="row spread">
              <h2>{finished ? "You built it!" : "Your parts"}</h2>
              <strong>
                {placed.length} / {pieces.length} built
              </strong>
            </div>
            <progress
              aria-label="Castle built"
              max={pieces.length}
              value={placed.length}
            />
            <p aria-live="polite">
              {preview
                ? "Preview only. Return to building to place your parts."
                : finished
                  ? "Choose a new roof colour or play Garden pairs."
                  : active === undefined
                    ? (earned ? "All earned parts are in place. " : "") +
                      "Finish a new lesson for the " +
                      pieces[earned]?.toLowerCase() +
                      "."
                    : note +
                      " Match " +
                      pieces[active].toLowerCase() +
                      " to outline " +
                      (active + 1) +
                      "."}
            </p>
            <div className="part-box">
              {pieces.map((item, i) => (
                <button
                  key={item}
                  aria-pressed={active === i}
                  disabled={!ready.includes(i)}
                  onClick={() => {
                    select(i);
                    show(false);
                    say("");
                  }}
                >
                  <I
                    n={
                      placed.includes(i)
                        ? "check-circle-fill"
                        : i >= earned
                          ? "lock"
                          : symbols[i]
                    }
                  />
                  {i + 1}. {item}
                </button>
              ))}
            </div>
            {active !== undefined && !preview && (
              <button className="btn" onClick={() => build(active)}>
                Place {pieces[active].toLowerCase()} <I n="plus-circle" />
              </button>
            )}
            {finished && (
              <button className="btn" onClick={() => game(true)}>
                Play Garden pairs
              </button>
            )}
          </Panel>
        )}
      </div>
      <Panel
        title={
          earned === pieces.length ? "All parts unlocked" : "How to earn parts"
        }
      >
        <p>
          Earn one part for each new lesson, the first quiz you answer in each
          subject, each new experiment and your first completed story. Repeats
          are for practice.
        </p>
        <div className="tools">
          {subject !== undefined && (
            <Link
              className="btn"
              to={prefix + "lesson"}
              onClick={() => {
                saveSubject(subject);
                saveChapter(
                  topics[subject].chapters.findIndex(
                    (_, i) => !done.includes(subject + "-" + i),
                  ),
                );
              }}
            >
              Next lesson <I n="arrow-right" />
            </Link>
          )}
          <Btn secondary to={prefix + "quiz"}>
            Practice · {subjects.size} subjects
          </Btn>
          {!story && (
            <Btn secondary to={prefix + "storybook"}>
              Read a story
            </Btn>
          )}
          <Btn secondary to={prefix + "visual"}>
            Explore visually
          </Btn>
          <Btn secondary to={prefix + "progress"}>
            View learning progress
          </Btn>
        </div>
      </Panel>
    </section>
  );
}
