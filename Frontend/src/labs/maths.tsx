import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { AMBER, arrows, Choice, clamp, drag, fix, LabFrame, rad, Reads, Slider, WINE } from "./kit";

type Spot = { x: number; y: number };
const UNIT = 36;
const px = (x: number) => 320 + x * UNIT;
const py = (y: number) => 234 - y * UNIT;
const quadrant = ({ x, y }: Spot) => (x === 0 || y === 0 ? "On an axis" : x > 0 ? (y > 0 ? "Quadrant I" : "Quadrant IV") : y > 0 ? "Quadrant II" : "Quadrant III");

/** Coordinate geometry: two points you can drag. */
export function Plane() {
  const [a, setA] = useState<Spot>({ x: 1, y: 1 });
  const [b, setB] = useState<Spot>({ x: 5, y: 3 });
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const square = dx * dx + dy * dy;
  const root = Math.sqrt(square);
  const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const handle = (name: string, spot: Spot, other: Spot, set: (spot: Spot) => void, fill: string) => {
    const move = (x: number, y: number) => set({ x: clamp(Math.round(x), -8, 8), y: clamp(Math.round(y), -6, 6) });
    return (
      <g className="grab" tabIndex={0} role="button" aria-label={`Point ${name} at ${spot.x}, ${spot.y}. Use the arrow keys to move it.`} transform={`translate(${px(spot.x)} ${py(spot.y)})`} onKeyDown={arrows((x, y) => move(spot.x + x, spot.y + y))} {...drag((x, y) => move((x - 320) / UNIT, (234 - y) / UNIT))}>
        <circle r="44" fill="transparent" /><circle className="hit" r="12" fill={fill} stroke="#fff" strokeWidth="3" /><text className="b" x={spot.x > 5 ? -12 : 12} y={spot.y < other.y ? 32 : -18} textAnchor={spot.x > 5 ? "end" : "start"}>{name} ({spot.x}, {spot.y})</text>
      </g>
    );
  };
  return (
    <LabFrame
      goals={[
        ["Drag point A into quadrant III.", a.x < 0 && a.y < 0],
        ["Place the points exactly 5 units apart on a slant.", square === 25 && dx !== 0 && dy !== 0],
        ["Make the midpoint land on the origin.", middle.x === 0 && middle.y === 0 && square > 0],
      ]}
      stage={
        <svg viewBox="0 0 640 468" aria-label="Graph paper with points A and B">
          <rect width="640" height="468" rx="14" fill="#fff" />
          {Array.from({ length: 17 }, (_, index) => index - 8).map((x) => <path key={x} d={`M${px(x)} 18V450`} stroke={x ? "#f1e7eb" : "#6c565e"} strokeWidth={x ? 1.5 : 2.5} />)}
          {Array.from({ length: 13 }, (_, index) => index - 6).map((y) => <path key={y} d={`M32 ${py(y)}H608`} stroke={y ? "#f1e7eb" : "#6c565e"} strokeWidth={y ? 1.5 : 2.5} />)}
          {[-8, -6, -4, -2, 2, 4, 6, 8].map((x) => <text key={x} className="s" x={px(x)} y="252" textAnchor="middle">{x}</text>)}
          {[-6, -4, -2, 2, 4, 6].map((y) => <text key={y} className="s" x="310" y={py(y) + 4} textAnchor="end">{y}</text>)}
          {["II", "I", "III", "IV"].map((text, index) => <text key={text} className="b big" x={index % 2 ? 590 : 50} y={index < 2 ? 44 : 440} textAnchor="middle" style={{ fill: "#8f7680" }}>{text}</text>)}
          {dx !== 0 && dy !== 0 && <g stroke="#9b838c" strokeWidth="2.5" strokeDasharray="5 6"><path d={`M${px(a.x)} ${py(a.y)}H${px(b.x)}V${py(b.y)}`} fill={AMBER} fillOpacity="0.12" /></g>}
          <path d={`M${px(a.x)} ${py(a.y)}L${px(b.x)} ${py(b.y)}`} stroke={WINE} strokeWidth="5" strokeLinecap="round" />
          <rect x={px(middle.x) - 7} y={py(middle.y) - 7} width="14" height="14" rx="3" transform={`rotate(45 ${px(middle.x)} ${py(middle.y)})`} fill="#260a15" stroke="#fff" strokeWidth="2.5" />
          {handle("A", a, b, setA, WINE)}{handle("B", b, a, setB, "#c47a00")}
        </svg>
      }
    >
      <p>Drag A and B on the graph paper. With a keyboard, select a point and use the arrow keys.</p>
      <Reads items={[["Point A", quadrant(a)], ["Point B", quadrant(b)], ["Midpoint", `(${middle.x}, ${middle.y})`]]} />
      <div className="stack gap-s"><span className="small muted">Distance AB</span><strong style={{ fontFamily: "var(--display)", fontWeight: 600, fontSize: 18, lineHeight: 1.6 }}>√({dx < 0 ? `(${dx})` : dx}² + {dy < 0 ? `(${dy})` : dy}²)<br />= √{square}{` ${Number.isInteger(root) ? "=" : "≈"} ${Number.isInteger(root) ? root : fix(root, 2)}`}</strong></div>
    </LabFrame>
  );
}

