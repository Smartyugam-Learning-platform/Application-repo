import { useState } from "react";
import { AMBER, LabFrame, Reads, Stepper, WINE } from "./kit";

const ELEMENTS = [["H", "Hydrogen"], ["He", "Helium"], ["Li", "Lithium"], ["Be", "Beryllium"], ["B", "Boron"], ["C", "Carbon"], ["N", "Nitrogen"], ["O", "Oxygen"], ["F", "Fluorine"], ["Ne", "Neon"], ["Na", "Sodium"], ["Mg", "Magnesium"], ["Al", "Aluminium"], ["Si", "Silicon"], ["P", "Phosphorus"], ["S", "Sulphur"], ["Cl", "Chlorine"], ["Ar", "Argon"], ["K", "Potassium"], ["Ca", "Calcium"]];
const ROOM = [2, 8, 8, 2];

/** Atomic structure: build any of the first 20 elements. */
export function Atom() {
  const [protons, setProtons] = useState(1);
  const [neutrons, setNeutrons] = useState(0);
  const [electrons, setElectrons] = useState(1);
  const [symbol, name] = ELEMENTS[protons - 1];
  const charge = protons - electrons;
  const sign = charge === 0 ? "" : `${Math.abs(charge) > 1 ? Math.abs(charge) : ""}${charge > 0 ? "+" : "−"}`;
  let left = electrons;
  const shells = ROOM.map((room) => { const here = Math.min(room, left); left -= here; return here; }).filter(Boolean);
  const count = protons + neutrons;
  // Spread protons evenly among the neutrons, packed in a spiral.
  const balls = Array.from({ length: count }, (_, index) => {
    const turn = index * 2.39996;
    const radius = 7.4 * Math.sqrt(index + (count > 1 ? 0.35 : 0));
    return { x: 320 + radius * Math.cos(turn), y: 200 + radius * Math.sin(turn), proton: Math.floor(((index + 1) * protons) / count) > Math.floor((index * protons) / count) };
  });
  return (
    <LabFrame
      goals={[
        ["Build heavy hydrogen: one proton, one neutron and one electron.", protons === 1 && neutrons === 1 && electrons === 1],
        ["Build a carbon atom with mass number 12.", protons === 6 && neutrons === 6 && electrons === 6],
        ["Turn sodium into an ion with a charge of 1+.", protons === 11 && charge === 1],
      ]}
      stage={
        <svg viewBox="0 0 640 400" role="img" aria-label={`${name} with ${protons} protons, ${neutrons} neutrons and electrons arranged ${shells.join(", ") || "none"}`}>
          {shells.map((here, shell) => {
            const radius = 74 + shell * 36;
            return (
              <g key={shell}>
                <circle cx="320" cy="200" r={radius} fill="none" stroke="#d9c5cd" strokeWidth="2.5" />
                <g style={{ transformOrigin: "320px 200px", animation: `spin ${14 + shell * 9}s linear infinite ${shell % 2 ? "reverse" : ""}` }}>
                  {Array.from({ length: here }, (_, index) => { const turn = (2 * Math.PI * index) / here - Math.PI / 2; return <circle key={index} cx={320 + radius * Math.cos(turn)} cy={200 + radius * Math.sin(turn)} r="9" fill={AMBER} stroke="#fff" strokeWidth="2.5" />; })}
                </g>
              </g>
            );
          })}
          {balls.map((ball, index) => <circle key={index} cx={ball.x} cy={ball.y} r="8" fill={ball.proton ? WINE : "#8f7a82"} stroke="#fff" strokeWidth="1.5" />)}
          <g transform="translate(10 20)"><rect width="128" height="118" rx="18" fill="#fff" stroke="#eadfe3" /><text className="s" x="14" y="26">{protons}</text><text className="b" x="64" y="72" textAnchor="middle" style={{ fontSize: 38, fill: WINE }}>{symbol}{sign && <tspan dy="-16" style={{ fontSize: 23 }}>{sign}</tspan>}</text><text className="s" x="64" y="101" textAnchor="middle">{name}</text></g>
          <g transform="translate(502 32)">{[["Proton", WINE], ["Neutron", "#8f7a82"], ["Electron", AMBER]].map(([text, fill], index) => <g key={text} transform={`translate(0 ${index * 29})`}><circle r="8" cx="8" cy="0" fill={fill} /><text x="26" y="5">{text}</text></g>)}</g>
        </svg>
      }
    >
      <Stepper label="Protons" value={protons} min={1} max={20} onChange={setProtons} />
      <Stepper label="Neutrons" value={neutrons} max={22} onChange={setNeutrons} />
      <Stepper label="Electrons" value={electrons} max={20} onChange={setElectrons} />
      <Reads items={[["Atomic number", protons], ["Mass number", count], ["Charge", charge ? `${Math.abs(charge)}${charge > 0 ? "+" : "−"}` : "0"], ["Shells", shells.join(", ") || "Empty"]]} />
      <p className="small muted">Protons decide the element. Electrons decide the charge.</p>
    </LabFrame>
  );
}
