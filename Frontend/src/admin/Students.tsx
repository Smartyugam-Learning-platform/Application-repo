import { Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { dateTime, gradeName, plural, shortDate } from "../lib/format";
import { useApi, useTitle } from "../lib/hooks";
import type { StudentDetail, StudentRow } from "../lib/types";
import { Drawer, Empty, Head, Loading } from "../ui/ui";

const PAGE = 25;

function Detail({ id, onClose }: { id: string; onClose: () => void }) {
  const student = useApi<StudentDetail>(`/admin/students/${id}`);
  return (
    <Drawer label="Student details" onClose={onClose}>
      <div className="row spread" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
        <div><h2 style={{ fontSize: 24 }}>{student.data?.name ?? "Student"}</h2><p className="muted" style={{ overflowWrap: "anywhere" }}>{student.data?.email}</p></div>
        <button className="iconbtn" aria-label="Close" onClick={onClose}><X size={20} aria-hidden /></button>
      </div>
      <Loading from={student}>
        {(data) => (
          <>
            <p>{gradeName(data.grade_code)}{data.board && ` · ${data.board}`}{data.school && ` · ${data.school}`}</p>
            <dl className="stats">
              <div><dt>Chapters</dt><dd>{data.lessons_completed}</dd></div>
              <div><dt>Tests</dt><dd>{data.tests_taken}<small>{data.average_percent === null ? "no score yet" : `${data.average_percent}% average`}</small></dd></div>
              <div><dt>Tutor</dt><dd>{data.ai_total}<small>{data.ai_today} today</small></dd></div>
            </dl>
            <table className="tbl"><tbody>
              <tr><th scope="row">Joined</th><td>{dateTime(data.created_at)}</td></tr>
              <tr><th scope="row">Last sign-in</th><td>{dateTime(data.last_login_at)}</td></tr>
              <tr><th scope="row">Last sign-out</th><td>{dateTime(data.last_logout_at)}</td></tr>
              <tr><th scope="row">Last active</th><td>{dateTime(data.last_active_at)}</td></tr>
            </tbody></table>
            <section><h3>Finished chapters</h3>{data.completed.length ? <ul className="rows">{data.completed.map((item) => <li key={item.subject + item.title} className="row spread"><span>{item.title}<span className="small muted" style={{ display: "block" }}>{item.subject}</span></span><span className="small muted">{shortDate(item.completed_at)}</span></li>)}</ul> : <p className="muted">None yet.</p>}</section>
            <section><h3>Tests</h3>{data.exams.length ? <ul className="rows">{data.exams.map((item) => <li key={item.id} className="row spread"><span>{item.title}<span className="small muted" style={{ display: "block" }}>{dateTime(item.started_at)}{item.status === "timed_out" && " · time ran out"}</span></span><strong>{item.status === "active" ? "In progress" : `${item.score}/${item.total}`}</strong></li>)}</ul> : <p className="muted">None yet.</p>}</section>
            <p className="small muted">Notes are private and are not shown here.</p>
          </>
        )}
      </Loading>
    </Drawer>
  );
}

export default function Students() {
  useTitle("Students");
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [active, setActive] = useState("");
  const [offset, setOffset] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => { setQ(text.trim()); setOffset(0); }, 300);
    return () => clearTimeout(timer);
  }, [text]);
  const query = new URLSearchParams({ limit: String(PAGE), offset: String(offset), ...(q && { q }), ...(active && { active_within_days: active }) });
  const students = useApi<{ total: number; items: StudentRow[] }>(`/admin/students?${query}`);
  return (
    <>
      <Head title="Students">{students.data ? plural(students.data.total, "student") : "Loading…"}</Head>
      <div className="row" role="search">
        <label style={{ flex: "1 1 260px", position: "relative" }}><span className="sr">Search students</span><Search size={18} aria-hidden style={{ position: "absolute", left: 12, top: 13, color: "var(--muted)" }} /><input className="input" type="search" style={{ paddingLeft: 38 }} placeholder="Search by name or email" value={text} onChange={(event) => setText(event.target.value)} /></label>
        <label style={{ flex: "0 1 200px" }}><span className="sr">Activity</span><select className="input" value={active} onChange={(event) => { setActive(event.target.value); setOffset(0); }}><option value="">Any activity</option><option value="1">Active in 1 day</option><option value="7">Active in 7 days</option><option value="30">Active in 30 days</option></select></label>
      </div>
      <section className="panel" style={{ paddingBlock: 12 }}>
        <Loading from={students}>
          {(data) => data.items.length ? (
            <div className="scroll">
              <table className="tbl">
                <thead><tr><th scope="col">Student</th><th scope="col">Class</th><th scope="col">Last sign-in</th><th scope="col">Last sign-out</th><th scope="col">Last active</th><th scope="col" className="n">Chapters</th><th scope="col" className="n">Tests</th><th scope="col" className="n">Average</th><th scope="col" className="n">Tutor today / all</th></tr></thead>
                <tbody>
                  {data.items.map((row) => (
                    <tr key={row.id}>
                      <th scope="row"><button className="link" style={{ textAlign: "left" }} onClick={() => setOpen(row.id)}>{row.name ?? row.email ?? "Unnamed"}</button><span className="small muted" style={{ display: "block", fontWeight: 400 }}>{row.name && row.email}</span></th>
                      <td style={{ whiteSpace: "nowrap" }}>{gradeName(row.grade_code)}<span className="small muted" style={{ display: "block" }}>{row.board}</span></td>
                      {[row.last_login_at, row.last_logout_at, row.last_active_at].map((value, index) => <td key={index} style={{ whiteSpace: "nowrap" }}>{dateTime(value)}</td>)}
                      <td className="n">{row.lessons_completed}</td><td className="n">{row.tests_taken}</td><td className="n">{row.average_percent === null ? "—" : `${row.average_percent}%`}</td><td className="n">{row.ai_today} / {row.ai_total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <Empty title="No students found"><p>Try a different search or filter.</p></Empty>}
        </Loading>
      </section>
      {(students.data?.total ?? 0) > PAGE && (
        <div className="row spread"><button className="btn quiet" disabled={!offset} onClick={() => setOffset(offset - PAGE)}>Previous</button><span className="small muted">{offset + 1}–{Math.min(offset + PAGE, students.data!.total)} of {students.data!.total}</span><button className="btn quiet" disabled={offset + PAGE >= students.data!.total} onClick={() => setOffset(offset + PAGE)}>Next</button></div>
      )}
      {open && <Detail id={open} onClose={() => setOpen(null)} />}
    </>
  );
}
