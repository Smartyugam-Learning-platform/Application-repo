import { lazy, type ComponentType, type LazyExoticComponent, type ReactNode } from "react";

export interface Lab {
  id: string;
  /** Textbook chapter this experiment belongs to. */
  chapter: string;
  subject: "science" | "maths" | "social" | "english" | "tamil";
  title: string;
  question: string;
  /** Where the student meets this idea outside school. Simulations only. */
  life?: string;
  art: ReactNode;
  View: LazyExoticComponent<ComponentType>;
}

const physics = () => import("./physics");
const maths = () => import("./maths");
const wine = "#8b0e3a";
const amber = "#eea92a";
const ink = { fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const art = (children: ReactNode) => <svg viewBox="0 0 320 156" aria-hidden>{children}</svg>;

export const LABS: Lab[] = [
  {
    id: "motion", chapter: "science-02", subject: "science", title: "Drive a car", question: "What does the graph look like when you speed up or brake?",
    life: "Drivers leave a longer gap at high speed, because a faster car travels further before it stops.",
    View: lazy(() => physics().then((file) => ({ default: file.Motion }))),
    art: art(<><path d="M52 128V30M52 128H276" {...ink} stroke="#cdb8c0" strokeWidth="4" /><path d="M52 128V104L250 42V128z" fill={amber} fillOpacity="0.4" /><path d="M52 104L250 42" {...ink} stroke={wine} strokeWidth="7" /><circle className="climb" cx="250" cy="42" r="11" fill={wine} /></>),
  },
  {
    id: "circuit", chapter: "science-04", subject: "science", title: "Wire the bulbs", question: "Why do bulbs in a house stay bright when you add more?",
    life: "Lights at home are wired in parallel, so switching one off leaves the others on.",
    View: lazy(() => physics().then((file) => ({ default: file.Circuit }))),
    art: art(<><circle className="glow" cx="160" cy="48" r="44" fill={amber} fillOpacity="0.3" /><path d="M60 48H260V122H60z" {...ink} stroke="#4a3039" strokeWidth="7" /><path className="beam" d="M60 48H260V122H60z" {...ink} stroke="#ffd36b" strokeWidth="4" strokeDasharray="1 21" /><circle cx="160" cy="48" r="23" fill="#ffc640" stroke="#4a3039" strokeWidth="5" /><path d="M149 37l22 22M171 37l-22 22" {...ink} stroke="#4a3039" strokeWidth="4" /><rect x="136" y="104" width="48" height="36" rx="8" fill={wine} /></>),
  },
  {
    id: "light", chapter: "science-06", subject: "science", title: "Bend a light beam", question: "When does light bend, and when does it get trapped?",
    life: "Optical fibres carry internet data as light that keeps reflecting inside a thin glass thread.",
    View: lazy(() => physics().then((file) => ({ default: file.Light }))),
    art: art(<><rect y="78" width="320" height="78" fill="#c5dfe2" /><path d="M160 14V142" stroke="#9b838c" strokeWidth="2.5" strokeDasharray="4 8" /><path d="M76 16L160 78L204 148" {...ink} stroke={wine} strokeWidth="7" /><path className="beam" d="M76 16L160 78L204 148" {...ink} stroke="#ffd36b" strokeWidth="3" strokeDasharray="2 20" /></>),
  },
  {
    id: "float", chapter: "science-03", subject: "science", title: "Sink or float", question: "What decides whether a block sinks?",
    life: "A steel ship floats because its hollow shape makes the whole ship less dense than water.",
    View: lazy(() => physics().then((file) => ({ default: file.Float }))),
    art: art(<><g style={{ animation: "bob 4s ease-in-out infinite" }}><rect x="92" y="40" width="58" height="58" rx="10" fill={wine} /></g><rect x="198" y="94" width="46" height="46" rx="9" fill="#4a3039" /><path d="M40 76H280V156H40z" fill="#9fcfe2" fillOpacity="0.6" /></>),
  },
  {
    id: "sound", chapter: "science-08", subject: "science", title: "See and hear sound", question: "What changes when a note gets higher or louder?",
    life: "A mosquito’s buzz is a high note and a big drum is a low one. The frequency is the difference.",
    View: lazy(() => physics().then((file) => ({ default: file.Sound }))),
    art: art(<><path className="ripple" d="M-124 78c17-64 33-64 50 0s33 64 50 0 33-64 50 0 33 64 50 0 33-64 50 0 33 64 50 0 33-64 50 0 33 64 50 0 33-64 50 0" {...ink} stroke={wine} strokeWidth="8" /><path d="M0 78H320" stroke="#cdb8c0" strokeWidth="2.5" /></>),
  },
  {
    id: "atom", chapter: "science-11", subject: "science", title: "Build an atom", question: "Which particle turns one element into another?",
    life: "Common salt is made of sodium ions and chloride ions, which are atoms with electrons lost or gained.",
    View: lazy(() => import("./atom").then((file) => ({ default: file.Atom }))),
    art: art(<><circle cx="160" cy="78" r="34" {...ink} stroke="#cdb8c0" strokeWidth="3" /><circle cx="160" cy="78" r="62" {...ink} stroke="#cdb8c0" strokeWidth="3" /><circle cx="153" cy="74" r="10" fill={wine} /><circle cx="167" cy="76" r="10" fill="#8f7a82" /><circle cx="158" cy="87" r="10" fill={wine} /><g style={{ transformOrigin: "160px 78px", animation: "spin 9s linear infinite" }}><circle cx="160" cy="44" r="8" fill={amber} /><circle cx="160" cy="112" r="8" fill={amber} /></g><g style={{ transformOrigin: "160px 78px", animation: "spin 16s linear infinite reverse" }}><circle cx="98" cy="78" r="8" fill={amber} /><circle cx="222" cy="78" r="8" fill={amber} /><circle cx="160" cy="16" r="8" fill={amber} /></g></>),
  },
  {
    id: "plane", chapter: "maths-05", subject: "maths", title: "Move two points", question: "How far apart are they, and where is the middle?",
    life: "Map apps store every place as a pair of numbers and work out distances from them.",
    View: lazy(() => maths().then((file) => ({ default: file.Plane }))),
    art: art(<><path d="M40 78H280M160 10V146" stroke="#9b838c" strokeWidth="3" /><path d="M70 12V146M100 12V146M130 12V146M190 12V146M220 12V146M250 12V146M40 18H280M40 48H280M40 108H280M40 138H280" stroke="#eadfe3" strokeWidth="2" /><g className="rock"><path d="M100 108L220 48" {...ink} stroke={wine} strokeWidth="6" /><circle cx="100" cy="108" r="11" fill={wine} /><circle cx="220" cy="48" r="11" fill={amber} /></g></>),
  },
  {
    id: "ladder", chapter: "maths-06", subject: "maths", title: "Lean a ladder", question: "How high will it reach at each angle?",
    life: "Surveyors measure an angle and one distance to find a tower’s height without climbing it.",
    View: lazy(() => maths().then((file) => ({ default: file.Ladder }))),
    art: art(<><rect x="206" y="12" width="70" height="128" rx="5" fill="#f0dfd0" /><path d="M120 140H206V34z" fill={amber} fillOpacity="0.35" /><path className="lean" d="M120 140L206 34" {...ink} stroke={wine} strokeWidth="7" /><path d="M36 140H284" {...ink} stroke="#4a3039" strokeWidth="5" /><path d="M150 140a32 32 0 0 0-10-24" {...ink} stroke="#260a15" strokeWidth="3.5" /></>),
  },
  {
    id: "averages", chapter: "maths-08", subject: "maths", title: "Shift the average", question: "Can one student change the mean but not the median?",
    life: "One very large salary raises the mean pay of a company, while the median worker earns the same as before.",
    View: lazy(() => maths().then((file) => ({ default: file.Averages }))),
    art: art(<>{[46, 74, 58, 96, 36].map((height, index) => <rect key={index} className="sway" style={{ animationDelay: `${index * -0.7}s` }} x={66 + index * 40} y={138 - height} width="27" height={height} rx="5" fill={index === 3 ? amber : wine} />)}<path d="M52 76H272" stroke="#4a3039" strokeWidth="4" strokeDasharray="9 7" /></>),
  },
  {
    id: "dice", chapter: "maths-09", subject: "maths", title: "Roll 1,000 dice", question: "How close do real rolls get to one in six?",
    life: "In Ludo you need a 6 to start. On average it comes once in six rolls, but any one game can be lucky or not.",
    View: lazy(() => maths().then((file) => ({ default: file.Dice }))),
    art: art(<><g transform="rotate(-10 120 78)"><g className="rock"><rect x="82" y="40" width="76" height="76" rx="17" fill={wine} />{[[102, 60], [138, 60], [120, 78], [102, 96], [138, 96]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="7.5" fill="#fff" />)}</g></g><g transform="rotate(13 212 84)"><g className="rock late"><rect x="180" y="52" width="64" height="64" rx="15" fill={amber} />{[[198, 70], [226, 98]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="7" fill="#260a15" />)}</g></g></>),
  },
];

export const GOALS = 3;
