import type { Topic } from "../data/catalog";
import type { Grade } from "./config";

// Each opening lesson fits the original six-stop map. Class 3 keeps the original set.
type Starter = [
  title: string,
  lesson: string,
  prompt: string,
  choices: string[],
  answer: number,
];
const starters: Partial<Record<Grade, Starter[]>> = {
  LKG: [
    [
      "Spot the seed",
      "A seed can grow into a plant.",
      "Which can grow?",
      ["Stone", "Seed"],
      1,
    ],
    [
      "One and two",
      "One seed and one more make two.",
      "One and one make…",
      ["Two", "Five"],
      0,
    ],
    [
      "First sounds",
      "Sun starts with the sound s.",
      "Find the first letter of sun.",
      ["M", "S"],
      1,
    ],
  ],
  UKG: [
    [
      "Water the seed",
      "A seed needs water to start growing.",
      "What does a seed need?",
      ["Water", "Paint"],
      0,
    ],
    [
      "Count to five",
      "Four seeds and one more make five.",
      "What comes after four?",
      ["Three", "Five"],
      1,
    ],
    [
      "Words that rhyme",
      "Sun and fun end with the same sound.",
      "What rhymes with sun?",
      ["Fun", "Leaf"],
      0,
    ],
  ],
  "1": [
    [
      "Living things",
      "A seed can grow into a plant, but a stone cannot.",
      "Which is a living thing?",
      ["Plant", "Stone", "Cup"],
      0,
    ],
    [
      "Counting on",
      "Start at six and count two steps to reach eight.",
      "What is six plus two?",
      ["Seven", "Eight", "Nine"],
      1,
    ],
    [
      "A complete sentence",
      "Start a sentence with a capital letter.",
      "Which word can start a sentence?",
      ["we", "it", "We"],
      2,
    ],
  ],
  "2": [
    [
      "What seeds need",
      "A seed needs air, water and suitable warmth to sprout.",
      "Which helps a seed sprout?",
      ["Glue", "Water", "Ice"],
      1,
    ],
    [
      "Tens and ones",
      "Twenty-three has two tens and three ones.",
      "How many tens are in 23?",
      ["Two", "Three", "Five"],
      0,
    ],
    [
      "One and many",
      "Add s to seed to name more than one seed.",
      "Choose the plural.",
      ["Seed", "Seeds", "Seeding"],
      1,
    ],
  ],
  "4": [
    [
      "Inside a seed",
      "A seed coat protects the tiny embryo inside until conditions allow it to grow.",
      "What protects the embryo?",
      ["Root hair", "Petal", "Seed coat"],
      2,
    ],
    [
      "Sharing equally",
      "Share 24 seeds equally between six pots. Each pot receives four seeds.",
      "What is 24 divided by 6?",
      ["4", "6", "8"],
      0,
    ],
    [
      "Main idea",
      "The main idea tells what a passage is mostly about. Repeated details help you identify it.",
      "What summarises a passage?",
      ["First letter", "Main idea", "Punctuation"],
      1,
    ],
  ],
  "5": [
    [
      "A fair test",
      "To investigate water and germination, vary the water but keep seed type and temperature the same.",
      "What should change in a test of water supply?",
      ["Seed type", "Temperature", "Water amount"],
      2,
    ],
    [
      "Fractions of a group",
      "To find three quarters of 20 seeds, divide by four and multiply by three.",
      "What is three quarters of 20?",
      ["5", "15", "10"],
      1,
    ],
    [
      "Making inferences",
      "A reader can infer that rain fell from clues such as puddles and wet leaves.",
      "Which detail suggests recent rain?",
      ["Fresh puddles", "Dry sand", "A book"],
      0,
    ],
  ],
};
export function primary(grade: Grade, subject: Topic, id: number): Topic {
  const entry = starters[grade]?.[id];
  if (!entry) return subject;
  const [title, lesson, q, choices, answer] = entry;
  return {
    ...subject,
    chapters: [title, ...subject.chapters.slice(1)],
    text: [lesson, ...subject.text.slice(1)],
    questions: [
      { q, choices, answer, why: lesson },
      ...subject.questions.slice(1),
    ],
  };
}
