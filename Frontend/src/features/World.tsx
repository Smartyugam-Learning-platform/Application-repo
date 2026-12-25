import { useParts } from "./Castle";
import { useSpeech } from "../hooks/speech";
import { GardenBackdrop } from "../art/GardenBackdrop";
import { Trail } from "../art/Trail";
import { useContext, useEffect, useRef, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import gsap from "gsap";
import { Art } from "../art/Art";
import { useLesson, useMine, useStore } from "../store/local";
import { I, Btn, Modal, Meter } from "../components/ui";
import { OpenToolsContext } from "../components/Shell";
import type { Mood } from "../art/Momo";
export function Village({ subjects = false }: { subjects?: boolean }) {
  const voice = useSpeech(true);
  const openTools = useContext(OpenToolsContext);
  const { profile, values } = useStore(),
    { select, topics } = useLesson("explorers"),
    go = useNavigate(),
    [mood, M] = useState<Mood>("greeting"),
    [chosen, S] = useState<number | null>(null),
    walker = useRef<HTMLDivElement>(null),
    { earned } = useParts();
  useEffect(() => {
    const t = setTimeout(
      () => M((current) => (current === "greeting" ? "idle" : current)),
      1600,
    );
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (chosen === null) return;
    const reduced =
      values.reducedMotion ||
      matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timeline = gsap.timeline({ onComplete: () => go("/explorers/map") });
    timeline.to(walker.current, {
      x: reduced ? 0 : chosen === 2 ? -45 : 48,
      y: reduced ? 0 : -13,
      duration: reduced ? 0.01 : 0.7,
      ease: "sine.inOut",
    });
    return () => {
      timeline.kill();
    };
  }, [chosen, go, values.reducedMotion]);
  return (
    <section className="village">
      <GardenBackdrop />
      <div className="village-head">
        <div className="kicker">LITTLE EXPLORERS</div>
        <div className="row spread">
          <h1>{subjects ? "Pick an adventure" : "The Learning Village"}</h1>
          <Link className="chip" to="/explorers/rewards">
            <I n="bricks" /> Castle · {earned} parts
          </Link>
        </div>
        <nav className="kid-shortcuts" aria-label="Village shortcuts">
          <Btn secondary to="/explorers/storybook">
            <I n="book" /> Story time
          </Btn>
          <Btn secondary to="/explorers/tutor">
            <I n="chat-heart" /> Ask Momo
          </Btn>
          <Btn secondary to="/explorers/progress">
            <I n="flag" /> My progress
          </Btn>
          <button
            type="button"
            className="btn"
            aria-haspopup="dialog"
            onClick={() => {
              voice.stop();
              openTools();
            }}
          >
            <I n="grid" /> All tools
          </button>
        </nav>
      </div>
      <div className="village-scene">
        <Art
          kind="island"
          label="A learning village with forest trails, gardens and an observatory"
        />
        <div className="destinations">
          {[1, 2, 0]
            .filter((id) => topics[id])
            .map((id, i) => (
            <button
              className={"destination dest-" + i}
              disabled={chosen !== null}
              onClick={() => {
                voice.stop();
                select(id);
                M("walking");
                S(id);
              }}
              key={id}
            >
              <I n={topics[id].icon} />
              <span>
                {topics[id].place}
                <small>{topics[id].name}</small>
              </span>
            </button>
          ))}
        </div>
        <div className="momo-welcome">
          <div ref={walker}>
            <Art
              kind="momo"
              mood={voice.speaking && !voice.paused ? "speaking" : mood}
              animated
              label="Momo the elephant explorer"
            />
          </div>
          <div className="bubble">
            <strong>Hello, {profile.name}!</strong>
            <p>
              {voice.caption ||
                (subjects
                  ? "Tap a place to explore."
                  : "Pick a place, then tap a numbered stop!")}
            </p>
            <button
              type="button"
              onClick={() =>
                voice.speaking
                  ? voice.stop()
                  : voice.say(
                      "Hello, " +
                        profile.name +
                        "! I’m Momo. Pick a place on our island, then tap a numbered stop to start your lesson.",
                    )
              }
            >
              <I n="volume-up" /> {voice.speaking ? "Stop" : "Hear Momo"}
            </button>
            <Link to="/explorers/lesson">
              Continue learning <I n="arrow-right" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
export function MapView() {
  const { topics, id, chapter, setChapter } = useLesson("explorers"),
    [list, List] = useState(false),
    [node, N] = useState<number | null>(null),
    [done] = useMine<string[]>("completed", []),
    go = useNavigate();
  const topic = topics[id],
    points = [
      [21, 71],
      [36, 62],
      [44, 48],
      [59, 61],
      [70, 46],
      [78, 33],
    ];
  return (
    <section className="stack">
      <div className="row spread">
        <div>
          <div className="kicker">CHAPTER JOURNEY</div>
          <h1>{topic.place}</h1>
        </div>
        <button className="chip" onClick={() => List(!list)}>
          <I n={list ? "map" : "list"} />
          {list ? "Map view" : "List view"}
        </button>
      </div>
      <div className={list ? "map-list" : "journey-map"}>
        {!list && (
          <Art kind="island" label="A winding path through the island" />
        )}
        {!list && <Trail />}
        {topic.chapters.map((c, i) => (
          <button
            key={c}
            className={"map-node " + (chapter === i ? "active" : "")}
            style={
              list ? {} : { left: points[i][0] + "%", top: points[i][1] + "%" }
            }
            onClick={() => N(i)}
          >
            <span>
              {done.includes(id + "-" + i) ? <I n="check-lg" /> : i + 1}
            </span>
            <strong>{c}</strong>
          </button>
        ))}
      </div>
      <Meter
        label="Chapter milestones"
        value={
          (topic.chapters.filter((_, i) => done.includes(id + "-" + i)).length /
            Math.max(1, topic.chapters.length)) *
          100
        }
      />
      {node !== null && (
        <Modal title={topic.chapters[node]} close={() => N(null)}>
          <p>{topic.text[node]}</p>
          <p>
            {done.includes(id + "-" + node)
              ? "Completed lesson"
              : "Ready to explore"}
          </p>
          <button
            className="btn"
            onClick={() => {
              setChapter(node);
              go("/explorers/lesson");
            }}
          >
            Enter lesson <I n="arrow-right" />
          </button>
        </Modal>
      )}
    </section>
  );
}
