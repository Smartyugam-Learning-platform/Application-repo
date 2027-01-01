import { ArrowRight, FlaskConical, Flame } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { LabCard } from "../labs/LabCard";
import { ACTIVITIES, labFor } from "../labs/activities";
import { GOALS, LABS } from "../labs/registry";
import { useResults } from "../labs/results";
import { api } from "../lib/api";
import { plural, SYLLABUS, todayIso } from "../lib/format";
import { useApi, useTitle } from "../lib/hooks";
import type { Analytics, Exam, StudyState, Task } from "../lib/types";
import { SubjectArt } from "../ui/SubjectArt";
import { Count, Head, Loading, Meter, Notice, Picker } from "../ui/ui";
import { useChapter, WithCatalog } from "./catalog";
import { ChapterRow, measure, nextIn, rememberedSubject, rememberSubject } from "./plan";
import { Trail } from "./Trail";

export default function Home() {
  useTitle("Home");
  const { profile } = useAuth();
  const state = useApi<StudyState>("/learning/scholar/state");
  const tasks = useApi<Task[]>("/learning/scholar/tasks");
  const active = useApi<Exam | null>("/learning/scholar/exams/active");
  const analytics = useApi<Analytics>("/learning/scholar/analytics");
  const results = useResults();
  const [picked, setPicked] = useState(rememberedSubject);
  const resume = useChapter(state.data?.last_chapter_key);
  const today = (tasks.data ?? []).filter((task) => task.due_date === todayIso());

  const toggle = async (task: Task) => {
    tasks.setData((tasks.data ?? []).map((item) => (item.id === task.id ? { ...item, done: !item.done } : item)));
    await api(`/learning/scholar/tasks/${task.id}`, { method: "PATCH", body: { done: !task.done } }).catch(() => undefined);
    tasks.reload();
    state.reload();
  };

  return (
    <>
      <Head title={`Hello, ${profile?.nickname ?? "student"}`} actions={Boolean(state.data?.streak_days) && <span className="tag gold"><Flame size={15} aria-hidden />{plural(state.data!.streak_days, "day")} in a row</span>}>
        {SYLLABUS}
      </Head>
      {active.data && (
        <Notice tone="warn">
          <span>Your {active.data.subject_name} mock test is still running.</span>
          <Link className="btn small" to={`/test/${active.data.id}`}>Resume test</Link>
        </Notice>
      )}
      <WithCatalog>
        {(catalog) => {
          const last = resume?.subject ?? catalog.subjects.find((item) => item.chapters.some((chapter) => chapter.key === LABS[0].chapter)) ?? catalog.subjects[0];
          const subject = catalog.subjects.find((item) => item.key === picked) ?? last;
          const chapter = nextIn(subject, state.data);
          const page = state.data?.reading[chapter.key] ?? chapter.page_start;
          const started = Boolean(state.data?.reading[chapter.key]);
          const lab = labFor(chapter.key);
          const sum = measure(subject, state.data, results);
          const score = analytics.data?.subjects.find((item) => item.name === subject.name)?.average_percent ?? null;
          const from = Math.max(0, Math.min(subject.chapters.indexOf(chapter) - 1, subject.chapters.length - 5));
          const mine = ACTIVITIES.filter((item) => item.subject === subject.key && item !== lab);
          const open = mine.filter((item) => (results[item.id] ?? []).length < GOALS);
          const suggested = [...open, ...mine.filter((item) => !open.includes(item))].slice(0, 3);
          return (
            <>
              <Picker label="Show my progress in" value={subject.key} options={catalog.subjects.map((item) => [item.key, item.name])} onPick={(key) => { setPicked(key); rememberSubject(key); }} />
              <section key={subject.key} className="hero" aria-label={subject.name}>
                <div className="copy">
                  <span>{started ? "Continue" : sum.finished || sum.read ? "Next in" : "Start with"} {subject.name}</span>
                  <h2>{chapter.title}</h2>
                  <span>Chapter {chapter.number} · {started ? `page ${page} of ${chapter.page_end}` : `pages ${chapter.page_start}–${chapter.page_end}`}</span>
                  <div className="row">
                    <Link className="btn amber" to={`/lesson/${chapter.key}${started ? `?page=${page}` : ""}`}>{started ? "Continue reading" : "Open chapter"}<ArrowRight className="go" size={18} aria-hidden /></Link>
                    {lab && <Link className="btn glass" to={`/explore/${lab.id}`}><FlaskConical size={18} aria-hidden />{lab.title}</Link>}
                  </div>
                </div>
                <Trail chapters={subject.chapters} current={chapter} state={state.data} />
              </section>
              <section key={`${subject.key}-plan`} className="panel enter" aria-labelledby="plan">
                <div className="row spread"><h2 id="plan">My {subject.name} plan</h2><Link className="link small" to={`/subjects/${subject.key}`}>See all {plural(sum.chapters, "chapter")}</Link></div>
                <div className="done-bar"><Meter value={sum.finished} max={sum.chapters} label={`${subject.name} chapters finished`} /><strong><Count value={Math.round((100 * sum.finished) / sum.chapters)} />% complete</strong></div>
                <dl className="sums">
                  <div><dt>Chapters finished</dt><dd><Count value={sum.finished} /><small>of {sum.chapters}</small></dd></div>
                  <div><dt>Pages read</dt><dd><Count value={sum.read} /><small>of {sum.pages}</small></dd></div>
                  <div><dt>Pages left</dt><dd><Count value={sum.pages - sum.read} /></dd></div>
                  {sum.challenges > 0 && <div><dt>Challenges solved</dt><dd><Count value={sum.solved} /><small>of {sum.challenges}</small></dd></div>}
                  <div><dt>Test average</dt><dd>{score === null ? <span className="none">No tests yet</span> : <><Count value={score} />%</>}</dd></div>
                </dl>
                <ul className="path">{subject.chapters.slice(from, from + 5).map((item, index) => <ChapterRow key={item.key} chapter={item} index={index} now={item === chapter} state={state.data} />)}</ul>
              </section>
              <section className="stack" aria-labelledby="try">
                <div className="row spread"><h2 id="try">Try it yourself in {subject.name}</h2><Link className="link small" to={`/explore?subject=${subject.key}`}>See all {mine.length + Number(Boolean(lab))}</Link></div>
                <div className="grid swipe">{suggested.map((item) => <LabCard key={item.id} lab={item} />)}</div>
              </section>
              <section className="stack" aria-labelledby="subjects">
                <h2 id="subjects">All subjects</h2>
                <div className="grid covers">
                  {catalog.subjects.map((item) => {
                    const all = measure(item, state.data, results);
                    return (
                      <Link key={item.key} className="panel subject" to={`/subjects/${item.key}`}>
                        <span className="cover" data-s={item.key}><SubjectArt subject={item.key} /></span>
                        <span className="text"><strong>{item.name}</strong><span className="small muted">{all.finished} of {plural(all.chapters, "chapter")} finished<br />{all.read} of {all.pages} pages read</span></span>
                        <Meter value={all.read} max={all.pages} label={`${item.name} pages read`} />
                      </Link>
                    );
                  })}
                </div>
              </section>
              <div className="two">
                <Loading from={state} rows={1}>
                  {(data) => (
                    <dl className="stats" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
                      <div><dt>Chapters finished</dt><dd><Count value={data.completed_chapters} /><small>of {data.total_chapters}</small></dd></div>
                      <div><dt>Goals done today</dt><dd><Count value={data.goals_done} /><small>of {data.goals_total}</small></dd></div>
                      <div><dt>Study streak</dt><dd><Count value={data.streak_days} /><small>{data.streak_days === 1 ? "day" : "days"}</small></dd></div>
                      <div><dt>Tutor questions left</dt><dd><Count value={data.tutor_remaining} /><small>resets at midnight</small></dd></div>
                    </dl>
                  )}
                </Loading>
                <section className="panel" aria-labelledby="goals">
                  <div className="row spread"><h2 id="goals">Today’s goals</h2><Link className="link small" to="/planner">Planner</Link></div>
                  {today.length ? (
                    <ul className="rows" style={{ marginTop: 8 }}>
                      {today.map((task) => (
                        <li key={task.id}>
                          <label className="check">
                            <input type="checkbox" checked={task.done} onChange={() => toggle(task)} />
                            <span style={task.done ? { textDecoration: "line-through", color: "var(--muted)" } : undefined}>{task.title}{task.subject && <span className="small muted" style={{ display: "block" }}>{task.subject}</span>}</span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="muted" style={{ marginTop: 8 }}>{tasks.loading ? "Loading…" : "Nothing planned for today. Add a task in the planner."}</p>
                  )}
                </section>
              </div>
            </>
          );
        }}
      </WithCatalog>
    </>
  );
}
