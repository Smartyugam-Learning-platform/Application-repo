import { Link } from "react-router-dom";
import { plural } from "../lib/format";
import { useApi, useTitle } from "../lib/hooks";
import type { Analytics } from "../lib/types";
import { Count, Head, Loading, Meter } from "../ui/ui";
import { TestHistory } from "./Practice";

export default function Progress() {
  useTitle("Progress");
  const analytics = useApi<Analytics>("/learning/scholar/analytics");
  return (
    <>
      <Head title="Progress">Your chapters, test scores, and what to revise next.</Head>
      <Loading from={analytics} rows={4}>
        {(data) => (
          <>
            <dl className="stats">
              <div><dt>Chapters finished</dt><dd><Count value={data.completed_chapters} /><small>of {data.total_chapters}</small></dd></div>
              <div><dt>Average score</dt><dd>{data.average_percent === null ? "—" : <><Count value={data.average_percent} />%</>}<small>{plural(data.tests_taken, "test")}</small></dd></div>
              <div><dt>Study streak</dt><dd><Count value={data.streak_days} /><small>{data.streak_days === 1 ? "day" : "days"}</small></dd></div>
            </dl>
            <div className="two">
              <section className="panel">
                <h2>By subject</h2>
                <ul className="rows">
                  {data.subjects.map((subject) => (
                    <li key={subject.name} style={{ display: "grid", gap: 8 }}>
                      <div className="row spread"><strong style={{ fontWeight: 600 }}>{subject.name}</strong><span className="small muted">{subject.completed} of {plural(subject.total, "chapter")}{subject.average_percent !== null && ` · ${subject.average_percent}% in tests`}</span></div>
                      <Meter value={subject.completed} max={subject.total} label={`${subject.name} chapters finished`} />
                    </li>
                  ))}
                </ul>
              </section>
              <section className="panel">
                <h2>Revise these</h2>
                {data.weak_topics.length ? (
                  <ul className="rows">
                    {data.weak_topics.map((topic) => (
                      <li key={topic.chapter_key} style={{ display: "grid", gap: 6 }}>
                        <strong style={{ fontWeight: 600 }}>{topic.chapter_title}</strong>
                        <span className="small muted">{topic.subject} · {topic.correct} of {topic.total} correct</span>
                        <span className="row small"><Link className="link" to={`/lesson/${topic.chapter_key}`}>Read again</Link><Link className="link" to={`/practice?chapter=${topic.chapter_key}`}>Practise</Link></span>
                      </li>
                    ))}
                  </ul>
                ) : <p className="muted" style={{ marginTop: 8 }}>{data.tests_taken ? "No weak chapters right now." : "Take a test and your weak chapters will show here."}</p>}
              </section>
            </div>
            <section className="panel stack"><h2>Test history</h2><TestHistory items={data.history} /></section>
          </>
        )}
      </Loading>
    </>
  );
}
