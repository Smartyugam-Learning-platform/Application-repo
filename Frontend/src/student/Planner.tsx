import { Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { api } from "../lib/api";
import { dueLabel, todayIso } from "../lib/format";
import { useApi, useTitle } from "../lib/hooks";
import type { Task } from "../lib/types";
import { Empty, Head, Loading, Notice } from "../ui/ui";
import { useCatalog } from "./catalog";

export default function Planner() {
  useTitle("Planner");
  const tasks = useApi<Task[]>("/learning/scholar/tasks");
  const catalog = useCatalog();
  const blank = { title: "", subject: "", due_date: todayIso(), high_priority: false, is_exam: false };
  const [form, setForm] = useState(blank);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<unknown>) => {
    setError("");
    try {
      await work();
      return true;
    } catch (reason) {
      setError((reason as Error).message);
      return false;
    } finally {
      tasks.reload();
    }
  };
  const add = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    if (await run(() => api("/learning/scholar/tasks", { method: "POST", body: { ...form, title: form.title.trim(), subject: form.subject || null } }))) setForm({ ...blank, due_date: form.due_date });
    setBusy(false);
  };
  const toggle = (task: Task) => {
    tasks.setData((tasks.data ?? []).map((item) => (item.id === task.id ? { ...item, done: !item.done } : item)));
    return run(() => api(`/learning/scholar/tasks/${task.id}`, { method: "PATCH", body: { done: !task.done } }));
  };

  return (
    <>
      <Head title="Planner">Tasks due today become your goals on the home page.</Head>
      {error && <Notice tone="bad">{error}</Notice>}
      <div className="two">
        <Loading from={tasks}>
          {(items) => {
            const today = todayIso();
            const groups: [string, Task[]][] = [
              ["Overdue", items.filter((task) => !task.done && task.due_date < today)],
              ["Today", items.filter((task) => task.due_date === today)],
              ["Coming up", items.filter((task) => !task.done && task.due_date > today)],
              ["Done", items.filter((task) => task.done && task.due_date !== today).reverse().slice(0, 20)],
            ];
            if (!items.length) return <div className="panel"><Empty title="Plan your week"><p>Add your first task, such as “Revise Motion”.</p></Empty></div>;
            return (
              <div className="stack enter">
                {groups.filter(([, list]) => list.length).map(([name, list]) => (
                  <section key={name} className="panel">
                    <h2>{name}</h2>
                    <ul className="rows">
                      {list.map((task) => (
                        <li key={task.id} className="row spread" style={{ flexWrap: "nowrap" }}>
                          <label className="check">
                            <input type="checkbox" checked={task.done} onChange={() => toggle(task)} />
                            <span><span style={task.done ? { textDecoration: "line-through", color: "var(--muted)" } : { fontWeight: 500 }}>{task.title}</span><span className="small muted" style={{ display: "block" }}>{[task.subject, dueLabel(task.due_date)].filter(Boolean).join(" · ")}</span></span>
                          </label>
                          <span className="row gap-s" style={{ flexWrap: "nowrap" }}>
                            {task.is_exam && <span className="tag">Exam</span>}
                            {task.high_priority && !task.done && <span className="tag warn">Important</span>}
                            <button className="iconbtn" aria-label={`Delete ${task.title}`} onClick={() => run(() => api(`/learning/scholar/tasks/${task.id}`, { method: "DELETE" }))}><Trash2 size={18} aria-hidden /></button>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            );
          }}
        </Loading>
        <form className="panel stack" onSubmit={add}>
          <h2>Add a task</h2>
          <label className="field">What will you do?<input className="input" required maxLength={200} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
          <label className="field">Subject
            <select className="input" value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })}>
              <option value="">No subject</option>
              {catalog.data?.subjects.map((subject) => <option key={subject.key}>{subject.name}</option>)}
            </select>
          </label>
          <label className="field">Date<input className="input" type="date" required value={form.due_date} onChange={(event) => setForm({ ...form, due_date: event.target.value })} /></label>
          <label className="check"><input type="checkbox" checked={form.high_priority} onChange={(event) => setForm({ ...form, high_priority: event.target.checked })} /><span>Important</span></label>
          <label className="check"><input type="checkbox" checked={form.is_exam} onChange={(event) => setForm({ ...form, is_exam: event.target.checked })} /><span>This is an exam</span></label>
          <button className="btn" disabled={busy || !form.title.trim()}><Plus size={18} aria-hidden />Add task</button>
        </form>
      </div>
    </>
  );
}
