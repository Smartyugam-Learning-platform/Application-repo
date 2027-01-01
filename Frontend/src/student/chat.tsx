import { ArrowUpRight, BookOpen, RotateCcw, SendHorizontal, X } from "lucide-react";
import { createContext, Fragment, useCallback, useContext, useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { ACTIVITIES } from "../labs/activities";
import { api } from "../lib/api";
import { plural } from "../lib/format";
import type { TutorReply } from "../lib/types";
import { Mark } from "../ui/Brand";
import { calm, Notice } from "../ui/ui";
import { useChapter } from "./catalog";

type Message = { from: "student"; text: string } | { from: "tutor"; reply: TutorReply };
interface Chat {
  messages: Message[];
  busy: boolean;
  failed: { text: string; reason: string } | null;
  left: number | null;
  open: boolean;
  setOpen: (open: boolean) => void;
  ask: (text: string) => void;
  clear: () => void;
}

const Context = createContext<Chat | null>(null);

export function useTutor(): Chat {
  const value = useContext(Context);
  if (!value) throw new Error("useTutor must be used inside TutorProvider");
  return value;
}

/** The chapter of the lesson or activity on the screen, if there is one. */
function useOpenChapter() {
  const [, page, id] = useLocation().pathname.split("/");
  return useChapter(page === "lesson" ? id : page === "explore" ? ACTIVITIES.find((lab) => lab.id === id)?.chapter : null);
}

/** One conversation, shared by the corner chat and the Tutor page. It ends when the student signs out. */
export function TutorProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<Chat["failed"]>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const chapter = useOpenChapter()?.chapter.key ?? null;
  const round = useRef(0);
  const working = useRef(false);

  const ask = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      if (!text || working.current) return;
      const mine = ++round.current;
      working.current = true;
      setBusy(true);
      setFailed(null);
      const history = messages.slice(-6).map((message) => (message.from === "student" ? { role: "student", text: message.text } : { role: "tutor", text: message.reply.answer.slice(0, 4000) }));
      setMessages((list) => [...list, { from: "student", text }]);
      try {
        const reply = await api<TutorReply>("/learning/scholar/tutor", { method: "POST", body: { question: text, chapter_key: chapter, history } });
        if (mine !== round.current) return;
        setLeft(reply.remaining);
        setMessages((list) => [...list, { from: "tutor", reply }]);
      } catch (reason) {
        if (mine !== round.current) return;
        setMessages((list) => list.slice(0, -1));
        setFailed({ text, reason: (reason as Error).message });
      } finally {
        if (mine === round.current) {
          working.current = false;
          setBusy(false);
        }
      }
    },
    [messages, chapter],
  );
  const clear = useCallback(() => {
    round.current += 1;
    working.current = false;
    setMessages([]);
    setBusy(false);
    setFailed(null);
  }, []);

  const value = useMemo(() => ({ messages, busy, failed, left, open, setOpen, ask, clear }), [messages, busy, failed, left, open, ask, clear]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

const inline = (text: string) =>
  text.split(/(\*\*[^*]+\*\*|(?<![\w*])\*[^*\s][^*]*\*(?![\w*]))/).map((part, index) =>
    part.startsWith("**") && part.length > 4 ? <strong key={index}>{part.slice(2, -2)}</strong>
    : index % 2 ? <em key={index}>{part.slice(1, -1)}</em>
    : <Fragment key={index}>{part}</Fragment>,
  );

/** Show the tutor's text: paragraphs, bold words, bullets, and numbered steps. */
function Answer({ text }: { text: string }) {
  const blocks: { kind: "p" | "ul" | "ol"; start?: number; lines: string[] }[] = [];
  let gap = true;
  for (const line of text.split("\n")) {
    if (!line.trim()) {
      gap = true;
      continue;
    }
    const bullet = /^\s*[-•*]\s+(.*)$/.exec(line);
    const step = /^\s*(\d{1,2})[.)]\s+(.*)$/.exec(line);
    const last = blocks.at(-1);
    const kind = bullet ? "ul" : step ? "ol" : "p";
    const content = bullet?.[1] ?? step?.[2] ?? line.trim();
    if (kind === "p" && last && last.kind !== "p" && /^\s{2,}/.test(line)) last.lines[last.lines.length - 1] += `\n${content}`;
    else if (last?.kind === kind && (kind !== "p" || !gap)) last.lines.push(content);
    else blocks.push({ kind, start: step ? Number(step[1]) : undefined, lines: [content] });
    gap = false;
  }
  return (
    <div className="answer">
      {blocks.map(({ kind, start, lines }, index) =>
        kind === "p" ? <p key={index}>{inline(lines.join("\n"))}</p>
        : kind === "ul" ? <ul key={index}>{lines.map((line, at) => <li key={at}>{inline(line)}</li>)}</ul>
        : <ol key={index} start={start}>{lines.map((line, at) => <li key={at}>{inline(line)}</li>)}</ol>,
      )}
    </div>
  );
}

function Reply({ reply, onLeave }: { reply: TutorReply; onLeave?: () => void }) {
  const { pathname } = useLocation();
  const go = (key: string, page: number) => (event: MouseEvent) => {
    onLeave?.();
    const leaf = pathname === `/lesson/${key}` ? document.getElementById(`page-${page}`) : null;
    if (!leaf) return;
    event.preventDefault();
    leaf.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "start" });
  };
  return (
    <div className="msg it">
      {reply.source === "textbook" && <p className="small muted">The AI could not answer this one, so here is what your textbook says:</p>}
      <Answer text={reply.answer} />
      {reply.citations.length > 0 && (
        <div className="cites">
          {reply.citations.map((cite) => (
            <Link key={`${cite.chapter_key}-${cite.page}`} className="pg" to={`/lesson/${cite.chapter_key}?page=${cite.page}`} onClick={go(cite.chapter_key, cite.page)}>
              <BookOpen size={14} aria-hidden />{cite.subject} · {cite.chapter_title} · page {cite.page}
            </Link>
          ))}
        </div>
      )}
      {reply.source === "model" && !reply.citations.length && <p className="small muted">General answer, not from a textbook page.</p>}
    </div>
  );
}

