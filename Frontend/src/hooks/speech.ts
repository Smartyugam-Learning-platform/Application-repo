import { useEffect, useRef, useState } from "react";
type Recognizer = {
  lang: string;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult:
    | ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void)
    | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
};
export function useSpeech(captionFallback = false) {
  const [speaking, S] = useState(false),
    [paused, P] = useState(false),
    [listening, L] = useState(false),
    [status, T] = useState(""),
    [caption, Caption] = useState("");
  const rec = useRef<Recognizer | null>(null),
    utterance = useRef<SpeechSynthesisUtterance | null>(null);
  const token = useRef(0),
    ticker = useRef<ReturnType<typeof setInterval> | null>(null),
    startup = useRef<ReturnType<typeof setTimeout> | null>(null),
    hold = useRef(false),
    silent = useRef(false);
  function clearTimers() {
    if (ticker.current !== null) clearInterval(ticker.current);
    if (startup.current !== null) clearTimeout(startup.current);
    ticker.current = null;
    startup.current = null;
  }
  function stop() {
    token.current++;
    clearTimers();
    hold.current = false;
    silent.current = false;
    if (utterance.current) {
      utterance.current.onstart = null;
      utterance.current.onend = null;
      utterance.current.onerror = null;
      utterance.current.onboundary = null;
      utterance.current = null;
    }
    window.speechSynthesis?.cancel();
    rec.current?.stop();
    S(false);
    P(false);
    Caption("");
    T("");
  }
  function phrases(text: string) {
    const words = text.trim().split(/\s+/);
    const list: string[] = [];
    for (let i = 0; i < words.length; i += 7)
      list.push(words.slice(i, i + 7).join(" "));
    return list;
  }
  function present(
    text: string,
    reason = "Momo is presenting the answer with captions.",
  ) {
    stop();
    const parts = phrases(text);
    let index = 0;
    silent.current = true;
    S(true);
    T(reason);
    Caption(parts[0] || text);
    ticker.current = setInterval(() => {
      if (hold.current) return;
      index++;
      if (index >= parts.length) {
        clearTimers();
        silent.current = false;
        S(false);
        Caption("");
        T("");
        return;
      }
      Caption(parts[index]);
    }, 1950);
  }
  function say(text: string) {
    stop();
    const current = token.current;
    const fallback = () => {
      if (current !== token.current) return;
      if (captionFallback)
        present(
          text,
          "Audio is unavailable. Momo is presenting with captions.",
        );
      else {
        stop();
        T("Audio is unavailable. You can read the text on screen.");
      }
    };
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      fallback();
      return;
    }
    try {
      const u = new SpeechSynthesisUtterance(text);
      utterance.current = u;
      u.lang = "en-IN";
      u.rate = 0.93;
      const parts = phrases(text);
      u.onstart = () => {
        if (current !== token.current) return;
        clearTimers();
        S(true);
        Caption(parts[0]);
        T("Reading aloud.");
      };
      u.onboundary = (e) => {
        if (current !== token.current || e.name !== "word") return;
        const n = text
          .slice(0, e.charIndex)
          .trim()
          .split(/\s+/)
          .filter(Boolean).length;
        Caption(parts[Math.min(parts.length - 1, Math.floor(n / 7))]);
      };
      u.onend = () => {
        if (current !== token.current) return;
        clearTimers();
        utterance.current = null;
        S(false);
        P(false);
        Caption("");
        T("");
      };
      u.onerror = fallback;
      startup.current = setTimeout(fallback, 2600);
      window.speechSynthesis.speak(u);
    } catch {
      fallback();
    }
  }
  function listen(done: (v: string) => void) {
    stop();
    const api = window as typeof window & {
      SpeechRecognition?: new () => Recognizer;
      webkitSpeechRecognition?: new () => Recognizer;
    };
    const R = api.SpeechRecognition || api.webkitSpeechRecognition;
    if (!R) {
      T(
        "Voice input is unavailable in this browser. Type your question below.",
      );
      return;
    }
    const r = new R();
    rec.current = r;
    r.lang = "en-IN";
    r.interimResults = false;
    r.onresult = (e) => {
      const v = e.results[0]?.[0]?.transcript;
      if (v) {
        done(v);
        T("Recognized speech added to your question.");
      }
    };
    r.onerror = (e) => {
      L(false);
      T(
        e.error === "not-allowed"
          ? "Microphone permission was denied. You can type instead."
          : "No speech received. Try again or type your question.",
      );
    };
    r.onend = () => L(false);
    try {
      r.start();
      L(true);
      T("Listening…");
    } catch {
      L(false);
      T("Microphone unavailable. Type your question instead.");
    }
  }
  useEffect(
    () => () => {
      token.current++;
      clearTimers();
      const r = rec.current;
      if (r) {
        r.onend = null;
        r.onerror = null;
        r.onresult = null;
        r.abort();
      }
      window.speechSynthesis?.cancel();
    },
    [],
  );
  function togglePause() {
    if (!speaking) return;
    hold.current = !paused;
    if (!silent.current) {
      if (paused) window.speechSynthesis.resume();
      else window.speechSynthesis.pause();
    }
    P(!paused);
  }
  return {
    say,
    caption,
    present,
    stop,
    speaking,
    paused,
    togglePause,
    listen,
    listening,
    status,
  };
}
