import { ArrowLeft, BookOpen } from "lucide-react";
import { Suspense } from "react";
import { Link, Navigate, useParams, useSearchParams } from "react-router-dom";
import { PHONE, useMedia, useTitle } from "../lib/hooks";
import { LabId } from "../labs/kit";
import { LabCard } from "../labs/LabCard";
import { ACTIVITIES, isSimulation } from "../labs/activities";
import { GOALS, type Lab } from "../labs/registry";
import { useResults } from "../labs/results";
import { Head, Meter, Picker, Skeleton } from "../ui/ui";
import { useCatalog, useChapter } from "./catalog";

export function LabView({ lab }: { lab: Lab }) {
  return <Suspense fallback={<Skeleton rows={1} height={420} />}><LabId.Provider value={lab.id}><lab.View key={lab.id} /></LabId.Provider></Suspense>;
}

export function LabPage() {
  const { lab: id } = useParams();
  const lab = ACTIVITIES.find((item) => item.id === id);
  const found = useChapter(lab?.chapter);
  useTitle(lab?.title ?? "Explore");
  if (!lab) return <Navigate to="/explore" replace />;
  const next = ACTIVITIES[(ACTIVITIES.indexOf(lab) + 1) % ACTIVITIES.length];
  return (
    <>
      <Head title={lab.title} actions={found && <Link className="btn quiet" to={`/lesson/${lab.chapter}`}><BookOpen size={18} aria-hidden />Read the chapter</Link>}>{lab.question}{found && <><br />{found.subject.name}, chapter {found.chapter.number}: {found.chapter.title}</>}</Head>
      <LabView lab={lab} />
      {lab.life && <section className="panel"><h2>Where you meet this</h2><p style={{ marginTop: 6, maxWidth: "70ch" }}>{lab.life}</p></section>}
      <div className="row spread ends"><Link className="btn quiet" to="/explore"><ArrowLeft size={18} aria-hidden />All activities</Link><Link className="btn" to={`/explore/${next.id}`}>Next: {next.title}</Link></div>
    </>
  );
}

export default function Explore() {
  useTitle("Explore");
  const [params, setParams] = useSearchParams();
  const results = useResults();
  const subjects = useCatalog().data?.subjects ?? [];
  const picked = params.get("subject") ?? "all";
  // A phone shows a few of each subject first, because 78 cards are a long way to scroll.
  const few = useMedia(PHONE) && picked === "all";
  const pick = (key: string) => setParams(key === "all" ? {} : { subject: key }, { replace: true });
  const fits = (lab: Lab) => (picked === "models" ? isSimulation(lab) : picked === "all" || lab.subject === picked);
  const shown = ACTIVITIES.filter(fits);
  const solved = shown.reduce((total, lab) => total + (results[lab.id]?.length ?? 0), 0);
  const groups = picked === "models" ? [{ key: "models", name: "Simulations" }] : subjects.filter((item) => picked === "all" || item.key === picked);
  return (
    <>
      <Head title="Explore">Every chapter has something to try. Change it, sort it, or match it, then read why in your textbook.</Head>
      <Picker label="Show" value={picked} options={[["all", "All"], ["models", "Simulations"], ...subjects.map((item) => [item.key, item.name] as const)]} onPick={pick} />
      <div className="done-bar"><Meter value={solved} max={shown.length * GOALS} label="Challenges solved" /><strong>{solved} of {shown.length * GOALS} challenges solved</strong></div>
      {groups.map((group) => {
        const labs = shown.filter((lab) => picked === "models" || lab.subject === group.key);
        return (
          <section key={group.key} className="stack" aria-labelledby={`g-${group.key}`}>
            <h2 id={`g-${group.key}`}>{group.name} <span className="muted small">{labs.length} to try</span></h2>
            <div className="grid tight">{(few ? labs.slice(0, 3) : labs).map((lab) => <LabCard key={lab.id} lab={lab} />)}</div>
            {few && labs.length > 3 && <button className="btn quiet" onClick={() => { pick(group.key); window.scrollTo(0, 0); }}>See all {labs.length} in {group.name}</button>}
          </section>
        );
      })}
    </>
  );
}