const STARTERS = ["What is the difference between speed and velocity?", "Explain irrational numbers with an example", "Why does a ship float but a nail sink?"];

/** The messages and the question box. */
export function Conversation({ onLeave, autoFocus }: { onLeave?: () => void; autoFocus?: boolean }) {
  const { messages, busy, failed, left, ask } = useTutor();
  const { profile } = useAuth();
  const found = useOpenChapter();
  const [question, setQuestion] = useState("");
  const [slow, setSlow] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const starters = found?.chapter.topics.length ? found.chapter.topics.slice(0, 3).map((topic) => `Explain ${topic.title}`) : STARTERS;

  useEffect(() => {
    if (autoFocus) box.current?.focus({ preventScroll: true });
  }, [autoFocus]);
  useEffect(() => {
    const area = scroller.current;
    const last = [...(area?.querySelectorAll<HTMLElement>(".msg") ?? [])].at(-1);
    if (!area || !last) return;
    // Show a long answer from its first line, not its last.
    area.scrollTo({ top: busy || failed ? area.scrollHeight : last.offsetTop - 14, behavior: calm() ? "auto" : "smooth" });
  }, [messages, busy, failed]);
  useEffect(() => {
    setSlow(false);
    if (!busy) return;
    const timer = setTimeout(() => setSlow(true), 7000);
    return () => clearTimeout(timer);
  }, [busy]);
  useEffect(() => {
    if (!box.current) return;
    box.current.style.height = "auto";
    box.current.style.height = `${Math.min(box.current.scrollHeight, 132)}px`;
  }, [question]);

  const send = (event: { preventDefault: () => void }) => {
    event.preventDefault();
    if (busy || !question.trim()) return;
    ask(question);
    setQuestion("");
  };
  return (
    <>
      <div className="talk" ref={scroller} role="log" aria-live="polite" aria-label="Conversation" tabIndex={0}>
        {!messages.length && !failed && (
          <div className="hello">
            <h3>Hello{profile?.nickname ? `, ${profile.nickname}` : ""}!</h3>
            <p className="muted">{found ? `Ask anything about “${found.chapter.title}” or any other lesson.` : "Ask a doubt from any Class 9 lesson, in English, Tamil, or Tanglish."}</p>
            <div className="starters">{starters.map((text) => <button key={text} type="button" onClick={() => ask(text)}>{text}<ArrowUpRight size={17} aria-hidden /></button>)}</div>
          </div>
        )}
        {messages.map((message, index) => (message.from === "student" ? <div key={index} className="msg me">{message.text}</div> : <Reply key={index} reply={message.reply} onLeave={onLeave} />))}
        {busy && <div className="msg it typing" role="status" aria-label="The tutor is writing"><i /><i /><i />{slow && <span className="small muted">Still reading your textbook…</span>}</div>}
        {failed && <Notice tone="bad"><span>{failed.reason}</span><button className="btn quiet small" onClick={() => ask(failed.text)}>Ask again</button></Notice>}
      </div>
      <form className="askbox" onSubmit={(event: FormEvent) => send(event)}>
        <textarea ref={box} rows={1} aria-label="Your question" placeholder="Type your question" maxLength={400} value={question} onChange={(event) => setQuestion(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) send(event); }} />
        <button className="btn" aria-label="Send" disabled={busy || !question.trim()}><SendHorizontal size={18} aria-hidden /></button>
      </form>
      <p className="fine">{left !== null && left <= 20 ? `${plural(left, "question")} left today. ` : ""}AI can make mistakes. Check important answers in your textbook.</p>
    </>
  );
}

export function NewChat() {
  const { messages, clear } = useTutor();
  return messages.length > 0 ? <button className="btn quiet small" onClick={clear}><RotateCcw size={16} aria-hidden />New chat</button> : null;
}

/** The chat button on a phone: the last one in the bottom bar, so it never covers the lesson. */
export function TutorTab() {
  const { setOpen } = useTutor();
  const here = useLocation().pathname === "/tutor";
  return <button type="button" className="ask" aria-label="Ask a doubt" aria-haspopup="dialog" aria-current={here ? "page" : undefined} onClick={() => !here && setOpen(true)}><Mark size={26} />Ask</button>;
}

/** The chat button in the bottom right corner, and the window it opens. */
export function TutorCorner() {
  const { open, setOpen } = useTutor();
  const { pathname } = useLocation();
  const close = () => {
    setOpen(false);
    requestAnimationFrame(() => [...document.querySelectorAll<HTMLElement>(".bubble, .tabbar .ask")].find((button) => button.checkVisibility())?.focus());
  };
  if (pathname === "/tutor") return null;
  if (!open) return <button className="bubble" aria-label="Ask a doubt" aria-haspopup="dialog" onClick={() => setOpen(true)}><Mark size={30} /><span>Ask a doubt</span></button>;
  return (
    <section className="corner" role="dialog" aria-label="Ask a doubt" onKeyDown={(event) => event.key === "Escape" && close()}>
      <header>
        <Mark size={28} />
        <strong>Ask a doubt</strong>
        <NewChat />
        <button className="iconbtn" aria-label="Close the chat" onClick={close}><X size={20} aria-hidden /></button>
      </header>
      <Conversation autoFocus onLeave={() => window.matchMedia("(max-width: 760px)").matches && setOpen(false)} />
    </section>
  );
}
