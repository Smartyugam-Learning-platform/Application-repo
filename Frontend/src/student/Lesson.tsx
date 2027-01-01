import { ArrowLeft, ArrowRight, ArrowUpRight, Check, FlaskConical, Volume2, VolumeX } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { isSimulation, labFor } from "../labs/activities";
import { api } from "../lib/api";
import { plural } from "../lib/format";
import { useApi, useTitle } from "../lib/hooks";
import type { Lesson as LessonData } from "../lib/types";
import { LessonText } from "../ui/LessonText";
import { calm, Loading, Notice } from "../ui/ui";
import { useCatalog, useChapter } from "./catalog";
import { LabView } from "./Explore";
import { NotePanel } from "./NotePanel";
import { useTutor } from "./chat";
import { rememberSubject } from "./plan";

const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

/** A thin line at the top that fills as the chapter is read. */
function ReadBar({ body }: { body: React.RefObject<HTMLDivElement | null> }) {
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    const move = () => {
      const box = body.current?.getBoundingClientRect();
      if (!box || !bar.current) return;
      const part = (window.innerHeight * 0.6 - box.top) / box.height;
      bar.current.style.transform = `scaleX(${Math.min(1, Math.max(0, part))})`;
    };
    move();
    window.addEventListener("scroll", move, { passive: true });
    return () => window.removeEventListener("scroll", move);
  }, [body]);
  return <div className="readbar" aria-hidden><i ref={bar} style={{ transform: "scaleX(0)" }} /></div>;
}

/** Read the page aloud with the browser's own voice. */
function useReader(lesson: LessonData, page: number) {
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState("");
  const supported = "speechSynthesis" in window;
  const stop = useCallback(() => {
    if (supported) window.speechSynthesis.cancel();
    setSpeaking(false);
  }, [supported]);
  useEffect(() => stop, [stop, lesson.chapter.key]);
  const start = () => {
    const tamil = lesson.chapter.key.startsWith("tamil");
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find((item) => item.lang.startsWith(tamil ? "ta" : "en-IN")) ?? voices.find((item) => item.lang.startsWith("en"));
    if (tamil && voices.length && !voices.some((item) => item.lang.startsWith("ta"))) return setError("This device has no Tamil voice, so it cannot read this page aloud.");
    setError("");
    const text = (lesson.pages.find((item) => item.page === page)?.blocks ?? [])
      .flatMap((block) => (["caption", "labels", "table"].includes(block.type) ? [] : [block.text ?? "", ...(block.items ?? []).map((item) => item.text)]))
      .filter(Boolean);
    window.speechSynthesis.cancel();
    text.forEach((part, index) => {
      const speech = new SpeechSynthesisUtterance(part.replaceAll("\ufffc", " formula "));
      if (voice) speech.voice = voice;
      speech.lang = tamil ? "ta-IN" : "en-IN";
      if (index === text.length - 1) speech.onend = () => setSpeaking(false);
      window.speechSynthesis.speak(speech);
    });
    setSpeaking(text.length > 0);
  };
  return { speaking, error, supported, toggle: () => (speaking ? stop() : start()) };
}

