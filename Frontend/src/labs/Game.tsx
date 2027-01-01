import { Check, RotateCcw } from "lucide-react";
import { useContext, useState, type ReactNode } from "react";
import { GAMES, type Round } from "./games";
import { LabId } from "./kit";
import { addResult, useResults } from "./results";

function shuffle<T>(list: readonly T[]): T[] {
  const out = [...list];
  for (let index = out.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [out[index], out[other]] = [out[other], out[index]];
  }
  // Never hand out the answer: move the first card when nothing changed.
  return out.every((item, index) => item === list[index]) ? [...out.slice(1), out[0]] : out;
}

type Say = (right: boolean, text: string) => void;
interface Play<Kind extends Round["kind"]> { round: Extract<Round, { kind: Kind }>; say: Say; finish: () => void }

function Match({ round, say, finish }: Play<"match">) {
  const [answers] = useState(() => shuffle(round.pairs.map((pair) => pair[1])));
  const [solved, setSolved] = useState<string[]>([]);
  const [picked, setPicked] = useState(round.pairs[0][0]);
  const [wrong, setWrong] = useState("");
  const choose = (answer: string) => {
    if (!picked) return;
    if (round.pairs.find((pair) => pair[0] === picked)![1] !== answer) {
      setWrong(answer);
      return say(false, `“${picked}” does not go with “${answer}”. Try another one.`);
    }
    const now = [...solved, picked];
    setWrong("");
    setSolved(now);
    setPicked(round.pairs.find((pair) => !now.includes(pair[0]))?.[0] ?? "");
    say(true, `${picked}: ${answer}`);
    if (now.length === round.pairs.length) finish();
  };
  const owner = (answer: string) => round.pairs.find((pair) => pair[1] === answer && solved.includes(pair[0]))?.[0];
  const number = (left: string) => round.pairs.findIndex((pair) => pair[0] === left) + 1;
  return (
    <div className="g-match">
      <div role="group" aria-label="Pick one">
        {round.pairs.map(([left]) => (
          <button key={left} type="button" className={`g-card ${solved.includes(left) ? "ok" : ""}`} aria-pressed={left === picked} disabled={solved.includes(left)} onClick={() => setPicked(left)}>
            <i aria-hidden>{number(left)}</i>{left}
          </button>
        ))}
      </div>
      <div role="group" aria-label="Its match">
        {answers.map((answer) => {
          const left = owner(answer);
          return (
            <button key={answer} type="button" className={`g-card ${left ? "ok" : answer === wrong ? "no" : ""}`} disabled={Boolean(left)} onAnimationEnd={() => setWrong("")} onClick={() => choose(answer)}>
              <i aria-hidden>{left ? number(left) : ""}</i>{answer}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Sort({ round, say, finish }: Play<"sort">) {
  const [cards] = useState(() => shuffle(round.cards));
  const [placed, setPlaced] = useState<string[]>([]);
  const [picked, setPicked] = useState(cards[0][0]);
  const [wrong, setWrong] = useState(-1);
  const left = cards.filter(([text]) => !placed.includes(text));
  const put = (bin: number) => {
    const card = left.find(([text]) => text === picked);
    if (!card) return;
    if (card[1] !== bin) {
      setWrong(bin);
      return say(false, `“${picked}” does not belong in “${round.bins[bin]}”. Try another group.`);
    }
    const now = [...placed, picked];
    setWrong(-1);
    setPlaced(now);
    setPicked(left.find(([text]) => text !== picked)?.[0] ?? "");
    say(true, `${picked}: ${round.bins[bin]}`);
    if (now.length === cards.length) finish();
  };
  return (
    <>
      <div className="g-tray" role="group" aria-label="Cards to sort">
        {left.map(([text]) => (
          <button key={text} type="button" className="g-card" aria-pressed={text === picked} draggable onDragStart={(event) => { event.dataTransfer.setData("text/plain", text); setPicked(text); }} onClick={() => setPicked(text)}>{text}</button>
        ))}
      </div>
      <div className="g-bins">
        {round.bins.map((name, bin) => (
          <button key={name} type="button" className={`g-bin ${wrong === bin ? "no" : ""}`} disabled={!left.length} onAnimationEnd={(event) => event.target === event.currentTarget && setWrong(-1)} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); put(bin); }} onClick={() => put(bin)}>
            <strong>{name}</strong>
            <span>{placed.filter((text) => cards.some((card) => card[0] === text && card[1] === bin)).map((text) => <em key={text}>{text}</em>)}</span>
          </button>
        ))}
      </div>
    </>
  );
}

function Order({ round, say, finish }: Play<"order">) {
  const [cards] = useState(() => shuffle(round.steps));
  const [count, setCount] = useState(0);
  const [wrong, setWrong] = useState("");
  const choose = (step: string) => {
    if (step !== round.steps[count]) {
      setWrong(step);
      return say(false, `“${step}” does not come ${count ? `right after “${round.steps[count - 1]}”` : "first"}. Try another one.`);
    }
    setWrong("");
    setCount(count + 1);
    say(true, `${count + 1}. ${step}`);
    if (count + 1 === round.steps.length) finish();
  };
  return (
    <>
      <div className="g-tray" role="group" aria-label={count ? "What comes next?" : "What comes first?"}>
        {cards.filter((step) => round.steps.indexOf(step) >= count).map((step) => <button key={step} type="button" className={`g-card ${step === wrong ? "no" : ""}`} onAnimationEnd={() => setWrong("")} onClick={() => choose(step)}>{step}</button>)}
      </div>
      <ol className="g-line">{round.steps.map((step, index) => <li key={step} className={index < count ? "ok" : index === count ? "now" : ""}><i aria-hidden>{index + 1}</i><span>{index < count ? step : <span className="sr">Empty</span>}</span></li>)}</ol>
    </>
  );
}

const HOW = { match: "Pick one on the left, then tap its match.", sort: "Pick a card, then tap its group. You can also drag it.", order: "Tap the cards in the right order." };

export default function Game() {
  const id = useContext(LabId)!;
  const { rounds } = GAMES.find((game) => game.chapter === id)!;
  const done = useResults()[id] ?? [];
  const [at, setAt] = useState(() => Math.max(0, rounds.findIndex((_, index) => !done.includes(index))));
  const [turn, setTurn] = useState(0);
  const [note, setNote] = useState<{ right: boolean; text: string } | null>(null);
  const [misses, setMisses] = useState(0);
  const [over, setOver] = useState(false);
  const round = rounds[at];
  const open = (index: number) => {
    setAt(index);
    setTurn(turn + 1);
    setNote(null);
    setMisses(0);
    setOver(false);
  };
  const play = {
    say: (right: boolean, text: string) => {
      setNote({ right, text });
      if (!right) setMisses((old) => old + 1);
    },
    finish: () => {
      setOver(true);
      addResult(id, [at]);
    },
  };
  let board: ReactNode;
  if (round.kind === "match") board = <Match key={turn} round={round} {...play} />;
  else if (round.kind === "sort") board = <Sort key={turn} round={round} {...play} />;
  else board = <Order key={turn} round={round} {...play} />;
  const tamil = id.startsWith("tamil") ? "ta" : undefined;
  return (
    <div className="panel game">
      <div className="row spread">
        <div className="seg" role="group" aria-label="Rounds">
          {rounds.map((_, index) => <button key={index} type="button" aria-pressed={index === at} onClick={() => open(index)}>{done.includes(index) && <Check size={15} strokeWidth={3.5} aria-label="Done" />}Round {index + 1}</button>)}
        </div>
        <button className="btn quiet small" type="button" aria-label="Start again" onClick={() => open(at)}><RotateCcw size={16} aria-hidden /><span className="word">Start again</span></button>
      </div>
      <div><h3 lang={tamil}>{round.ask}</h3><p className="muted small">{HOW[round.kind]}</p></div>
      <div className="g-board" lang={tamil}>{board}</div>
      <div className={`g-note ${over ? "won" : note ? (note.right ? "good" : "bad") : ""}`} role="status">
        {over ? (
          <>
            <strong>{misses === 0 ? "All correct on the first try!" : `Solved, with ${misses} wrong ${misses === 1 ? "try" : "tries"}.`}</strong>
            {at < rounds.length - 1 && <button className="btn small" type="button" onClick={() => open(at + 1)}>Go to round {at + 2}</button>}
          </>
        ) : note && <span lang={tamil}>{note.right && <Check size={17} strokeWidth={3} aria-hidden />}{note.text}</span>}
      </div>
    </div>
  );
}
