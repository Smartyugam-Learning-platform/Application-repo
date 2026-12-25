import { CastleLink, useParts } from "./Castle";
import { useMine, useLesson } from "../store/local";
import type { World } from "../data/catalog";
import { Btn, Panel, Meter } from "../components/ui";
export function Progress({ w }: { w: World; page: "progress" }) {
  const [done] = useMine<string[]>("completed", []);
  const { id, topics, ids } = useLesson(w);
  const { earned: parts } = useParts();
  return (
    <section className="stack">
      <div className="kicker">LITTLE EXPLORERS</div>
      <h1>My learning progress</h1>
      <div className="metric-grid">
        {[
          ["Lessons", done.length],
          ["Subjects explored", new Set(done.map((k) => k.split("-")[0])).size],
          ["Castle parts earned", parts],
        ].map(([n, v]) => (
          <div className="metric" key={n}>
            <small>{n}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <Panel title="Learning pathway">
        {ids.map((i) => (
          <Meter
            key={i}
            label={topics[i].place}
            value={
              (done.filter((k) => k.startsWith(i + "-")).length /
                topics[i].chapters.length) *
              100
            }
          />
        ))}
      </Panel>
      <Panel title="Next lesson">
        <p>
          {topics[id].chapters.find((_, i) => !done.includes(id + "-" + i)) ||
            "Revisit your favourite topic"}
        </p>
        <Btn to="/explorers/map">Open chapter journey</Btn>
      </Panel>
      <CastleLink w={w} />
    </section>
  );
}