/** Trigonometry: a ladder against a wall. */
export function Ladder() {
  const [angle, setAngle] = useState(40);
  const [size, setSize] = useState(6);
  const scale = 33;
  const high = size * Math.sin(rad(angle));
  const wide = size * Math.cos(rad(angle));
  const foot = 430 - wide * scale;
  const tip = 352 - high * scale;
  const set = (value: number) => setAngle(clamp(Math.round(value), 10, 80));
  return (
    <LabFrame
      goals={[
        ["Find the angle where sin θ is exactly 0.5.", angle === 30],
        ["Make the height and the base the same length.", angle === 45],
        ["Reach the window sill, 4 m up, with the ladder at 60° or steeper.", angle >= 60 && Math.abs(high - 4) < 0.1],
      ]}
      stage={
        <svg viewBox="0 0 640 400" role="img" aria-label={`A ${size} metre ladder at ${angle} degrees reaches ${fix(high, 2)} metres up the wall`}>
          <rect x="430" y="10" width="190" height="342" rx="8" fill="#f0dfd0" />
          {Array.from({ length: 9 }, (_, index) => <path key={index} d={`M430 ${352 - (index + 1) * 33}H620`} stroke="#e2cab6" strokeWidth="2" />)}
          <rect x="478" y={352 - 4 * scale - 74} width="92" height="74" rx="6" fill="#fff" stroke={WINE} strokeWidth="5" /><path d={`M524 ${352 - 4 * scale - 74}v74M478 ${352 - 4 * scale - 37}h92`} stroke={WINE} strokeWidth="4" />
          <path d={`M430 ${352 - 4 * scale}H582`} stroke={WINE} strokeWidth="8" strokeLinecap="round" /><text className="b" x="592" y={352 - 4 * scale + 20} textAnchor="end">4 m</text>
          <path d="M10 352H630" stroke="#4a3039" strokeWidth="6" strokeLinecap="round" />
          <path d={`M${foot} 352H430V${tip}z`} fill={AMBER} fillOpacity="0.28" />
          <g transform={`translate(${foot} 352) rotate(${-angle})`} stroke="#8a5310" strokeLinecap="round">
            {Array.from({ length: Math.floor(size * 2) - 1 }, (_, index) => <path key={index} d={`M${(index + 1) * 16.5} -5V-17`} strokeWidth="4" />)}
            <path d={`M0 -5H${size * scale}M0 -17H${size * scale}`} strokeWidth="5" />
          </g>
          <path d={`M${foot + 46} 352A46 46 0 0 0 ${foot + 46 * Math.cos(rad(angle))} ${352 - 46 * Math.sin(rad(angle))}`} fill="none" stroke="#260a15" strokeWidth="3" />
          <text className="b" x={angle > 55 ? foot - 16 : foot + 62 * Math.cos(rad(angle / 2)) + 2} y={angle > 55 ? 338 : 352 - 62 * Math.sin(rad(angle / 2)) + 6} textAnchor={angle > 55 ? "end" : "start"}>{angle}°</text>
          <text className="b" x={(foot + 430) / 2} y="382" textAnchor="middle">Base {fix(wide, 2)} m</text>
          <text className="b" x="442" y={(tip + 352) / 2 + 30}>Height {fix(high, 2)} m</text>
          <g className="grab" tabIndex={0} role="slider" aria-label="Top of the ladder" aria-valuemin={10} aria-valuemax={80} aria-valuenow={angle} transform={`translate(430 ${tip})`} onKeyDown={arrows((dx, dy) => set(angle + dx + dy))} {...drag((_, y) => set((Math.asin(clamp((352 - y) / scale / size, 0, 1)) * 180) / Math.PI))}><circle r="28" fill="transparent" /><circle className="hit" r="12" fill={WINE} stroke="#fff" strokeWidth="3" /></g>
        </svg>
      }
    >
      <Slider label="Angle θ with the ground" value={angle} min={10} max={80} unit="°" onChange={setAngle} />
      <Slider label="Ladder length" value={size} min={3} max={10} step={0.5} unit=" m" onChange={setSize} />
      <table className="tbl"><tbody>
        <tr><th scope="row">sin θ</th><td>height ÷ ladder</td><td className="n">{fix(Math.sin(rad(angle)), 3)}</td></tr>
        <tr><th scope="row">cos θ</th><td>base ÷ ladder</td><td className="n">{fix(Math.cos(rad(angle)), 3)}</td></tr>
        <tr><th scope="row">tan θ</th><td>height ÷ base</td><td className="n">{fix(Math.tan(rad(angle)), 3)}</td></tr>
      </tbody></table>
      <p className="small muted">You can drag the top of the ladder. Change the length and watch: the three ratios stay the same.</p>
    </LabFrame>
  );
}

