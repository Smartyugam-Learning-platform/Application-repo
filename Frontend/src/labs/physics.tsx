import { Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { calm } from "../ui/ui";
import { AMBER, arrows, Choice, clamp, drag, fix, LabFrame, rad, Reads, Slider, useFrame, WINE } from "./kit";

const END = 10;

/** Motion: a car with steady acceleration, and the velocity–time graph it draws. */
export function Motion() {
  const [u, setU] = useState(8);
  const [a, setA] = useState(1);
  const [t, setT] = useState(0);
  const [on, setOn] = useState(() => !calm()); // the car drives off when the page opens
  const brakes = a < 0 && u > 0;
  const stop = brakes ? Math.min(END, u / -a) : END;
  const ended = t >= stop;
  useFrame(on, (dt) => {
    const next = Math.min(stop, t + dt);
    setT(next);
    if (next >= stop) setOn(false);
  });
  const change = (apply: (value: number) => void) => (value: number) => { apply(value); setT(0); setOn(false); };
  const speed = (time: number) => Math.max(0, u + a * time);
  const v = speed(t);
  const s = a < 0 && u === 0 ? 0 : u * t + 0.5 * a * t * t;
  const top = Math.max(20, Math.ceil(Math.max(u, speed(stop)) / 10) * 10);
  const gx = (time: number) => 62 + time * 54;
  const gy = (value: number) => 376 - (value / top) * 176;
  const turn = ((s / 0.35) * 180) / Math.PI;
  const posts = Array.from({ length: 6 }, (_, index) => (Math.floor((s - 12) / 10) + index + 1) * 10);
  return (
    <LabFrame
      goals={[
        ["Keep the velocity steady for 10 seconds, so the graph is a flat line.", ended && a === 0 && u > 0],
        ["Brake until the car stops.", ended && brakes && v < 0.01],
        ["Start from rest and cover exactly 100 m in 10 seconds.", ended && u === 0 && Math.abs(s - 100) < 0.5],
      ]}
      stage={
        <svg viewBox="0 0 640 424" role="img" aria-label={`Car at ${fix(v)} metres per second after ${fix(t)} seconds, ${fix(s)} metres travelled`}>
          <rect x="0" y="0" width="640" height="148" rx="16" fill="#fff" />
          <rect x="0" y="108" width="640" height="40" fill="#4a3039" />
          {Array.from({ length: 12 }, (_, index) => <rect key={index} x={index * 64 - ((s * 12) % 64)} y="126" width="34" height="4" rx="2" fill="#fff" fillOpacity="0.7" />)}
          {posts.filter((post) => post >= 0).map((post) => {
            const x = 190 + (post - s) * 12;
            return <g key={post} transform={`translate(${x} 0)`}><path d="M0 108V42" stroke="#9b838c" strokeWidth="3" /><rect x="-38" y="12" width="76" height="30" rx="8" fill="#f6f1f3" /><text x="0" y="33" textAnchor="middle">{post} m</text></g>;
          })}
          <g transform="translate(76 62)">
            <path d="M6 46V31c0-6 4-9 10-10l16-2L48 4c3-3 6-4 10-4h22c5 0 9 2 12 6l12 15 12 3c6 1 8 5 8 10v12z" fill={WINE} />
            <path d="M42 19 53 8c2-2 4-2 6-2h9v13zM74 6h7c3 0 5 1 7 4l7 9H74z" fill="#fbeaf0" />
            <circle cx="122" cy="33" r="4" fill={AMBER} />
            {[32, 98].map((x) => <g key={x} transform={`translate(${x} 46) rotate(${turn})`}><circle r="14" fill="#260a15" /><circle r="7" fill="#fff" /><path d="M-7 0H7M0-7V7" stroke="#260a15" strokeWidth="2.5" /></g>)}
          </g>
          {[0, 0.5, 1].map((part) => <g key={part}><path d={`M62 ${gy(top * part)}H602`} stroke="#eadfe3" strokeWidth="1.5" /><text className="s" x="52" y={gy(top * part) + 4} textAnchor="end">{top * part}</text></g>)}
          {[0, 2, 4, 6, 8, 10].map((time) => <text key={time} className="s" x={gx(time)} y="395" textAnchor="middle">{time}</text>)}
          <text className="s" x="62" y="184">Velocity (m/s)</text><text className="s" x="602" y="418" textAnchor="end">Time (s)</text>
          <path d={`M${gx(0)} ${gy(u)}L${gx(stop)} ${gy(speed(stop))}`} stroke="#9b838c" strokeWidth="2" strokeDasharray="5 6" />
          <path d={`M${gx(0)} ${gy(0)}V${gy(u)}L${gx(t)} ${gy(v)}V${gy(0)}z`} fill={AMBER} fillOpacity="0.45" />
          <path d={`M${gx(0)} ${gy(u)}L${gx(t)} ${gy(v)}`} stroke={WINE} strokeWidth="4" strokeLinecap="round" />
          <circle cx={gx(t)} cy={gy(v)} r="8" fill={WINE} stroke="#fff" strokeWidth="3" />
        </svg>
      }
    >
      <div className="row">
        <button className="btn" onClick={() => { if (ended) setT(0); setOn(!on); }}>{on ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}{on ? "Pause" : ended && t > 0 ? "Run again" : "Drive"}</button>
        <button className="iconbtn" aria-label="Back to the start" onClick={() => { setT(0); setOn(false); }}><RotateCcw size={18} aria-hidden /></button>
      </div>
      <Slider label="Starting velocity" value={u} min={0} max={20} unit=" m/s" onChange={change(setU)} />
      <Slider label="Acceleration" value={a} min={-4} max={4} step={0.5} unit=" m/s²" onChange={change(setA)} />
      <Reads items={[["Time", `${fix(t)} s`], ["Velocity", `${fix(v)} m/s`], ["Distance", `${fix(s)} m`]]} />
      <p className="small muted">The shaded area under the graph is the distance travelled.</p>
    </LabFrame>
  );
}

const LIQUIDS = [["kerosene", "Kerosene"], ["water", "Water"], ["sea", "Sea water"]] as const;
const LIQUID = { kerosene: { density: 800, colour: "#f3dfa9" }, water: { density: 1000, colour: "#bfe0ee" }, sea: { density: 1025, colour: "#96c9d9" } };
const SOLIDS = [[240, "Cork"], [600, "Wood"], [900, "Ice"], [2500, "Glass"]] as const;

/** Fluids: weight against upthrust. */
export function Float() {
  const [density, setDensity] = useState(600);
  const [litres, setLitres] = useState(2);
  const [liquid, setLiquid] = useState<keyof typeof LIQUID>("water");
  const [seen, setSeen] = useState<string[]>([]);
  useEffect(() => setSeen((old) => (old.includes(`${liquid}:${density}`) ? old : [...old, `${liquid}:${density}`])), [liquid, density]);
  const fluid = LIQUID[liquid];
  const under = Math.min(1, density / fluid.density);
  const sinks = density > fluid.density;
  const side = 84 * Math.cbrt(litres);
  const level = 170;
  const y = sinks ? 366 - side : level - side * (1 - under);
  const weight = (density * litres * 9.8) / 1000;
  const push = (fluid.density * litres * under * 9.8) / 1000;
  const arrow = (force: number) => 26 + 74 * Math.min(1, force / 50);
  const both = seen.some((item) => item.startsWith("kerosene:") && Number(item.slice(9)) > 800 && seen.includes(`water:${item.slice(9)}`) && Number(item.slice(9)) < 1000);
  const state = sinks ? "sinks" : under === 1 ? "stays level with the liquid" : "floats";
  return (
    <LabFrame
      goals={[
        ["Make a block float with exactly half of it under the liquid.", under === 0.5],
        ["Find a block that sinks in kerosene but floats in water.", both],
        ["Match the block’s density to the liquid’s, so it floats just covered.", density === fluid.density],
      ]}
      stage={
        <svg viewBox="0 0 640 400" role="img" aria-label={`The block ${state}. ${Math.round(under * 100)} percent of it is under the liquid.`}>
          <path d="M96 70V352a24 24 0 0 0 24 24H520a24 24 0 0 0 24-24V70" fill="#fff" stroke="#9b838c" strokeWidth="6" strokeLinecap="round" />
          <g style={{ transition: "transform 0.9s var(--spring)", transform: `translate(${214 - side / 2}px, ${y}px)` }}>
            <rect width={side} height={side} rx="10" fill={WINE} />
          </g>
          <path d={`M99 ${level}H541V352a21 21 0 0 1-21 21H120a21 21 0 0 1-21-21z`} fill={fluid.colour} fillOpacity="0.5" style={{ transition: "fill 0.5s" }} />
          <path d={`M99 ${level}H541`} stroke="#fff" strokeWidth="4" />
          <g style={{ transition: "transform 0.9s var(--spring)", transform: `translate(214px, ${y + side / 2}px)` }}>
            <g transform={`translate(${side / 2 + 34} 0)`} fill="none" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
              <path d={`M0 0V${arrow(weight)}m-11-12 11 12 11-12`} stroke="#260a15" />
              <path d={`M0 0V${-arrow(push)}m-11 12 11-12 11 12`} stroke="#b36b00" />
            </g>
            <text y="6" textAnchor="middle" style={{ fill: "#fff", fontWeight: 600 }}>{density}</text>
            <text className="b" x={side / 2 + 54} y={-arrow(push) + 16}>Upthrust {fix(push)} N</text>
            <text className="b" x={side / 2 + 54} y={arrow(weight) - 4}>Weight {fix(weight)} N</text>
          </g>
          <text className="b big" x="320" y="44" textAnchor="middle">{sinks ? "It sinks" : under === 1 ? "It floats, just covered" : "It floats"}</text>
        </svg>
      }
    >
      <Choice label="Liquid" value={liquid} options={LIQUIDS} onChange={setLiquid} />
      <div className="stack gap-s">
        <Slider label="Density of the block" value={density} min={100} max={3000} step={50} unit=" kg/m³" onChange={setDensity} />
        <div className="row gap-s">{SOLIDS.map(([value, name]) => <button key={name} className="btn quiet small" aria-pressed={density === value} onClick={() => setDensity(value)}>{name}</button>)}</div>
      </div>
      <Slider label="Volume" value={litres} min={1} max={4} step={0.5} unit=" litres" onChange={setLitres} />
      <Reads items={[["Liquid density", `${fluid.density} kg/m³`], ["Under the liquid", `${Math.round(under * 100)}%`]]} />
      {sinks && <p className="small muted">The bottom of the tank holds up the other {fix(weight - push)} N.</p>}
    </LabFrame>
  );
}

type Point = [number, number];
/** The point a given distance along a closed loop. */
function along(loop: Point[], distance: number): Point {
  const parts = loop.map((from, index) => { const to = loop[(index + 1) % loop.length]; return { from, to, size: Math.hypot(to[0] - from[0], to[1] - from[1]) }; });
  let left = distance % parts.reduce((sum, part) => sum + part.size, 0);
  for (const { from, to, size } of parts) {
    if (left <= size) return [from[0] + ((to[0] - from[0]) * left) / size, from[1] + ((to[1] - from[1]) * left) / size];
    left -= size;
  }
  return loop[0];
}
const loopSize = (loop: Point[]) => loop.reduce((sum, from, index) => { const to = loop[(index + 1) % loop.length]; return sum + Math.hypot(to[0] - from[0], to[1] - from[1]); }, 0);

/** Electric current: bulbs in series and in parallel. */
export function Circuit() {
  const [volts, setVolts] = useState(6);
  const [ohms, setOhms] = useState(6);
  const [bulbs, setBulbs] = useState(1);
  const [wiring, setWiring] = useState<"series" | "parallel">("series");
  const [closed, setClosed] = useState(false);
  const [flow, setFlow] = useState(0);
  const series = wiring === "series" || bulbs === 1;
  const total = series ? ohms * bulbs : ohms / bulbs;
  const current = closed ? volts / total : 0;
  const each = series ? current : current / bulbs;
  const power = each * each * ohms;
  const glow = Math.min(1, (power / 24) ** 0.5);
  useFrame(closed, (dt) => setFlow((old) => old + dt * (20 + 50 * each)));
  const spots: Point[] = series ? Array.from({ length: bulbs }, (_, index) => [90 + (470 * (index + 1)) / (bulbs + 1), 70]) : Array.from({ length: bulbs }, (_, index) => [540 - index * 130, 200]);
  const loops: Point[][] = series ? [[[90, 70], [560, 70], [560, 330], [90, 330]]] : spots.map(([x]) => [[90, 70], [x, 70], [x, 330], [90, 330]]);
  return (
    <LabFrame
      goals={[
        ["Close the switch and light one bulb.", closed && bulbs === 1],
        ["Light three bulbs, each as bright as one bulb alone.", closed && bulbs === 3 && !series],
        ["Make the current from the battery exactly 2 A.", Math.abs(current - 2) < 0.005],
      ]}
      stage={
        <svg viewBox="0 0 640 392" role="img" aria-label={`${bulbs} bulbs in ${wiring}, switch ${closed ? "closed" : "open"}, current ${fix(current, 2)} amperes`}>
          <defs><radialGradient id="glow"><stop offset="0" stopColor="#ffd36b" /><stop offset="1" stopColor="#ffd36b" stopOpacity="0" /></radialGradient></defs>
          <g fill="none" stroke="#4a3039" strokeWidth="6" strokeLinejoin="round" strokeLinecap="round">
            {loops.map((loop, index) => <path key={index} d={`M${loop[0].join(" ")}L${loop[1].join(" ")}L${loop[2].join(" ")}L236 330M164 330L90 330V70`} />)}
            <path d="M164 330L236 330" style={{ transformOrigin: "164px 330px", transition: "transform 0.35s var(--ease)", transform: closed ? "none" : "rotate(-32deg)" }} stroke={WINE} strokeWidth="8" />
          </g>
          <circle cx="164" cy="330" r="8" fill={WINE} /><circle cx="236" cy="330" r="8" fill={WINE} />
          <rect x="144" y="270" width="112" height="104" fill="transparent" style={{ cursor: "pointer" }} onClick={() => setClosed(!closed)} />
          {closed && loops.map((loop, index) => { const count = series ? 18 : 12; const size = loopSize(loop); return Array.from({ length: count }, (_, dot) => { const [x, y] = along(loop, flow + ((dot + index / loops.length) * size) / count); return <circle key={`${index}-${dot}`} cx={x} cy={y} r="5" fill={AMBER} />; }); })}
          <g transform="translate(90 200)"><rect x="-30" y="-52" width="60" height="104" rx="12" fill={WINE} /><rect x="-13" y="-62" width="26" height="12" rx="4" fill="#4a3039" /><text x="0" y="-26" textAnchor="middle" style={{ fill: "#fff", fontSize: 20, fontWeight: 700 }}>+</text><text x="0" y="8" textAnchor="middle" className="on">{volts} V</text><text x="0" y="40" textAnchor="middle" style={{ fill: "#fff", fontSize: 20, fontWeight: 700 }}>−</text></g>
          {spots.map(([x, y], index) => (
            <g key={index} transform={`translate(${x} ${y})`}>
              <circle r={40 + 46 * glow} fill="url(#glow)" opacity={closed ? 0.25 + 0.75 * glow : 0} style={{ transition: "opacity 0.3s" }} />
              <circle r="27" fill={closed ? `color-mix(in srgb, #ffc640 ${Math.round(25 + 75 * glow)}%, #fff)` : "#fff"} stroke="#4a3039" strokeWidth="5" />
              <path d="M-13-13 13 13M13-13-13 13" stroke="#4a3039" strokeWidth="4" strokeLinecap="round" />
              <text className="s" x={series ? 0 : 40} y={series ? 52 : 5} textAnchor={series ? "middle" : "start"}>{ohms} Ω</text>
            </g>
          ))}
          <text className="s" x="200" y="366" textAnchor="middle">Switch {closed ? "closed" : "open"}</text>
        </svg>
      }
    >
      <button className={`btn ${closed ? "quiet" : ""}`} aria-pressed={closed} onClick={() => setClosed(!closed)}>{closed ? "Open the switch" : "Close the switch"}</button>
      <Choice label="Bulbs" value={bulbs} options={[[1, "1"], [2, "2"], [3, "3"]]} onChange={setBulbs} />
      <Choice label="Wiring" value={wiring} options={[["series", "Series"], ["parallel", "Parallel"]]} onChange={setWiring} />
      <Slider label="Battery" value={volts} min={1} max={12} unit=" V" onChange={setVolts} />
      <Slider label="Resistance of each bulb" value={ohms} min={2} max={12} unit=" Ω" onChange={setOhms} />
      <Reads items={[["Total resistance", `${fix(total, total % 1 ? 2 : 0)} Ω`], ["Battery current", `${fix(current, 2)} A`], ["Through each bulb", `${fix(each, 2)} A`]]} />
    </LabFrame>
  );
}

const MEDIA = [["1.00", "Air"], ["1.33", "Water"], ["1.50", "Glass"], ["2.42", "Diamond"]] as const;
const SHADE: Record<string, string> = { "1.00": "#ffffff", "1.33": "#cfe8f2", "1.50": "#c5dfe2", "2.42": "#ddd5ec" };

/** Light: refraction and total internal reflection. */
export function Light() {
  const [angle, setAngle] = useState(40);
  const [above, setAbove] = useState("1.00");
  const [below, setBelow] = useState("1.50");
  const ratio = (Number(above) / Number(below)) * Math.sin(rad(angle));
  const trapped = ratio > 1;
  const out = trapped ? null : (Math.asin(ratio) * 180) / Math.PI;
  const critical = Number(above) > Number(below) ? (Math.asin(Number(below) / Number(above)) * 180) / Math.PI : null;
  const at = (degrees: number, length: number, up: boolean, right: boolean): Point => [320 + (right ? 1 : -1) * Math.sin(rad(degrees)) * length, 210 + (up ? -1 : 1) * Math.cos(rad(degrees)) * length];
  const lamp = at(angle, 178, true, false);
  const mirror = at(angle, 178, true, true);
  const ray = out === null ? null : at(out, 184, false, true);
  const arc = (degrees: number, up: boolean, right: boolean, radius: number) => { const end = at(degrees, radius, up, right); return `M320 ${210 + (up ? -radius : radius)}A${radius} ${radius} 0 0 ${up === right ? 1 : 0} ${end[0]} ${end[1]}`; };
  const set = (value: number) => setAngle(clamp(Math.round(value), 0, 85));
  return (
    <LabFrame
      goals={[
        ["Send light into a new material without bending it.", angle === 0 && above !== below],
        ["Make light bend away from the dotted normal line.", out !== null && out > angle + 0.5],
        ["Trap all the light with total internal reflection.", trapped],
      ]}
      stage={
        <svg viewBox="0 0 640 420" role="img" aria-label={`Light meets the surface at ${angle} degrees. ${trapped ? "All of it reflects." : `It refracts at ${fix(out!)} degrees.`}`}>
          <rect width="640" height="210" rx="14" fill={SHADE[above]} style={{ transition: "fill 0.4s" }} /><rect y="210" width="640" height="210" rx="14" fill={SHADE[below]} style={{ transition: "fill 0.4s" }} />
          <path d="M0 210H640" stroke="#9b838c" strokeWidth="2" /><path d="M320 24V396" stroke="#6c565e" strokeWidth="2" strokeDasharray="4 8" />
          <text className="b" x="22" y="36">{MEDIA.find(([key]) => key === above)![1]}</text><text className="b" x="22" y="402">{MEDIA.find(([key]) => key === below)![1]}</text>
          <path d={`M320 210L${mirror.join(" ")}`} stroke={WINE} strokeWidth={trapped ? 7 : 3} strokeOpacity={trapped ? 1 : 0.22} strokeLinecap="round" />
          {ray && <path d={`M320 210L${ray.join(" ")}`} stroke={WINE} strokeWidth="7" strokeLinecap="round" />}
          <path d={`M${lamp.join(" ")}L320 210`} stroke={WINE} strokeWidth="7" strokeLinecap="round" />
          <path className="beam" d={`M${lamp.join(" ")}L320 210L${(ray ?? mirror).join(" ")}`} fill="none" stroke="#ffd36b" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 20" />
          {angle > 2 && <><path d={arc(angle, true, false, 58)} fill="none" stroke="#260a15" strokeWidth="2.5" /><text className="b" x={at(angle / 2, 86, true, false)[0]} y={at(angle / 2, 86, true, false)[1]} textAnchor="middle">{angle}°</text></>}
          {out !== null && out > 2 && <><path d={arc(out, false, true, 58)} fill="none" stroke="#260a15" strokeWidth="2.5" /><text className="b" x="306" y="276" textAnchor="end">{fix(out)}°</text></>}
          <g className="grab" tabIndex={0} role="slider" aria-label="Lamp angle" aria-valuemin={0} aria-valuemax={85} aria-valuenow={angle} transform={`translate(${lamp[0]} ${lamp[1]}) rotate(${-angle})`} onKeyDown={arrows((dx, dy) => set(angle - dx - dy))} {...drag((x, y) => set((Math.atan2(320 - x, 210 - y) * 180) / Math.PI))}>
            <circle r="46" fill="transparent" /><rect className="hit" x="-17" y="-28" width="34" height="42" rx="10" fill="#260a15" /><rect x="-11" y="10" width="22" height="9" rx="3" fill={AMBER} />
          </g>
        </svg>
      }
    >
      <Slider label="Angle of incidence" value={angle} min={0} max={85} unit="°" onChange={setAngle} />
      <label className="field">Light starts in<select className="input" value={above} onChange={(event) => setAbove(event.target.value)}>{MEDIA.map(([key, name]) => <option key={key} value={key}>{name} ({key})</option>)}</select></label>
      <label className="field">Light goes into<select className="input" value={below} onChange={(event) => setBelow(event.target.value)}>{MEDIA.map(([key, name]) => <option key={key} value={key}>{name} ({key})</option>)}</select></label>
      <Reads items={[["Angle of refraction", out === null ? "None" : `${fix(out)}°`], ["Critical angle", critical === null ? "None" : `${fix(critical)}°`]]} />
      <p className="small muted">The number beside each material is its refractive index. You can drag the lamp too.</p>
    </LabFrame>
  );
}

const SPEED = 340;

/** Sound: pitch, loudness and wavelength, with a real tone. */
export function Sound() {
  const [hertz, setHertz] = useState(440);
  const [loud, setLoud] = useState(50);
  const [phase, setPhase] = useState(0);
  const [moving, setMoving] = useState(() => !calm());
  const [playing, setPlaying] = useState(false);
  const audio = useRef<{ context: AudioContext; tone: OscillatorNode; gain: GainNode } | null>(null);
  useFrame(moving, (dt) => setPhase((old) => old + dt * 110));
  useEffect(() => {
    if (!audio.current) return;
    const { context, tone, gain } = audio.current;
    tone.frequency.setTargetAtTime(hertz, context.currentTime, 0.02);
    gain.gain.setTargetAtTime((loud / 100) ** 2 * 0.2, context.currentTime, 0.02);
  }, [hertz, loud, playing]);
  useEffect(() => () => void audio.current?.context.close(), []);
  const listen = () => {
    if (audio.current) {
      void audio.current.context.close();
      audio.current = null;
      return setPlaying(false);
    }
    const context = new AudioContext();
    const tone = context.createOscillator();
    const gain = context.createGain();
    gain.gain.value = 0;
    tone.frequency.value = hertz;
    tone.connect(gain).connect(context.destination);
    tone.start();
    audio.current = { context, tone, gain };
    setPlaying(true);
  };
  const metres = SPEED / hertz;
  const scale = 592 / 4;
  const wave = metres * scale;
  const turn = (x: number) => (2 * Math.PI * (x - phase)) / wave;
  const sway = (loud / 100) * Math.min(15, wave * 0.14);
  let dots = "";
  for (let row = 0; row < 6; row++) for (let x = row % 2 ? 4 : 0; x <= 592; x += 8) dots += `M${(24 + x + sway * Math.sin(turn(x))).toFixed(1)} ${44 + row * 17}h0`;
  let curve = "";
  for (let x = 0; x <= 592; x += 2) curve += `${x ? "L" : "M"}${24 + x} ${(268 + (loud / 100) * 62 * Math.cos(turn(x))).toFixed(1)}`;
  const crest = 24 + (((phase + wave / 2) % wave) + wave) % wave;
  return (
    <LabFrame
      goals={[
        ["Make a high, quiet sound: 800 Hz or more, loudness 30% or less.", hertz >= 800 && loud <= 30 && loud > 0],
        ["Make a wave that is exactly 1 m long.", metres === 1],
        ["Listen to a low, loud sound: 200 Hz or less, loudness 70% or more.", playing && hertz <= 200 && loud >= 70],
      ]}
      stage={
        <svg viewBox="0 0 640 380" role="img" aria-label={`Sound wave of ${hertz} hertz with a wavelength of ${fix(metres, 2)} metres`}>
          <rect x="8" y="14" width="624" height="146" rx="16" fill="#fff" /><path d={dots} stroke={WINE} strokeWidth="5" strokeLinecap="round" />
          <text className="s" x="24" y="182">Crowded air: compression. Thin air: rarefaction.</text>
          <path d="M24 268H616" stroke="#cdb8c0" strokeWidth="2" /><path d={curve} fill="none" stroke="#b36b00" strokeWidth="5" strokeLinejoin="round" />
          {crest + wave <= 618 && <><path d={`M${crest} 340H${crest + wave}M${crest} 332v16M${crest + wave} 332v16`} stroke="#260a15" strokeWidth="2.5" />{wave > 64 && <text className="b" x={crest + wave / 2} y="364" textAnchor="middle">{fix(metres, 2)} m</text>}</>}
        </svg>
      }
    >
      <Slider label="Frequency" value={hertz} min={100} max={1000} step={10} unit=" Hz" onChange={setHertz} />
      <Slider label="Loudness" value={loud} min={0} max={100} step={5} unit="%" onChange={setLoud} />
      <div className="row">
        <button className="btn" aria-pressed={playing} onClick={listen}>{playing ? <VolumeX size={18} aria-hidden /> : <Volume2 size={18} aria-hidden />}{playing ? "Stop sound" : "Hear it"}</button>
        <button className="btn quiet" onClick={() => setMoving(!moving)}>{moving ? "Freeze" : "Move"}</button>
      </div>
      <Reads items={[["Wavelength", `${fix(metres, 2)} m`], ["Speed in air", `${SPEED} m/s`]]} />
      <p className="small muted">Wavelength = speed ÷ frequency. The wave is slowed down so you can see it.</p>
    </LabFrame>
  );
}
