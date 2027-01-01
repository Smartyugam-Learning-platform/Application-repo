import { lazy } from "react";
import { GAMES, type Game } from "./games";
import { LABS, type Lab } from "./registry";

const View = lazy(() => import("./Game"));
const SUBJECTS = ["science", "maths", "social", "english", "tamil"] as const;
const subjectOf = (chapter: string) => chapter.split("-")[0] as Lab["subject"];

/** Three cards from the activity, shown as its picture. */
function peek({ chapter, rounds }: Game) {
  const words = rounds.flatMap((round) => (round.kind === "match" ? round.pairs.flat() : round.kind === "sort" ? round.cards.map((card) => card[0]) : round.steps));
  const short = [...new Set(words)].filter((word) => word.length <= 18);
  return <span className="peek" data-s={subjectOf(chapter)} aria-hidden>{[0, Math.floor(short.length / 2), short.length - 1].map((at) => <i key={at}>{short[at]}</i>)}</span>;
}

/** Every experiment and activity, in textbook order. */
export const ACTIVITIES: Lab[] = [
  ...LABS,
  ...GAMES.map((game): Lab => ({ id: game.chapter, chapter: game.chapter, subject: subjectOf(game.chapter), title: game.title, question: game.question, art: peek(game), View })),
].sort((one, two) => SUBJECTS.indexOf(one.subject) - SUBJECTS.indexOf(two.subject) || one.chapter.localeCompare(two.chapter));

/** A simulation has a model to change. An activity is a set of cards. */
export const isSimulation = (lab: Lab) => lab.life !== undefined;
export const labFor = (chapter: string) => ACTIVITIES.find((lab) => lab.chapter === chapter);
