import { ArrowRight } from "lucide-react";
import { Suspense } from "react";
import { Link } from "react-router-dom";
import { useTitle } from "./lib/hooks";
import { LABS } from "./labs/registry";
import { Brand } from "./ui/Brand";
import { SubjectArt } from "./ui/SubjectArt";
import { Skeleton } from "./ui/ui";

const SUBJECTS = [["science", "Science"], ["maths", "Mathematics"], ["social", "Social Science"], ["tamil", "Tamil"], ["english", "English"]];
const Demo = LABS.find((lab) => lab.id === "light")!.View;

export default function Landing() {
  useTitle("");
  return (
    <div className="land">
      <header className="top">
        <Brand size={36} draw />
        <nav className="row gap-s" aria-label="Account"><Link className="btn quiet" to="/login">Sign in</Link><Link className="btn wide-only" to="/signup">Create account</Link></nav>
      </header>
      <main>
        <section className="opening">
          <div className="enter">
            <h1>Learn it by <em>doing</em> it.</h1>
            <p className="say">Smartyugam.Ai turns Class 9 lessons into things you can move, build and test. Try one now: drag the lamp.</p>
            <div className="row"><Link className="btn" to="/signup">Start learning<ArrowRight className="go" size={18} aria-hidden /></Link></div>
          </div>
          <Suspense fallback={<Skeleton rows={1} height={480} />}><Demo /></Suspense>
        </section>
        <section className="band">
          <h2>How a lesson works</h2>
          <ol className="steps" style={{ margin: 0, padding: 0, listStyle: "none" }}>
            <li><strong>Try it</strong><span className="muted">Drive a car, wire a circuit or build an atom, and see what changes.</span></li>
            <li><strong>Read why</strong><span className="muted">Open the same chapter in your Tamil Nadu textbook and ask the tutor about it.</span></li>
            <li><strong>Check yourself</strong><span className="muted">Answer the chapter’s questions and see what to go over again.</span></li>
          </ol>
        </section>
        <section className="band">
          <h2>All five Class 9 subjects</h2>
          <div className="five">{SUBJECTS.map(([key, name]) => <div key={key} className="cover" data-s={key}><SubjectArt subject={key} /><span>{name}</span></div>)}</div>
        </section>
        <section className="ending"><h2>Your first experiment is ready.</h2><Link className="btn amber" to="/signup">Create account<ArrowRight className="go" size={18} aria-hidden /></Link></section>
      </main>
    </div>
  );
}
