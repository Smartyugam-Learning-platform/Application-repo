import { useEffect, useRef, useState } from "react";
import { Momo, type Mood } from "../art/Momo";
import { useSpeech } from "../hooks/speech";
import { I } from "../components/ui";
import { useSession } from "../store/local";
const greeting = "Hey! I’m Momo. Let’s explore!";
export function Welcome() {
  const [show, toggle] = useState(false);
  return (
    <>
      <button
        className="replay-momo"
        onClick={() => toggle(true)}
        aria-haspopup="dialog"
      >
        <I n="volume-up" />
        Meet Momo
      </button>
      {show && <Entrance close={() => toggle(false)} />}
    </>
  );
}
function Entrance({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null),
    voice = useSpeech(true);
  const [phase, move] = useState<Mood>("walking");
  const [muted, mute] = useState(false);
  const { values } = useSession();
  const instant =
    !!values.reducedMotion ||
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  const greetingRef = useRef(voice.say),
    mutedRef = useRef(false);
  useEffect(() => {
    const dialog = ref.current,
      previous = document.activeElement as HTMLElement;
    dialog?.showModal();
    const t1 = setTimeout(() => move("greeting"), instant ? 0 : 1320);
    const t2 = setTimeout(
      () => {
        move("speaking");
        if (!mutedRef.current) greetingRef.current(greeting);
      },
      instant ? 10 : 1840,
    );
    const t3 = setTimeout(() => move("happy"), instant ? 2550 : 4270);
    const t4 = setTimeout(() => close(), instant ? 3100 : 4820);
    return () => {
      [t1, t2, t3, t4].forEach((t) => clearTimeout(t));
      dialog?.close();
      previous?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="momo-intro"
      aria-label="Welcome to LearnPlay"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="greet-controls">
        <button
          className="chip"
          onClick={() => {
            if (!muted) {
              voice.stop();
            } else if (phase !== "walking") voice.say(greeting);
            mutedRef.current = !muted;
            mute(!muted);
          }}
        >
          <I n={muted ? "volume-mute" : "volume-up"} />
          {muted ? "Unmute" : "Mute"}
        </button>
        <button className="chip" onClick={close}>
          Close
          <I n="arrow-right" />
        </button>
      </div>
      <div className="hello-scene">
        <i className="castle-sun" />
        <i className="castle-cloud" />
        <i className="castle-cloud far" />
        <div className="hello-hill" />
        <div className="hello-hill front" />
        {[6, 14, 80, 89].map((x, i) => (
          <i
            className="castle-pine"
            key={x}
            style={{ left: x + "%", bottom: i % 2 ? "21%" : "24%" }}
          />
        ))}
        <div className="hello-bubble" aria-live="polite">
          {phase !== "walking" && <strong>{greeting}</strong>}
        </div>
        <div className="momo-arrival">
          <Momo mood={phase} />
        </div>
      </div>
    </dialog>
  );
}
