import { useState } from "react";
import { Link } from "react-router-dom";
import { gradeName, plural, shortDate } from "../lib/format";
import { useApi, useTitle } from "../lib/hooks";
import type { Overview as Data } from "../lib/types";
import { Count, Head, Loading, Meter } from "../ui/ui";

function DailyBars({ title, unit, series }: { title: string; unit: string; series: { day: string; value: number }[] }) {
  const max = Math.max(1, ...series.map((item) => item.value));
  const total = series.reduce((sum, item) => sum + item.value, 0);
  return (
    <section className="panel" aria-label={title}>
      <div className="row spread" style={{ marginBottom: 18 }}><h2>{title}</h2><strong style={{ fontSize: 22, fontVariantNumeric: "tabular-nums" }}>{total}</strong></div>
      <div className="bars">
        {series.map((item, index) => (
          <button key={item.day} aria-label={`${shortDate(item.day)}: ${plural(item.value, unit)}`}>
            <i style={{ height: `${(100 * item.value) / max}%`, animationDelay: `${index * 20}ms` }} />
            <span className="tip">{shortDate(item.day)}: {plural(item.value, unit)}</span>
          </button>
        ))}
      </div>
      <div className="axis"><span>{shortDate(series[0].day)}</span>{series.length > 1 && <span>{shortDate(series[series.length - 1].day)}</span>}</div>
    </section>
  );
}

export default function Overview() {
  useTitle("Overview");
  const [days, setDays] = useState(7);
  const overview = useApi<Data>(`/admin/overview?days=${days}`);
  const range = days === 1 ? "today" : `in the last ${days} days`;
  return (
    <>
      <Head title="Overview" actions={
        <div className="seg" role="group" aria-label="Date range">
          {[[1, "Today"], [7, "7 days"], [30, "30 days"]].map(([value, label]) => <button key={value} aria-pressed={days === value} onClick={() => setDays(Number(value))}>{label}</button>)}
        </div>
      }>Student activity and Class 9 content.</Head>
      <Loading from={overview} rows={4}>
        {(data) => (
          <>
            <dl className="stats">
              <div><dt>Students</dt><dd><Count value={data.total_students} /><small>{data.new_students} new {range}</small></dd></div>
              <div><dt>Active today</dt><dd><Count value={data.active_today} /><small>{data.active_range} {range}</small></dd></div>
              <div><dt>Chapters finished</dt><dd><Count value={data.lessons_completed} /><small>{range}</small></dd></div>
              <div><dt>Average score</dt><dd>{data.average_percent === null ? "—" : <><Count value={data.average_percent} />%</>}<small>{plural(data.tests_taken, "test")} {range}</small></dd></div>
              <div><dt>Tutor questions today</dt><dd><Count value={data.ai_requests_today} /><small>{plural(data.ai_quota_hits, "limit hit")} {range}</small></dd></div>
            </dl>
            <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 380px), 1fr))" }}>
              <DailyBars title="Chapters finished each day" unit="chapter" series={data.series.map((item) => ({ day: item.day, value: item.lessons }))} />
              <DailyBars title="Tests taken each day" unit="test" series={data.series.map((item) => ({ day: item.day, value: item.tests }))} />
            </div>
            <div className="two">
              <section className="panel">
                <h2>Students by class and board</h2>
                <div className="scroll">
                  <table className="tbl">
                    <thead><tr><th scope="col">Class</th><th scope="col">Board</th><th scope="col" className="n">Students</th></tr></thead>
                    <tbody>{data.groups.map((group, index) => <tr key={index}><th scope="row">{gradeName(group.grade_code)}</th><td>{group.board ?? "Not chosen"}</td><td className="n">{group.count}</td></tr>)}</tbody>
                  </table>
                </div>
              </section>
              <section className="panel stack">
                <h2>Class 9 chapters</h2>
                <p><strong style={{ fontSize: 22 }}>{data.content.reviewed}</strong> of {data.content.chapters} reviewed</p>
                <Meter value={data.content.reviewed} max={data.content.chapters} label="Chapters reviewed" />
                <p className="small muted">{data.content.hidden ? `${plural(data.content.hidden, "chapter")} hidden from students.` : "Every chapter is visible to students."}</p>
                <Link className="btn quiet" to="/admin/review">Review chapters</Link>
              </section>
            </div>
          </>
        )}
      </Loading>
    </>
  );
}
