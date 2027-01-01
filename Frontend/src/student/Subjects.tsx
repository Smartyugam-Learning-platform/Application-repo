import { useNavigate, useParams } from "react-router-dom";
import { useResults } from "../labs/results";
import { plural } from "../lib/format";
import { useApi, useTitle } from "../lib/hooks";
import type { Chapter, StudyState } from "../lib/types";
import { SubjectArt } from "../ui/SubjectArt";
import { Head, Meter, Picker } from "../ui/ui";
import { WithCatalog } from "./catalog";
import { ChapterRow, measure, nextIn } from "./plan";

export default function Subjects() {
  const { subject: key } = useParams();
  const navigate = useNavigate();
  const state = useApi<StudyState>("/learning/scholar/state").data;
  const results = useResults();
  useTitle("Subjects");
  return (
    <>
      <Head title="Subjects">Chapters are in the same order as your textbook.</Head>
      <WithCatalog>
        {(catalog) => {
          const subject = catalog.subjects.find((item) => item.key === key) ?? catalog.subjects[0];
          const groups = new Map<string, Chapter[]>();
          subject.chapters.forEach((chapter) => {
            const name = chapter.section ?? chapter.branch ?? "";
            groups.set(name, [...(groups.get(name) ?? []), chapter]);
          });
          const sum = measure(subject, state, results);
          const now = nextIn(subject, state).key;
          return (
            <>
              <Picker label="Subject" value={subject.key} options={catalog.subjects.map((item) => [item.key, item.name])} onPick={(key) => navigate(`/subjects/${key}`, { replace: true })} />
              <section key={subject.key} className="cover banner" data-s={subject.key}>
                <div><h2>{subject.name}</h2><span>{sum.finished} of {plural(sum.chapters, "chapter")} finished · {sum.read} of {sum.pages} pages read</span><Meter value={sum.read} max={sum.pages} label={`${subject.name} pages read`} /></div>
                <SubjectArt subject={subject.key} />
              </section>
              {[...groups].map(([name, chapters]) => (
                <section key={subject.key + name} className="panel">
                  <div className="row spread" style={{ marginBottom: 12 }}><h2>{name || "All chapters"}</h2><span className="small muted">{plural(chapters.length, "chapter")}</span></div>
                  <ul className="path">{chapters.map((chapter, index) => <ChapterRow key={chapter.key} chapter={chapter} index={index} now={chapter.key === now} state={state} />)}</ul>
                </section>
              ))}
            </>
          );
        }}
      </WithCatalog>
    </>
  );
}
