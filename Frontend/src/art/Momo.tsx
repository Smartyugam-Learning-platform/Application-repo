import { useEffect, useRef, useState } from "react";
import type { StudentWorld } from "../data/catalog";
import "../styles/momo.css";
export type Mood =
  | "idle"
  | "greeting"
  | "walking"
  | "listening"
  | "thinking"
  | "speaking"
  | "happy"
  | "celebrating"
  | "encouraging"
  | "resting";
const descriptions: Record<StudentWorld, string> = {
  explorers: "Momo the elephant explorer",
};
/** Only real DOM parts live inside the character. Joint origins are defined in momo.css. */
export function Momo({
  mood = "idle",
  variant = "explorers",
  label = descriptions[variant],
  className = "",
}: {
  mood?: Mood;
  variant?: StudentWorld;
  label?: string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null),
    [paused, P] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let visible = true;
    const sync = () => P(!visible || document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(el);
    document.addEventListener("visibilitychange", sync);
    sync();
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  return (
    <div
      ref={ref}
      className={"art momo " + className}
      role="img"
      aria-label={label}
      data-variant={variant}
      data-mood={mood}
      data-paused={paused}
    >
      <span className="m-shadow" />
      <span className="m-rig" aria-hidden="true">
        <span className="m-tail">
          <b />
        </span>
        <span className="m-leg m-near">
          <i />
        </span>
        <span className="m-leg m-far">
          <i />
        </span>
        <span className="m-torso">
          <i className="m-belly" />
          <i className="m-strap" />
          <i className="m-pocket" />
        </span>
        <span className="m-arm m-arm-left">
          <i className="m-hand" />
        </span>
        <span className="m-arm m-arm-right">
          <i className="m-hand" />
        </span>
        {variant === "explorers" && (
          <span className="m-scarf">
            <i />
          </span>
        )}
        <span className="m-head">
          <span className="m-ear m-ear-left">
            <i />
          </span>
          <span className="m-ear m-ear-right">
            <i />
          </span>
          <span className="m-face">
            <i className="m-cheek m-cheek-left" />
            <i className="m-cheek m-cheek-right" />
            <i className="m-brow m-brow-left" />
            <i className="m-brow m-brow-right" />
            <i className="m-eye m-eye-left">
              <b />
            </i>
            <i className="m-eye m-eye-right">
              <b />
            </i>
            <i className="m-mouth">
              <b />
            </i>
            <i className="m-trunk">
              <b />
            </i>
          </span>
          <span className="m-hat">
            <i />
          </span>
        </span>
      </span>
    </div>
  );
}
