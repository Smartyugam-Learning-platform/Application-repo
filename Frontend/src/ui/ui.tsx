import { AlertCircle, CheckCircle2, Info } from "lucide-react";
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Loaded } from "../lib/hooks";

export function Notice({ tone = "info", children }: { tone?: "info" | "bad" | "good" | "warn"; children: ReactNode }) {
  const Icon = tone === "good" ? CheckCircle2 : tone === "info" ? Info : AlertCircle;
  return (
    <div className={`notice ${tone}`} role={tone === "bad" ? "alert" : "status"}>
      <Icon size={19} aria-hidden />
      {children}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {children}
    </div>
  );
}

export function Skeleton({ rows = 3, height = 72 }: { rows?: number; height?: number }) {
  return (
    <div className="stack" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="skeleton" style={{ height }} />
      ))}
    </div>
  );
}

/** Show a loading state, a retry, or the loaded content. */
export function Loading<T>({ from, rows, children }: { from: Loaded<T>; rows?: number; children: (data: T) => ReactNode }) {
  if (from.data) return <>{children(from.data)}</>;
  if (from.error) {
    return (
      <Notice tone="bad">
        <span>{from.error}</span>
        <button className="btn quiet small" onClick={from.reload}>Try again</button>
      </Notice>
    );
  }
  return <Skeleton rows={rows} />;
}

export function Meter({ value, max, label }: { value: number; max: number; label: string }) {
  const percent = max ? Math.round((100 * value) / max) : 0;
  return (
    <div className="meter" role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
      <span style={{ width: `${percent}%` }} />
    </div>
  );
}

export const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A number that counts up once when it first appears. */
export function Count({ value }: { value: number }) {
  const [shown, setShown] = useState(() => (calm() ? value : 0));
  const from = useRef(0);
  useEffect(() => {
    if (calm()) return setShown(value);
    const start = performance.now();
    const first = from.current;
    let frame = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 800);
      from.current = Math.round(first + (value - first) * (1 - (1 - t) ** 3));
      setShown(from.current);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{shown}</>;
}

/** Buttons to pick one of a few. On a phone they are one row that slides sideways, with the picked one in view. */
export function Picker({ label, value, options, onPick }: { label: string; value: string; options: (readonly [key: string, name: string])[]; onPick: (key: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const picked = box.current?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (box.current && picked) box.current.scrollTo({ left: picked.offsetLeft - (box.current.clientWidth - picked.offsetWidth) / 2, behavior: calm() ? "auto" : "smooth" });
  }, [value, options.length]);
  return (
    <div ref={box} className="seg" role="group" aria-label={label}>
      {options.map(([key, name]) => <button key={key} type="button" aria-pressed={key === value} onClick={() => onPick(key)}>{name}</button>)}
    </div>
  );
}

export function Ring({ percent, size = 132, label }: { percent: number; size?: number; label: string }) {
  const width = size * 0.1;
  return (
    <div className="ring" role="img" aria-label={`${label}: ${percent}%`} style={{ width: size, height: size }}>
      <svg width={size} height={size} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={(size - width) / 2} strokeWidth={width} />
        {percent > 0 && <circle className="arc" pathLength={1} cx={size / 2} cy={size / 2} r={(size - width) / 2} strokeWidth={width} style={{ "--p": percent / 100 } as CSSProperties} />}
      </svg>
      <b style={{ fontSize: size * 0.23 }}><Count value={percent} />%</b>
    </div>
  );
}

export function Head({ title, children, actions }: { title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="head">
      <div>
        <h1>{title}</h1>
        {children && <p>{children}</p>}
      </div>
      {actions && <div className="row">{actions}</div>}
    </header>
  );
}

function useModal(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close.current();
      if (event.key !== "Tab" || !ref.current) return;
      const items = ref.current.querySelectorAll<HTMLElement>("a[href], button:not(:disabled), input, select, textarea");
      if (!items.length) return;
      const [first, last] = [items[0], items[items.length - 1]];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      before?.focus();
    };
  }, []);
  return ref;
}

export function Confirm(props: { title: string; children: ReactNode; action: string; danger?: boolean; busy?: boolean; onConfirm: () => void; onClose: () => void }) {
  const ref = useModal(props.onClose);
  const id = useId();
  return (
    <div className="veil" onMouseDown={(event) => event.target === event.currentTarget && props.onClose()}>
      <div ref={ref} className="dialog" role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1}>
        <h2 id={id}>{props.title}</h2>
        <div className="muted">{props.children}</div>
        <div className="row" style={{ marginTop: 22, justifyContent: "flex-end" }}>
          <button className="btn quiet" onClick={props.onClose}>Cancel</button>
          <button className={`btn ${props.danger ? "danger" : ""}`} disabled={props.busy} onClick={props.onConfirm}>{props.action}</button>
        </div>
      </div>
    </div>
  );
}

export function Drawer({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const ref = useModal(onClose);
  return (
    <div className="veil" style={{ padding: 0 }} onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div ref={ref} className="drawer" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>{children}</div>
    </div>
  );
}
