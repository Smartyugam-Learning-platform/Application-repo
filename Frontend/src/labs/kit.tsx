import { Check, Minus, Plus } from "lucide-react";
import { createContext, useContext, useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { addResult, useResults } from "./results";

/** The experiment being shown. Null means a demo that does not remember results. */
export const LabId = createContext<string | null>(null);

export type Goal = [text: string, done: boolean];

export function LabFrame({ stage, children, goals }: { stage: ReactNode; children: ReactNode; goals: Goal[] }) {
  const id = useContext(LabId);
  const results = useResults();
  const [shown, setShown] = useState<number[]>([]);
  const got = id ? (results[id] ?? []) : shown;
  const met = goals.map(([, done], index) => (done ? index : -1)).filter((index) => index >= 0 && !got.includes(index));
  const fresh = met.join();
  useEffect(() => {
    if (!fresh) return;
    const now = fresh.split(",").map(Number);
    if (id) addResult(id, now);
    else setShown((old) => [...new Set([...old, ...now])]);
  }, [fresh, id]);
  return (
    <div className="panel lab">
      <div className="stage">{stage}</div>
      <div className="controls">{children}</div>
      <section className="goals" aria-live="polite">
        <h3>Your challenges</h3>
        <ul>
        {goals.map(([text], index) => (
          <li key={text} className={got.includes(index) ? "got" : ""}>
            <span><Check size={15} strokeWidth={3.5} aria-hidden /></span>
            <span>{text}{got.includes(index) && <span className="sr"> Done.</span>}</span>
          </li>
        ))}
        </ul>
      </section>
    </div>
  );
}

export function Slider({ label, value, min, max, step = 1, unit = "", onChange }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (value: number) => void }) {
  const id = useId();
  const fill = (100 * (value - min)) / (max - min);
  return (
    <div className="slide">
      <div className="row spread"><label htmlFor={id}>{label}</label><output htmlFor={id}>{value}{unit}</output></div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={`${value}${unit}`} style={{ "--p": `${fill}%` } as CSSProperties} onChange={(event) => onChange(Number(event.target.value))} />
    </div>
  );
}

export function Choice<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (value: T) => void }) {
  return (
    <div className="stack gap-s">
      <span className="small" style={{ fontWeight: 500, color: "var(--ink)" }}>{label}</span>
      <div className="seg" role="group" aria-label={label}>{options.map(([key, text]) => <button key={key} type="button" aria-pressed={key === value} onClick={() => onChange(key)}>{text}</button>)}</div>
    </div>
  );
}

export function Stepper({ label, value, min = 0, max, onChange }: { label: string; value: number; min?: number; max: number; onChange: (value: number) => void }) {
  return (
    <div className="stepper">
      {label}
      <span>
        <button className="iconbtn" type="button" aria-label={`Remove from ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(value - 1)}><Minus size={17} aria-hidden /></button>
        <b aria-live="polite">{value}</b>
        <button className="iconbtn" type="button" aria-label={`Add to ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onChange(value + 1)}><Plus size={17} aria-hidden /></button>
      </span>
    </div>
  );
}

export function Reads({ items }: { items: [label: string, value: ReactNode][] }) {
  return <dl className="reads">{items.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}

/** Call `step` on every animation frame while `on` is true. */
export function useFrame(on: boolean, step: (seconds: number) => void) {
  const latest = useRef(step);
  latest.current = step;
  useEffect(() => {
    if (!on) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      latest.current(Math.min(0.05, (now - last) / 1000));
      last = now;
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [on]);
}

/** Drag something inside an SVG. Gives the pointer position in the drawing's own units. */
export function drag(move: (x: number, y: number) => void) {
  return {
    style: { touchAction: "none" } as CSSProperties,
    onPointerDown: (event: PointerEvent<SVGElement>) => event.currentTarget.setPointerCapture(event.pointerId),
    onPointerMove: (event: PointerEvent<SVGElement>) => {
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
      const svg = event.currentTarget.ownerSVGElement;
      const matrix = svg?.getScreenCTM();
      if (!matrix) return;
      const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
      move(point.x, point.y);
    },
  };
}

/** Arrow keys for something that can also be dragged. */
export function arrows(move: (dx: number, dy: number) => void) {
  const steps: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
  return (event: KeyboardEvent) => {
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault();
    move(...step);
  };
}

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
export const fix = (value: number, digits = 1) => {
  const text = value.toFixed(digits);
  return /^-0\.?0*$/.test(text) ? text.slice(1) : text;
};
export const rad = (degrees: number) => (degrees * Math.PI) / 180;
export const WINE = "#8b0e3a";
export const AMBER = "#eea92a";
export const PLUM = "#56285f";
