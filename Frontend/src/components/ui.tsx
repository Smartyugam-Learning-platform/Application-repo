import { useEffect, useRef, type ReactNode } from "react";
import { Link } from "react-router-dom";
export function I({ n, size }: { n: string; size?: number }) {
  return (
    <i aria-hidden="true" style={{ fontSize: size }} className={"bi bi-" + n} />
  );
}
export function Brand() {
  return (
    <Link to="/" className="brand" aria-label="LearnPlay AI home">
      <span className="bookmark-logo" aria-hidden="true">
        <b />
        <b />
      </span>
      LearnPlay <span>AI</span>
    </Link>
  );
}
export function Btn({
  to,
  children,
  secondary = false,
}: {
  to: string;
  children: ReactNode;
  secondary?: boolean;
}) {
  return (
    <Link className={"btn " + (secondary ? "secondary" : "")} to={to}>
      {children}
    </Link>
  );
}
export function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current,
      prev = document.activeElement as HTMLElement;
    d?.showModal();
    return () => {
      d?.close();
      prev?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialog-body">
        <div className="row spread">
          <h2>{title}</h2>
          <button aria-label="Close dialog" className="icon" onClick={close}>
            <I n="x-lg" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Meter({ value, label }: { value: number; label: string }) {
  return (
    <div className="meter">
      <div className="row spread">
        <span>{label}</span>
        <b>{Math.round(value)}%</b>
      </div>
      <progress value={value} max="100" aria-label={label} />
    </div>
  );
}
export function Panel({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  return (
    <section className="panel">
      {title && <h2>{title}</h2>}
      {children}
    </section>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}
export function DictSelect({
  label,
  value,
  items,
  change,
}: {
  label: string;
  value: string;
  items: readonly string[];
  change: (v: string) => void;
}) {
  return (
    <label>
      {label}
      <select
        aria-label={label}
        value={value}
        onChange={(e) => change(e.target.value)}
      >
        {items.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  );
}
export function Toggle({
  label,
  checked,
  change,
}: {
  label: string;
  checked: boolean;
  change: (v: boolean) => void;
}) {
  return (
    <label className="switchrow">
      <span>{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => change(e.target.checked)}
      />
    </label>
  );
}
