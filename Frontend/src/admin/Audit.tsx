import { useState } from "react";
import { dateTime, plural } from "../lib/format";
import { useApi, useTitle } from "../lib/hooks";
import type { AuditPage } from "../lib/types";
import { Empty, Head, Loading } from "../ui/ui";

const NAMES: Record<string, string> = {
  "chapter.publish": "Published chapter", "chapter.unpublish": "Hid chapter", "chapter.review": "Marked as reviewed", "chapter.unreview": "Marked as not reviewed",
  "syllabus.create": "Created syllabus", "syllabus.update": "Updated syllabus", "syllabus.delete": "Deleted syllabus", "document.upload": "Uploaded document", "document.delete": "Deleted document",
};
const PAGE = 50;
const show = (value: Record<string, unknown> | null) => value ? Object.entries(value).map(([name, item]) => `${name}: ${typeof item === "boolean" ? (item ? "yes" : "no") : String(item)}`).join(", ") : "—";

export default function Audit() {
  useTitle("Audit log");
  const [action, setAction] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [offset, setOffset] = useState(0);
  const query = new URLSearchParams({ limit: String(PAGE), offset: String(offset), ...(action && { action }), ...(from && { from }), ...(to && { to }) });
  const logs = useApi<AuditPage>(`/admin/audit-logs?${query}`);
  const set = (apply: (value: string) => void) => (event: { target: { value: string } }) => { apply(event.target.value); setOffset(0); };
  return (
    <>
      <Head title="Audit log">{logs.data ? plural(logs.data.total, "change") : "Every change made by an admin."}</Head>
      <div className="row" style={{ alignItems: "flex-end" }}>
        <label className="field" style={{ flex: "0 1 240px" }}>Action<select className="input" value={action} onChange={set(setAction)}><option value="">All actions</option>{logs.data?.actions.map((item) => <option key={item} value={item}>{NAMES[item] ?? item}</option>)}</select></label>
        <label className="field">From<input className="input" type="date" value={from} max={to || undefined} onChange={set(setFrom)} /></label>
        <label className="field">To<input className="input" type="date" value={to} min={from || undefined} onChange={set(setTo)} /></label>
      </div>
      <section className="panel" style={{ paddingBlock: 12 }}>
        <Loading from={logs}>
          {(data) => data.items.length ? (
            <div className="scroll"><table className="tbl">
              <thead><tr><th scope="col">Time</th><th scope="col">Admin</th><th scope="col">Action</th><th scope="col">Item</th><th scope="col">Before</th><th scope="col">After</th></tr></thead>
              <tbody>{data.items.map((item) => <tr key={item.id}><td style={{ whiteSpace: "nowrap" }}>{dateTime(item.created_at)}</td><td>{item.admin_email ?? "Removed account"}</td><th scope="row">{NAMES[item.action] ?? item.action}</th><td>{item.target_label}</td><td className="muted">{show(item.before)}</td><td>{show(item.after)}</td></tr>)}</tbody>
            </table></div>
          ) : <Empty title="No changes found"><p>Changes you make to content will show here.</p></Empty>}
        </Loading>
      </section>
      {(logs.data?.total ?? 0) > PAGE && <div className="row spread"><button className="btn quiet" disabled={!offset} onClick={() => setOffset(offset - PAGE)}>Newer</button><button className="btn quiet" disabled={offset + PAGE >= logs.data!.total} onClick={() => setOffset(offset + PAGE)}>Older</button></div>}
    </>
  );
}
