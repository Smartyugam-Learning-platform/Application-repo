import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { PHONE, useMedia } from "../lib/hooks";
import type { Chapter, StudyState } from "../lib/types";
import { openAt } from "./plan";

// Up to seven chapters sit on a winding path, like the nodes in the logo. Longer books wind in rows.
const LOGO: [number, number][] = [[40, 196], [128, 120], [226, 190], [318, 104], [226, 34], [404, 34], [470, 132]];

interface Layout { stops: [number, number][]; size: number; width: number; height: number; parts: { name: string; y: number }[] }

/** On a phone the numbers are big enough to tap. They go in short rows that turn at each end. */
function phoneLayout(chapters: Chapter[]): Layout {
  const count = chapters.length;
  if (count <= LOGO.length) return { stops: LOGO.slice(0, count).map(([x, y]) => [x * 0.545 + 4, y * 0.85 - 3]), size: 20, width: 300, height: 188, parts: [] };
  const across = count > 10 ? 6 : 5;
  const sections = [...new Set(chapters.map((chapter) => chapter.section))];
  const group = (name: string | null) => chapters.filter((chapter) => chapter.section === name);
  const parts: Layout["parts"] = [];
  const first = new Map<string | null, number>();
  let y = 24;
  for (const name of sections) {
    if (sections.length > 1) {
      parts.push({ name: name ?? "", y: y - 6 });
      y += 27;
    }
    first.set(name, y);
    y += Math.ceil(group(name).length / across) * 48 + 7;
  }
  return {
    size: 20,
    width: 300,
    height: y - 31,
    parts,
    stops: chapters.map((chapter) => {
      const index = group(chapter.section).indexOf(chapter);
      const row = Math.floor(index / across);
      const column = row % 2 ? across - 1 - (index % across) : index % across;
      return [25 + (column * 250) / (across - 1), first.get(chapter.section)! + row * 48];
    }),
  };
}

function layout(chapters: Chapter[]): Layout {
  const count = chapters.length;
  const sections = [...new Set(chapters.map((chapter) => chapter.section))];
  if (sections.length > 1) {
    // Social Science numbers start again in History, Geography, Civics, and Economics, so each has its own row.
    const longest = Math.max(...sections.map((name) => chapters.filter((chapter) => chapter.section === name).length));
    const row = (name: string | null) => 54 + sections.indexOf(name) * 78;
    return {
      size: 19,
      width: 520,
      height: 54 + (sections.length - 1) * 78 + 26,
      parts: sections.map((name) => ({ name: name ?? "", y: row(name) - 31 })),
      stops: chapters.map((chapter) => [24 + (chapters.filter((item) => item.section === chapter.section).indexOf(chapter) * 472) / (longest - 1), row(chapter.section)]),
    };
  }
  if (count <= LOGO.length) return { stops: LOGO.slice(0, count), size: 23, width: 520, height: 236, parts: [] };
  const rows = count <= 10 ? 2 : count <= 18 ? 3 : 4;
  const across = Math.ceil(count / rows);
  const sway = rows === 2 ? 15 : 0;
  return {
    size: rows === 2 ? 24 : rows === 3 ? 21 : 19,
    width: 520,
    height: 236,
    parts: [],
    stops: chapters.map((_, index) => {
      const row = Math.floor(index / across);
      const column = row % 2 ? across - 1 - (index % across) : index % across;
      return [30 + (column * 460) / (across - 1), 34 + (row * 168) / (rows - 1) + (column % 2 ? sway : 0)];
    }),
  };
}

/** Every chapter of a subject, in book order. The path fills in as chapters are finished. */
export function Trail({ chapters, current, state }: { chapters: Chapter[]; current: Chapter; state: StudyState | null }) {
  const { stops, size, width, height, parts } = (useMedia(PHONE) ? phoneLayout : layout)(chapters);
  const joined = (index: number) => index > 0 && (!parts.length || chapters[index].section === chapters[index - 1].section);
  const line = stops.map(([x, y], index) => `${joined(index) ? "L" : "M"}${x} ${y}`).join("");
  return (
    <svg className="trail" viewBox={`0 0 ${width} ${height}`} role="group" aria-label={`All ${chapters.length} chapters`} style={{ "--w": size > 21 ? 13 : 9, "--f": `${Math.max(16, size * 0.78)}px` } as CSSProperties}>
      <path className="rail" d={line} />
      {stops.slice(0, -1).map((from, index) => chapters[index].completed && joined(index + 1) && <path key={chapters[index].key} className="walked" pathLength={1} d={`M${from.join(" ")}L${stops[index + 1].join(" ")}`} style={{ animationDelay: `${0.25 + index * 0.06}s` }} />)}
      {parts.map(({ name, y }) => <text key={name} className="part" x="5" y={y}>{name}</text>)}
      {chapters.map((chapter, index) => {
        const [x, y] = stops[index];
        const now = chapter.key === current.key;
        const name = `${chapter.section ? `${chapter.section} ` : ""}${chapter.number}. ${chapter.title}${chapter.completed ? ", finished" : ""}`;
        return (
          <Link key={chapter.key} to={openAt(chapter, state)} aria-label={name} className="to">
            <title>{name}</title>
            {now && <circle className="pulse" cx={x} cy={y} r={size + 4} />}
            <circle className={now ? "now" : chapter.completed ? "stop done" : "stop"} cx={x} cy={y} r={now ? size + 4 : size} />
            <text className={now || chapter.completed ? "" : "soft"} x={x} y={y + 6}>{chapter.number}</text>
          </Link>
        );
      })}
    </svg>
  );
}
