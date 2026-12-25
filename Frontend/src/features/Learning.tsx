import { useParts } from "./Castle";
import { GardenBackdrop } from "../art/GardenBackdrop";
import { Momo } from "../art/Momo";
import { Letters, MatchShapes } from "./Activities";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { isApiConfigured } from "../api/client";
import { learningApi } from "../api/learning";
import { useAuth } from "../contexts/AuthContext";
import { labs, labSummary } from "../curriculum/visuals";
import { story, type StudentWorld, type World } from "../data/catalog";
import { useLesson, useMine, useStore } from "../store/local";
import { Art } from "../art/Art";
import { Btn, I, Panel, DictSelect } from "../components/ui";
import { useSpeech } from "../hooks/speech";
import type { ChapterPageContent } from "../types/learning";
export const practicePath = (w: World) => "/" + w + "/quiz";
export function Lesson({ w }: { w: StudentWorld }) {
  const { id, chapter, setChapter, topics, subjectId, chapterId } =
      useLesson(w),
    { earned } = useParts(),
    { backendUser } = useAuth(),
    topic = topics[id],
    key = id + "-" + chapter,
    [done] = useMine<string[]>("completed", []),
    [notes, N] = useMine("note." + key, ""),
    [book, B] = useMine<string[]>("bookmarks", []),
    [chapterPages, setChapterPages] = useState<ChapterPageContent[]>([]),
    [chapterSummary, setChapterSummary] = useState<string | null>(null),
    [contentLoading, setContentLoading] = useState(false),
    { notice, profile, completeChapter } = useStore(),
    voice = useSpeech(true),
    kid = w === "explorers",
    easy = kid && (!Number(profile.grade) || Number(profile.grade) < 3),
    go = useNavigate();

  useEffect(() => {
    if (!chapterId || !backendUser || !isApiConfigured()) {
      setChapterPages([]);
      setChapterSummary(null);
      return;
    }
    let active = true;
    setContentLoading(true);
    learningApi
      .getChapterContent(chapterId)
      .then((res) => {
        if (!active) return;
        setChapterPages(res.pages || []);
        setChapterSummary(null);
      })
      .catch(() => {
        if (!active) return;
        setChapterPages([]);
        setChapterSummary(null);
      })
      .finally(() => {
        if (active) setContentLoading(false);
      });
    return () => {
      active = false;
    };
  }, [backendUser, chapterId]);

  const extractedText =
    chapterPages.length > 0
      ? chapterPages.map((p) => p.text).filter(Boolean).join("\n\n")
      : chapterSummary;
  const fallbackText = topic.text[chapter] || "";
  const rawText = extractedText || fallbackText;
  const text = easy
    ? rawText.split(". ")[0].replace(/\.$/, "") + "."
    : rawText;
  return (
    <div className="stack">
      <div className="kicker">
        {topic.name.toUpperCase()} · LESSON {chapter + 1} OF{" "}
        {topic.chapters.length}
      </div>
      <div className="row spread">
        <h1>{topic.chapters[chapter]}</h1>
        <button
          className="chip"
          onClick={() =>
            B(
              book.includes(key)
                ? book.filter((x) => x !== key)
                : [...book, key],
            )
          }
        >
          <I n={book.includes(key) ? "bookmark-fill" : "bookmark"} />
          {book.includes(key) ? "Bookmarked" : "Bookmark"}
        </button>
      </div>
      <div className="lesson-grid">
        <article className="panel lesson-body">
          {id === 0 ? (
            <Art
              kind="story"
              stage={chapter}
              animated
              label={story[chapter][0]}
            />
          ) : (
            <Art kind="explorers" label={topic.place} />
          )}
          <div className="kicker">LEARNING OBJECTIVE</div>
          <h2>Explore {topic.chapters[chapter].toLowerCase()}</h2>
          <div className="lesson-guide">
            {kid && (
              <Momo
                variant={w}
                mood={voice.speaking && !voice.paused ? "speaking" : "idle"}
              />
            )}
            <div>
              <strong>{kid ? "Momo explains" : "Key concept"}</strong>
              {contentLoading ? (
                <p role="status">Loading lesson content…</p>
              ) : (
                <p className="reading">{text}</p>
              )}
              {chapterPages.length > 0 && (
                <details style={{ marginTop: "0.75rem" }}>
                  <summary>
                    Extracted PDF pages ({chapterPages.length})
                  </summary>
                  <div style={{ display: "grid", gap: "0.5rem", marginTop: "0.5rem" }}>
                    {chapterPages.map((p) => (
                      <div key={p.page_number}>
                        <small>
                          {p.section_title ? `${p.section_title} · ` : ""}
                          Page {p.page_number}
                        </small>
                        <p className="reading">{p.text}</p>
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </div>
          </div>
          <div className="actions">
            <button
              className="chip"
              onClick={() => (voice.speaking ? voice.stop() : voice.say(text))}
            >
              <I n="volume-up" />
              {voice.speaking ? "Stop reading" : "Read aloud"}
            </button>
            <button
              className="btn"
              onClick={async () => {
                await completeChapter(key, chapterId, subjectId);
                notice(
                  kid && !done.includes(key) && earned < 8
                    ? "New castle part unlocked! Open Castle builder to place it."
                    : "Lesson complete. Your progress is saved.",
                );
                go("/explorers/storybook");
              }}
            >
              {done.includes(key) ? "Continue" : "Mark complete"}{" "}
              <I n="check2" />
            </button>
          </div>
          <small role="status">
            {voice.status} {voice.caption}
          </small>
          <div className="row spread">
            <button
              className="chip"
              disabled={chapter === 0}
              onClick={() => {
                voice.stop();
                setChapter(chapter - 1);
              }}
            >
              Previous lesson
            </button>
            <button
              className="chip"
              disabled={chapter === topic.chapters.length - 1}
              onClick={() => {
                voice.stop();
                setChapter(chapter + 1);
              }}
            >
              Next lesson
            </button>
          </div>
        </article>
        <aside className="stack">
          <Panel title="Learning tools">
            {[
              ["storybook", "book", "Read the story"],
              ["visual", "play-circle", "Explore visually"],
              [
                "tutor",
                kid ? "stars" : "chat-dots",
                kid ? "Ask Momo" : "Ask the tutor",
              ],
              ["voice", "mic", "Voice learning"],
              ["quiz", "pencil", "Practise this topic"],
            ].map(([p, ic, n]) => (
              <Link className="record" to={"/" + w + "/" + p} key={p}>
                <I n={ic} />
                {n}
                <I n="chevron-right" />
              </Link>
            ))}
          </Panel>
          <Panel title="My lesson notes">
            <label>
              Saved on this device
              <textarea
                value={notes}
                onChange={(e) => N(e.target.value)}
                placeholder="Write something you want to remember…"
              />
            </label>
          </Panel>
          <details className="panel">
            <summary>Chapter navigation</summary>
            {topic.chapters.map((c, i) => (
              <button
                key={c}
                className="record"
                onClick={() => {
                  voice.stop();
                  setChapter(i);
                }}
              >
                {c}
              </button>
            ))}
          </details>
        </aside>
      </div>
    </div>
  );
}
export function Reader({ w }: { w: World }) {
  const [page, P] = useMine("readerPage", 0),
    [large, L] = useMine("largeText", false),
    [muted, M] = useMine("muteReading", false),
    [replay, R] = useState(0),
    [full, F] = useState(false),
    voice = useSpeech(w === "explorers"),
    touch = useRef(0),
    [read, S] = useMine("storyRead", false),
    go = useNavigate(),
    kid = w === "explorers";
  function move(i: number) {
    voice.stop();
    P(Math.max(0, Math.min(5, i)));
  }
  useEffect(() => {
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape") F(false);
    }
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  return (
    <div className={"reader stack " + (full ? "immersive" : "")}>
      <div className="row spread">
        <div>
          <div className="kicker">
            {kid ? "MOMO’S STORYBOOK" : "ILLUSTRATED BIOLOGY"} · {page + 1} / 6
          </div>
          <h1>The Little Seed</h1>
        </div>
        <button
          className="chip"
          onClick={() => {
            voice.stop();
            go("/" + w + "/lesson");
          }}
        >
          Exit reader <I n="x" />
        </button>
      </div>
      <div
        className="reader-frame"
        onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          const d = e.changedTouches[0].clientX - touch.current;
          if (Math.abs(d) > 65) move(page + (d < 0 ? 1 : -1));
        }}
      >
        <Art
          key={page + "-" + replay}
          kind="story"
          stage={page}
          animated
          label={story[page][0]}
        />
        <div className={"reader-text " + (large ? "large" : "")}>
          <div className="reader-momo">
            <Momo
              mood={voice.speaking && !voice.paused ? "speaking" : "idle"}
            />
            <div>
              <div className="kicker">PAGE {page + 1}</div>
              <h2>{story[page][0]}</h2>
              <p className={voice.speaking ? "speaking-text" : ""}>
                {story[page][1]}
              </p>
            </div>
          </div>
        </div>
      </div>
      <div className="tools">
        <button
          className="chip"
          disabled={muted}
          onClick={() =>
            voice.speaking ? voice.stop() : voice.say(story[page][1])
          }
        >
          <I n="volume-up" />
          {voice.speaking ? "Stop" : "Read aloud"}
        </button>
        {voice.speaking && (
          <button className="chip" onClick={voice.togglePause}>
            {voice.paused ? "Resume narration" : "Pause narration"}
          </button>
        )}
        <button
          className="chip"
          onClick={() => {
            R(replay + 1);
            if (!muted && voice.speaking) voice.say(story[page][1]);
          }}
        >
          <I n="arrow-repeat" />
          Replay scene
        </button>
        <button
          className="chip"
          onClick={() => {
            voice.stop();
            M(!muted);
          }}
        >
          {muted ? "Unmute" : "Mute"}
        </button>
        <button className="chip" onClick={() => L(!large)}>
          {large ? "Standard text" : "Larger text"}
        </button>
        <button className="chip" onClick={() => F(!full)}>
          {full ? "Exit full screen" : "Full screen"}
        </button>
      </div>
      <small role="status">{voice.status}</small>
      <progress value={page + 1} max={6} aria-label="Reading progress" />
      <div className="row spread">
        <button
          className="btn secondary"
          disabled={!page}
          onClick={() => move(page - 1)}
        >
          Previous
        </button>
        <button
          className="btn"
          onClick={() => {
            if (page < 5) move(page + 1);
            else {
              S(true);
              go(practicePath(w));
            }
          }}
        >
          {page < 5
            ? "Next page"
            : read
              ? "Practise again"
              : "Finish and practise"}{" "}
          <I n="arrow-right" />
        </button>
      </div>
    </div>
  );
}
export function Tutor({
  w,
  voiceMode = false,
}: {
  w: StudentWorld;
  voiceMode?: boolean;
}) {
  const lesson = useLesson(w),
    topics = lesson.ids.map((i) => lesson.topics[i]),
    topic = lesson.topics[lesson.id],
    chapter = lesson.chapter,
    [history, H] = useMine<{ q: string; a: string }[]>("chat." + lesson.id, []),
    [input, Q] = useState(""),
    [thinking, T] = useState(false),
    [collapsed, C] = useState(false),
    [readReplies, readAloud] = useMine("speakTutorReplies", false),
    speech = useSpeech(true),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null),
    chatLog = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = chatLog.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [history.length, thinking]);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const prompts = [
    "Explain this lesson",
    "Give me a practice question",
    w === "explorers"
      ? "How do roots grow?"
      : "Review " + topic.chapters[chapter],
  ];
  function ask(q: string) {
    if (!q.trim() || thinking) return;
    speech.stop();
    Q("");
    T(true);
    timer.current = setTimeout(() => {
      const query = q.toLowerCase();
      let a = topic.text[chapter];
      if (query.includes("practice"))
        a = topic.questions[0].q + " Hint: " + topic.questions[0].why;
      else if (!query.includes("lesson") && !query.startsWith("review ")) {
        const match = topics
          .flatMap((z) => z.text)
          .map((t) => ({
            t,
            score: query
              .split(/\W+/)
              .filter((k) => k.length > 3 && t.toLowerCase().includes(k))
              .length,
          }))
          .sort((a, b) => b.score - a.score)[0];
        a = match.score
          ? match.t
          : "Try asking about " +
            topic.chapters[chapter] +
            " or choose a prompt below.";
      }
      H([...history, { q: q.trim(), a }]);
      if (readReplies) speech.say(a);
      else if (!collapsed) speech.present(a);
      T(false);
    }, 300);
  }
  const kid = true,
    welcome = "What shall we discover today?",
    reply = history.at(-1)?.a;
  return (
    <section className="stack">
      <div className="kicker">LOCAL TUTOR DEMONSTRATION</div>
      <h1>{voiceMode ? "Voice learning" : "Ask Momo"} </h1>
      <p>
        {topic.name} · {topic.chapters[chapter]}
      </p>
      <div className="tutor-grid">
        <aside
          className={"companion garden-stage" + (collapsed ? " collapsed" : "")}
        >
          {kid && <GardenBackdrop />}
          <button className="chip" onClick={() => C(!collapsed)}>
            {collapsed ? "Show Momo" : "Collapse Momo"}
          </button>
          {!collapsed && (
            <Momo
              variant={w}
              mood={
                speech.listening
                  ? "listening"
                  : speech.speaking && !speech.paused
                    ? "speaking"
                    : thinking
                      ? "thinking"
                      : "idle"
              }
              label={kid ? "Momo, your learning companion" : undefined}
            />
          )}
          <div className="bubble">
            <strong>Momo</strong>
            {speech.listening
              ? "I’m listening."
              : thinking
                ? "Let me think…"
                : speech.caption || welcome}
            <div>
              <button
                className="momo-voice-button"
                onClick={() =>
                  speech.speaking
                    ? speech.stop()
                    : speech.say(
                        reply ||
                          (kid
                            ? "Hello, explorer! I’m Momo, your study buddy. Ask me about today’s lesson."
                            : welcome),
                      )
                }
              >
                <I n="volume-up" />
                {speech.speaking ? "Stop Momo" : "Hear Momo"}
              </button>
            </div>
          </div>
        </aside>
        <Panel
          title={voiceMode ? "Speak or type a question" : "Lesson conversation"}
        >
          <label className="switchrow">
            Read replies aloud
            <input
              type="checkbox"
              checked={readReplies}
              onChange={(e) => {
                readAloud(e.target.checked);
                speech.stop();
              }}
            />
          </label>
          {voiceMode && (
            <button
              className={"mic " + (speech.listening ? "listening" : "")}
              onClick={() =>
                speech.listening ? speech.stop() : speech.listen(Q)
              }
            >
              <I n="mic-fill" />
              {speech.listening ? "Stop listening" : "Start microphone"}
            </button>
          )}
          <div className="chat-log" ref={chatLog} aria-live="polite">
            {!history.length && (
              <p>Choose a question below or ask about your lesson.</p>
            )}
            {history.map((v, i) => (
              <div key={i}>
                <p className="user-msg">{v.q}</p>
                <p className="answer-msg">{v.a}</p>
              </div>
            ))}
            {thinking && <p>Thinking…</p>}
          </div>
          <div className="tools">
            {prompts.map((q) => (
              <button
                key={q}
                disabled={thinking}
                className="chip"
                onClick={() => ask(q)}
              >
                {q}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(input);
            }}
            className="chat-form"
          >
            <label>
              Your question
              <input
                value={input}
                maxLength={400}
                onChange={(e) => Q(e.target.value)}
                placeholder="Ask a question…"
              />
            </label>
            <button
              type="button"
              className="icon"
              aria-label={
                speech.listening ? "Stop microphone" : "Use microphone"
              }
              onClick={() =>
                speech.listening ? speech.stop() : speech.listen(Q)
              }
            >
              <I n="mic" />
            </button>
            <button className="btn" disabled={!input.trim() || thinking}>
              Send
            </button>
          </form>
          <small role="status">{speech.status}</small>
          <div className="tools">
            {reply && (
              <button
                className="chip"
                onClick={() =>
                  speech.speaking ? speech.stop() : speech.say(reply)
                }
              >
                {speech.speaking ? "Stop playback" : "Read response"}
              </button>
            )}
            <button
              disabled={!history.length || thinking}
              className="text-button"
              onClick={() => {
                speech.stop();
                H([]);
              }}
            >
              Clear conversation
            </button>
            <Link className="text-button" to={"/" + w + "/lesson"}>
              Return to lesson
            </Link>
          </div>
        </Panel>
      </div>
    </section>
  );
}
function LabDiagram({ mode, v }: { mode: string; v: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current?.getContext("2d");
    if (!g) return;
    g.clearRect(0, 0, 600, 245);
    g.fillStyle = "#e5edde";
    g.fillRect(0, 0, 600, 245);
    g.strokeStyle = "#46725a";
    g.lineWidth = 4;
    g.font = "18px system-ui";
    g.fillStyle = "#355a47";
    if (mode === "Planet orbit") {
      g.strokeStyle = "#adbfa0";
      g.beginPath();
      g.ellipse(300, 122, 168, 77, 0, 0, 7);
      g.stroke();
      g.fillStyle = "#e9b44d";
      g.beginPath();
      g.arc(300, 122, 31, 0, 7);
      g.fill();
      g.fillStyle = "#468694";
      g.beginPath();
      g.arc(
        300 + 168 * Math.cos((v / 10) * Math.PI * 2),
        122 + 77 * Math.sin((v / 10) * Math.PI * 2),
        15,
        0,
        7,
      );
      g.fill();
    } else if (mode === "Water cycle") {
      const phases = [
        "Evaporation",
        "Condensation",
        "Precipitation",
        "Collection",
      ];
      g.fillStyle = "#78a9ae";
      g.fillRect(70, 184, 460, 28);
      g.fillStyle = "#f0c063";
      g.beginPath();
      g.arc(465, 54, 30, 0, 7);
      g.fill();
      g.fillStyle = "#f8fcf5";
      for (let j = 0; j < 4; j++) {
        g.beginPath();
        g.arc(230 + j * 25, 56, 24, 0, 7);
        g.fill();
      }
      g.fillStyle = "#477b8d";
      g.font = "32px system-ui";
      g.fillText(["↑  ↑  ↑", "☁", "↓  ↓  ↓", "≈  ≈  ≈"][v % 4], 245, 131);
      g.font = "17px system-ui";
      g.fillText(phases[v % 4], 240, 235);
    } else {
      for (let j = 0; j < v; j++) {
        g.fillStyle = j % 2 ? "#b98749" : "#d0a660";
        g.beginPath();
        g.ellipse(
          130 + (j % 5) * 78,
          85 + Math.floor(j / 5) * 70,
          17,
          25,
          0.6,
          0,
          7,
        );
        g.fill();
      }
    }
  }, [mode, v]);
  return (
    <canvas
      className="art"
      width="600"
      height="245"
      role="img"
      aria-label={mode + " simulation at setting " + v}
      ref={ref}
    />
  );
}
export function Visual({ w }: { w: World }) {
  const [mode, M] = useState("Plant growth"),
    [v, V] = useState(1),
    [playing, P] = useState(false),
    [speed, S] = useState("Normal");
  const [seen, Save] = useMine<string[]>("experiments", []);
  const max = mode === "Plant growth" ? 5 : mode === "Water cycle" ? 3 : 10,
    min = mode === "Counting seeds" ? 1 : 0;
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(
      () => {
        if (v < max) {
          V(v + 1);
        } else {
          P(false);
          Save(seen.includes(mode) ? seen : [...seen, mode]);
        }
      },
      speed === "Normal" ? 1500 : 800,
    );
    return () => clearTimeout(t);
  }, [playing, v, max, speed, mode, seen, Save]);
  const complete = () => {
    Save(seen.includes(mode) ? seen : [...seen, mode]);
  };
  const special =
    mode === "Shape matching" ? (
      <MatchShapes onComplete={complete} />
    ) : mode === "Alphabet sounds" ? (
      <Letters onComplete={complete} />
    ) : null;
  return (
    <section className="stack">
      <div className="kicker">INTERACTIVE EXPERIMENTS</div>
      <h1>Visual playground</h1>
      <div className="two-grid lab-layout">
        <Panel title="Choose an experiment">
          {labs.map((m) => (
            <button
              className={"record " + (mode === m ? "selected" : "")}
              key={m}
              onClick={() => {
                M(m);
                V(1);
                P(false);
              }}
            >
              <I n="lightbulb" />
              {m}
              <small>{seen.includes(m) ? "Explored" : ""}</small>
            </button>
          ))}
        </Panel>
        <Panel title={mode}>
          {special || (
            <>
              {mode === "Plant growth" ? (
                <Art kind="story" stage={v} animated label={story[v][0]} />
              ) : (
                <LabDiagram mode={mode} v={v} />
              )}
              <p>{labSummary(mode, v, story[Math.min(v, 5)][1])}</p>
              <label>
                Explore stages
                <input
                  type="range"
                  min={min}
                  max={max}
                  value={v}
                  onChange={(e) => {
                    V(+e.target.value);
                    P(false);
                    Save(seen.includes(mode) ? seen : [...seen, mode]);
                  }}
                />
              </label>
              <div className="tools">
                <button
                  className="btn"
                  onClick={() => {
                    if (v === max) V(min);
                    P(!playing);
                  }}
                >
                  <I n={playing ? "pause" : "play-fill"} />
                  {playing ? "Pause" : "Play animation"}
                </button>
                <button
                  className="chip"
                  onClick={() => {
                    V(min);
                    P(false);
                  }}
                >
                  Reset
                </button>
                <DictSelect
                  label="Speed"
                  value={speed}
                  items={["Normal", "Fast"]}
                  change={S}
                />
              </div>
            </>
          )}
          <Btn secondary to={practicePath(w)}>
            Continue to practice
          </Btn>
        </Panel>
      </div>
    </section>
  );
}
