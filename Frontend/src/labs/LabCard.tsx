import { Link } from "react-router-dom";
import { GOALS, type Lab } from "./registry";
import { useResults } from "./results";

export function LabCard({ lab }: { lab: Lab }) {
  const done = (useResults()[lab.id] ?? []).length;
  return (
    <Link className="panel labcard" to={`/explore/${lab.id}`}>
      <span className="art">{lab.art}</span>
      <span className="body">
        <strong>{lab.title}</strong>
        <span className="muted">{lab.question}</span>
        <span className="row gap-s small muted" style={{ marginTop: 6 }}><span className="dots" aria-hidden>{Array.from({ length: GOALS }, (_, index) => <i key={index} className={index < done ? "on" : ""} />)}</span>{done} of {GOALS} challenges done</span>
      </span>
    </Link>
  );
}