const MARKS = [4, 6, 7, 5, 9, 3, 9];
const summary = (values: number[]) => {
  const sorted = [...values].sort((one, two) => one - two);
  const counts = new Map<number, number>();
  values.forEach((value) => counts.set(value, (counts.get(value) ?? 0) + 1));
  const most = Math.max(...counts.values());
  return { sum: values.reduce((total, value) => total + value, 0), median: sorted[(sorted.length - 1) / 2], modes: most === 1 ? [] : [...counts].filter(([, count]) => count === most).map(([value]) => value).sort((one, two) => one - two) };
};

/** Statistics: mean, median and mode of seven marks. */
export function Averages() {
  const [marks, setMarks] = useState(MARKS);
  const [pulled, setPulled] = useState(false);
  const { sum, median, modes } = summary(marks);
  const mean = sum / marks.length;
  const top = (value: number) => 330 - value * 28;
  const change = (index: number, value: number) => {
    const next = marks.map((old, place) => (place === index ? clamp(Math.round(value), 0, 10) : old));
    const after = summary(next);
    if (after.sum !== sum && after.median === median) setPulled(true);
    setMarks(next);
  };
  return (
    <LabFrame
      goals={[
        ["Move one bar so the mean changes but the median does not.", pulled],
        ["Make the mean and the median equal, with the marks not all the same.", mean === median && new Set(marks).size > 1],
        ["Create data with two modes.", modes.length === 2],
      ]}
      stage={
        <svg viewBox="0 0 640 392" aria-label={`Marks of seven students. Mean ${fix(mean, 2)}, median ${median}.`}>
          {[0, 2, 4, 6, 8, 10].map((value) => <g key={value}><path d={`M44 ${top(value)}H624`} stroke="#eadfe3" strokeWidth="1.5" /><text className="s" x="34" y={top(value) + 4} textAnchor="end">{value}</text></g>)}
          {marks.map((value, index) => (
            <g key={index} className="grab" tabIndex={0} role="slider" aria-label={`Student ${index + 1}`} aria-valuemin={0} aria-valuemax={10} aria-valuenow={value} onKeyDown={arrows((dx, dy) => change(index, value + dx + dy))} {...drag((_, y) => change(index, (330 - y) / 28))}>
              <rect x={56 + index * 81} y="30" width="76" height="312" fill="transparent" />
              <rect x={70 + index * 81} y={top(value)} width="48" height={Math.max(3, value * 28)} rx="5" fill={modes.includes(value) ? "#56285f" : WINE} style={{ transition: "y 0.2s var(--ease), height 0.2s var(--ease)" }} />
              <circle className="hit" cx={94 + index * 81} cy={top(value)} r="10" fill="#fff" stroke={WINE} strokeWidth="4" style={{ transition: "cy 0.2s var(--ease)" }} />
              <text className="b" x={94 + index * 81} y={top(value) - 18} textAnchor="middle">{value}</text>
              <text className="s" x={94 + index * 81} y="352" textAnchor="middle">{index + 1}</text>
            </g>
          ))}
          <g style={{ transition: "transform 0.35s var(--ease)", transform: `translateY(${top(mean)}px)`, pointerEvents: "none" }}><path d="M44 0H624" stroke="#c47a00" strokeWidth="4" strokeDasharray="10 7" /></g>
          <path d="M52 378h28" stroke="#c47a00" strokeWidth="4" strokeDasharray="10 7" /><text x="90" y="383">Mean</text><rect x="168" y="370" width="16" height="16" rx="4" fill="#56285f" /><text x="192" y="383">Most common mark (mode)</text>
        </svg>
      }
    >
      <p>Drag the top of any bar. Each bar is one of seven students, with a mark out of 10.</p>
      <Reads items={[["Mean", fix(mean, 2)], ["Median", median], ["Mode", modes.join(", ") || "None"]]} />
      <div className="stack gap-s small"><span className="muted">Mean: {sum} ÷ 7</span><span className="muted">In order: {[...marks].sort((one, two) => one - two).map((value, index) => <span key={index} style={index === 3 ? { fontWeight: 700, color: "var(--wine)" } : undefined}>{value}{index < 6 && ", "}</span>)}. The middle one is the median.</span></div>
      <button className="btn quiet" onClick={() => setMarks(MARKS)}><RotateCcw size={17} aria-hidden />Start again</button>
    </LabFrame>
  );
}