function LessonView({ lesson }: { lesson: LessonData }) {
  const { chapter } = lesson;
  const catalog = useCatalog();
  const [params] = useSearchParams();
  const [page, setPage] = useState(chapter.page_start);
  const tutor = useTutor();
  const [done, setDone] = useState(chapter.completed);
  const [justDone, setJustDone] = useState(false);
  const [error, setError] = useState("");
  const body = useRef<HTMLDivElement>(null);
  const reader = useReader(lesson, page);
  const wanted = Number(params.get("page"));
  const lab = labFor(chapter.key);
  const game = lab && !isSimulation(lab) ? lab : null;

  useEffect(() => {
    if (wanted > chapter.page_start) requestAnimationFrame(() => document.getElementById(`page-${wanted}`)?.scrollIntoView({ block: "start" }));
  }, [wanted, chapter.page_start]);

  useEffect(() => {
    const leaves = body.current?.querySelectorAll<HTMLElement>("[data-page]") ?? [];
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => entry.isIntersecting && setPage(Number((entry.target as HTMLElement).dataset.page))),
      { rootMargin: "-25% 0px -70% 0px" },
    );
    leaves.forEach((leaf) => observer.observe(leaf));
    return () => observer.disconnect();
  }, [lesson]);

  useEffect(() => {
    const timer = setTimeout(() => void api("/learning/scholar/state", { method: "PUT", body: { chapter_key: chapter.key, page } }).catch(() => undefined), 1200);
    return () => clearTimeout(timer);
  }, [chapter.key, page]);

  useEffect(() => rememberSubject(chapter.key.split("-")[0]), [chapter.key]);

  const current = [...chapter.topics].reverse().find((topic) => topic.page !== null && topic.page <= page);
  const complete = async () => {
    setError("");
    setDone(!done);
    try {
      await api(`/learning/scholar/chapters/${chapter.key}/completion`, { method: "PUT", body: { completed: !done } });
      catalog.reload();
      setJustDone(!done);
      if (!done) window.scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" });
    } catch (reason) {
      setDone(done);
      setError((reason as Error).message);
    }
  };

  return (
    <>
      <ReadBar body={body} />
      <header className="head" style={{ alignItems: "center" }}>
          <div>
            <Link className="link small" to={`/subjects/${chapter.key.split("-")[0]}`}>{lesson.subject}{chapter.section || chapter.branch ? ` · ${chapter.section ?? chapter.branch}` : ""}</Link>
            <h1 style={{ marginTop: 4 }}>{chapter.number}. {chapter.title}</h1>
            <p>Pages {chapter.page_start}–{chapter.page_end} · {plural(chapter.topics.length, "topic")}</p>
          </div>
        <div className="row">
          {reader.supported && <button className="btn quiet" onClick={reader.toggle}>{reader.speaking ? <VolumeX size={18} aria-hidden /> : <Volume2 size={18} aria-hidden />}{reader.speaking ? "Stop" : "Listen"}</button>}
          {game && <button className="btn quiet" onClick={() => scrollTo("activity")}><FlaskConical size={18} aria-hidden />Activity</button>}
          {chapter.question_count > 0 && <Link className="btn quiet" to={`/practice?chapter=${chapter.key}`}>Practise</Link>}
          <button className={`btn ${done ? "quiet" : ""}`} aria-pressed={done} onClick={complete}><Check size={18} aria-hidden />{done ? "Finished" : "Mark as finished"}</button>
        </div>
      </header>
      {justDone && (
        <div className="notice good" role="status">
          <Check size={19} aria-hidden />
          <span><strong>Chapter {chapter.number} finished.</strong> {lesson.next_key ? "The next one is ready for you." : `That was the last chapter in ${lesson.subject}.`}</span>
          {lesson.next_key ? <Link className="btn small" to={`/lesson/${lesson.next_key}`}>Go to the next chapter<ArrowRight size={17} aria-hidden /></Link> : <Link className="btn small" to="/home">See my progress</Link>}
        </div>
      )}
      {(error || reader.error) && <Notice tone="bad">{error || reader.error}</Notice>}
      {lab && !game && (
        <section className="stack" aria-labelledby="try-first">
          <div className="row spread"><div><h2 id="try-first"><FlaskConical size={20} aria-hidden style={{ verticalAlign: "-3px", marginRight: 8, color: "var(--wine)" }} />Try it first: {lab.title}</h2><p className="muted">{lab.question}</p></div><button className="btn quiet small" onClick={() => body.current?.scrollIntoView({ behavior: "smooth", block: "start" })}>Go to the lesson</button></div>
          <LabView lab={lab} />
        </section>
      )}
      <div className="lesson">
        <nav className="toc" aria-label="Topics in this chapter">
          {chapter.topics.map((topic) => (
            <a key={topic.key} href={`#${topic.key}`} className={topic.key === current?.key ? "on" : ""} aria-current={topic.key === current?.key ? "true" : undefined} onClick={(event) => { event.preventDefault(); scrollTo(topic.key); }}>
              {topic.number && `${topic.number} `}{topic.title}
            </a>
          ))}
        </nav>
        <article className="panel reader" ref={body}>
          <LessonText pages={lesson.pages} />
          <div className="row spread ends" style={{ marginTop: 36, paddingTop: 20, borderTop: "1px solid var(--line)" }}>
            {lesson.previous_key ? <Link className="btn quiet" to={`/lesson/${lesson.previous_key}`}><ArrowLeft size={18} aria-hidden />Previous chapter</Link> : <span />}
            {!done && <button className="btn" onClick={complete}><Check size={18} aria-hidden />Mark as finished</button>}
            {lesson.next_key && <Link className="btn quiet" to={`/lesson/${lesson.next_key}`}>Next chapter<ArrowRight size={18} aria-hidden /></Link>}
          </div>
        </article>
        <aside className="aside panel" aria-label="Study tools">
          <h2>Ask about this chapter</h2>
          <div className="starters">
            {chapter.topics.slice(0, 3).map((topic) => <button key={topic.key} onClick={() => { tutor.setOpen(true); tutor.ask(`Explain ${topic.title}`); }}>{topic.title}<ArrowUpRight size={17} aria-hidden /></button>)}
            <button onClick={() => tutor.setOpen(true)}>Ask your own question<ArrowUpRight size={17} aria-hidden /></button>
          </div>
          <h2 style={{ marginTop: 26 }}>My notes</h2>
          <NotePanel chapterKey={chapter.key} />
        </aside>
      </div>
      {game && (
        <section className="stack" id="activity" aria-labelledby="activity-title">
          <div><h2 id="activity-title"><FlaskConical size={20} aria-hidden style={{ verticalAlign: "-3px", marginRight: 8, color: "var(--wine)" }} />Now try it: {game.title}</h2><p className="muted">{game.question}</p></div>
          <LabView lab={game} />
        </section>
      )}
    </>
  );
}

export default function Lesson() {
  const { chapter: key = "" } = useParams();
  const found = useChapter(key);
  const lesson = useApi<LessonData>(`/learning/scholar/chapters/${encodeURIComponent(key)}`);
  useTitle(found?.chapter.title ?? "Lesson");
  return <Loading from={lesson} rows={5}>{(data) => <LessonView key={data.chapter.key} lesson={data} />}</Loading>;
}
