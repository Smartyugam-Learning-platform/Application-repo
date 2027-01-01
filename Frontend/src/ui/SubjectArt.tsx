import type { ReactNode } from "react";

const line = { fill: "none", stroke: "currentColor", strokeWidth: 3, strokeLinecap: "round" as const };
const soft = { ...line, strokeOpacity: 0.38 };

const ART: Record<string, ReactNode> = {
  tamil: (
    <>
      <circle cx="192" cy="62" r="76" fill="currentColor" fillOpacity="0.1" />
      <text className="bob" x="188" y="94" textAnchor="middle" fontSize="92" fontWeight="600" fill="#eea92a" style={{ fontFamily: '"Noto Sans Tamil", "Nirmala UI", sans-serif' }}>அ</text>
      <text x="82" y="62" fontSize="32" fill="currentColor" fillOpacity="0.55" style={{ fontFamily: '"Noto Sans Tamil", "Nirmala UI", sans-serif' }}>ஆ</text>
      <text x="106" y="112" fontSize="24" fill="currentColor" fillOpacity="0.32" style={{ fontFamily: '"Noto Sans Tamil", "Nirmala UI", sans-serif' }}>இ</text>
    </>
  ),
  english: (
    <>
      <path className="bob" d="M128 26h104a14 14 0 0 1 14 14v46a14 14 0 0 1-14 14h-66l-24 20v-20h-14a14 14 0 0 1-14-14V40a14 14 0 0 1 14-14z" fill="#fff" />
      <path className="trace" pathLength={1} d="M134 50h92M134 64h74M134 78h50" fill="none" stroke="#c2452d" strokeWidth="5" strokeLinecap="round" />
      <path d="M44 52h46a10 10 0 0 1 10 10v20a10 10 0 0 1-10 10H78l-14 12V92H44a10 10 0 0 1-10-10V62a10 10 0 0 1 10-10z" fill="currentColor" fillOpacity="0.25" />
    </>
  ),
  maths: (
    <>
      <path d="M60 112V14M44 98h214" {...soft} />
      {[92, 124, 156, 188, 220].map((x) => <path key={x} d={`M${x} 102v-8`} {...soft} />)}
      <path className="trace" pathLength={1} d="M70 24C110 126 160 126 226 20" fill="none" stroke="#eea92a" strokeWidth="6" strokeLinecap="round" />
      <circle className="bob" cx="196" cy="62" r="9" fill="#fff" />
      <path d="M196 62v36M196 62H60" {...soft} strokeDasharray="4 7" />
    </>
  ),
  science: (
    <g>
      <g className="spin" style={{ transformOrigin: "188px 64px", transformBox: "view-box" }}><ellipse cx="188" cy="64" rx="72" ry="25" {...line} /><circle cx="260" cy="64" r="8" fill="#8b0e3a" /></g>
      <g className="spin slow" style={{ transformOrigin: "188px 64px", transformBox: "view-box" }}><ellipse cx="188" cy="64" rx="72" ry="25" transform="rotate(62 188 64)" {...line} /><circle cx="222" cy="128" r="8" fill="#8b0e3a" /></g>
      <circle cx="188" cy="64" r="15" fill="#8b0e3a" />
    </g>
  ),
  social: (
    <>
      <circle cx="192" cy="64" r="52" fill="#eea92a" />
      <path d="M152 46c14-10 30-4 38 2s18-2 20 8-12 12-22 12-12 14-22 12-22-22-14-34zM208 82c12-4 22 0 24 6s-10 18-20 16-14-18-4-22z" fill="#8b0e3a" fillOpacity="0.85" />
      <g className="spin" style={{ transformOrigin: "192px 64px", transformBox: "view-box" }}><ellipse cx="192" cy="64" rx="80" ry="22" {...soft} transform="rotate(-18 192 64)" /><circle cx="116" cy="88" r="7" fill="#fff" /></g>
    </>
  ),
};

/** An animated picture for each subject, in the site colours. */
export function SubjectArt({ subject }: { subject: string }) {
  return <svg viewBox="0 0 300 128" preserveAspectRatio="xMidYMid meet" aria-hidden>{ART[subject] ?? ART.science}</svg>;
}