const EVENTS = { six: { name: "a 6", faces: [6], exact: "1/6" }, even: { name: "an even number", faces: [2, 4, 6], exact: "3/6" }, big: { name: "more than 4", faces: [5, 6], exact: "2/6" } };
const PIPS: Record<number, [number, number][]> = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };

/** Probability: roll a fair dice many times. */
export function Dice() {
  const [counts, setCounts] = useState([0, 0, 0, 0, 0, 0]);
  const [event, setEvent] = useState<keyof typeof EVENTS>("six");
  const [last, setLast] = useState(1);
  const [throws, setThrows] = useState(0);
  const total = counts.reduce((sum, count) => sum + count, 0);
  const { faces, exact, name } = EVENTS[event];
  const hits = faces.reduce((sum, face) => sum + counts[face - 1], 0);
  const theory = faces.length / 6;
  const seen = total ? hits / total : 0;
  const highest = Math.max(6, ...counts) * 1.12;
  const roll = (times: number) => {
    const next = [...counts];
    let face = 1;
    for (let index = 0; index < times; index++) { face = 1 + Math.floor(Math.random() * 6); next[face - 1]++; }
    setCounts(next);
    setLast(face);
    setThrows(throws + 1);
  };
  const clear = () => setCounts([0, 0, 0, 0, 0, 0]);
  return (
    <LabFrame
      goals={[
        ["Roll 10 to 30 times and get a result more than 0.1 away from the theory.", total >= 10 && total <= 30 && Math.abs(seen - theory) > 0.1],
        ["Roll 1,000 times or more.", total >= 1000],
        ["After 100 rolls or more, get within 0.01 of the theory.", total >= 100 && Math.abs(seen - theory) <= 0.01],
      ]}
      stage={
        <svg viewBox="0 0 640 380" role="img" aria-label={`${total} rolls. Ones to sixes: ${counts.join(", ")}`}>
          <g key={throws} transform="translate(88 92)"><g style={{ animation: throws ? "tumble 0.6s var(--ease)" : undefined }}><rect x="-46" y="-46" width="92" height="92" rx="20" fill={WINE} />{PIPS[last].map(([x, y], index) => <circle key={index} cx={x * 24} cy={y * 24} r="9" fill="#fff" />)}</g></g>
          <text className="b" x="88" y="172" textAnchor="middle" style={{ fontSize: 26 }}>{total.toLocaleString("en-IN")}</text><text className="s" x="88" y="192" textAnchor="middle">rolls</text>
          <path d="M186 330H622" stroke="#9b838c" strokeWidth="2" />
          {counts.map((count, index) => { const height = (count / highest) * 280; const x = 196 + index * 72; return (
            <g key={index}><rect x={x} y={330 - height} width="52" height={height} rx="5" fill={faces.includes(index + 1) ? WINE : "#dfb9c7"} style={{ transition: "y 0.5s var(--ease), height 0.5s var(--ease)" }} /><text className="b" x={x + 26} y={height > 40 ? 316 : 322 - height} textAnchor="middle" style={height > 40 && faces.includes(index + 1) ? { fill: "#fff" } : undefined}>{count}</text><text className="b" x={x + 26} y="354" textAnchor="middle">{index + 1}</text></g>
          ); })}
          {total > 0 && <><path d={`M186 ${330 - (total / 6 / highest) * 280}H622`} stroke="#c47a00" strokeWidth="3.5" strokeDasharray="10 7" style={{ transition: "d 0.5s" }} /><path d="M196 372h28" stroke="#c47a00" strokeWidth="3.5" strokeDasharray="10 7" /><text x="234" y="377">Expected for a fair dice</text></>}
        </svg>
      }
    >
      <Choice label="I am looking for" value={event} options={[["six", "A 6"], ["even", "Even"], ["big", "More than 4"]]} onChange={setEvent} />
      <div className="stack gap-s"><span className="small" style={{ fontWeight: 500, color: "var(--ink)" }}>Roll the dice</span><div className="row gap-s">{[1, 10, 100, 1000].map((times) => <button key={times} className={`btn small ${times === 1 ? "" : "quiet"}`} onClick={() => roll(times)}>{times === 1 ? "Once" : `${times.toLocaleString("en-IN")} times`}</button>)}</div></div>
      <Reads items={[["In theory", `${exact} = ${fix(theory, 3)}`], ["In your rolls", total ? fix(seen, 3) : "—"]]} />
      <p className="small muted">{total ? `You got ${name} ${hits.toLocaleString("en-IN")} out of ${total.toLocaleString("en-IN")} times.` : "Roll a few times, then many times, and compare the two numbers."}</p>
      <button className="btn quiet" disabled={!total} onClick={clear}><RotateCcw size={17} aria-hidden />Start again</button>
    </LabFrame>
  );
}
