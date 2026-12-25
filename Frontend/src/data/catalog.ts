export const worlds = {
  explorers: "Little Explorers",
} as const;
export type World = keyof typeof worlds;
export type StudentWorld = World;
export const pages: Record<World, Record<string, string>> = {
  explorers: {
    home: "Learning village",
    subjects: "Subject adventures",
    map: "Chapter journey",
    lesson: "Lesson workspace",
    tutor: "AI tutor · Momo",
    voice: "Voice learning",
    storybook: "Storybook reader",
    visual: "Visual playground",
    quiz: "Adventure quiz",
    results: "Quiz results",
    rewards: "Castle builder",
    progress: "My progress",
  },
};
export const demos = [
  { id: "lkg", name: "Mira", grade: "LKG", world: "explorers" },
  { id: "class3", name: "Leo", grade: "3", world: "explorers" },
  { id: "class5", name: "Anya", grade: "5", world: "explorers" },
] as const;
export const boardNames = ["CBSE", "Tamil Nadu State Board"];
export const gradeName = (s: string) => (/^[0-9]+$/.test(s) ? "Class " + s : s);
export type Question = {
  q: string;
  choices: string[];
  answer: number;
  why: string;
};
export type Topic = {
  name: string;
  place: string;
  icon: string;
  chapters: string[];
  text: string[];
  questions: Question[];
};
const question = (
  q: string,
  choices: string[],
  answer: number,
  why: string,
) => ({ q, choices, answer, why });
export const topics: Topic[] = [
  {
    name: "Science",
    place: "Science Garden",
    icon: "flower1",
    chapters: [
      "Meet the plants",
      "Roots and stems",
      "Leaves and sunlight",
      "Water and growth",
      "Flowers and fruits",
      "Garden challenge",
    ],
    text: [
      "A seed holds the beginning of a new plant. With water, air and the right warmth, it can begin to grow.",
      "Roots anchor the plant and take up water. The stem supports the leaves and carries water upward.",
      "Leaves capture sunlight. A plant uses light, water and carbon dioxide to make sugars.",
      "Water moves from the roots into the stem and leaves. Too much water can leave roots without enough air.",
      "Flowers can develop into fruits that protect seeds. Animals and wind help spread seeds.",
      "Follow the journey from seed to flowering plant and explain what each part does.",
    ],
    questions: [
      question(
        "Which part takes up water from the soil?",
        ["Flower", "Root", "Leaf"],
        1,
        "Roots absorb water and anchor the plant.",
      ),
      question(
        "What does a leaf use to make food?",
        ["Sunlight", "Sand", "Moon rocks"],
        0,
        "Leaves use sunlight to make sugars.",
      ),
      question(
        "Where can a new plant begin?",
        ["In a pebble", "In a seed", "In a cloud"],
        1,
        "A seed contains a young plant.",
      ),
    ],
  },
  {
    name: "Mathematics",
    place: "Number Island",
    icon: "calculator",
    chapters: [
      "Counting seeds",
      "Making groups",
      "Adding together",
      "Taking away",
      "Repeating patterns",
      "Number challenge",
    ],
    text: [
      "Point to each seed once as you count. The last number tells you how many seeds you have.",
      "Equal groups have the same number of items. Two groups of three contain six items.",
      "Join two groups to find their total. Three seeds and two more make five.",
      "Take two leaves away from five. Three leaves remain.",
      "A pattern repeats a rule. After circle, square, circle, square comes another circle.",
      "Use counting, grouping and patterns to solve the island puzzles.",
    ],
    questions: [
      question(
        "Three seeds and two more make …",
        ["Four", "Five", "Six"],
        1,
        "Count on from three: four, five.",
      ),
      question(
        "What comes after 2, 4, 6?",
        ["7", "10", "8"],
        2,
        "The pattern adds two each time.",
      ),
      question(
        "Five leaves minus two leaves is …",
        ["Three", "Two", "Seven"],
        0,
        "Count back twice from five.",
      ),
    ],
  },
  {
    name: "English",
    place: "Story Forest",
    icon: "book",
    chapters: [
      "Meet the storyteller",
      "Naming words",
      "Action words",
      "Describe a scene",
      "Put events in order",
      "Story challenge",
    ],
    text: [
      "Stories have characters, places and events. Look for who is in the story and where they are.",
      "A noun names a person, place or thing. Garden, Momo and seed are nouns.",
      "A verb describes an action, such as run, read or grow.",
      "Adjectives tell us more about a noun. A tiny green leaf has two describing words.",
      "Use first, next and finally to put events in order.",
      "Retell the little seed story in your own words.",
    ],
    questions: [
      question(
        "Which word names a place?",
        ["Run", "Garden", "Tiny"],
        1,
        "Garden is a noun naming a place.",
      ),
      question(
        "Find the action word.",
        ["Grow", "Leaf", "Blue"],
        0,
        "Grow describes an action.",
      ),
      question(
        "Which word describes a leaf?",
        ["The", "And", "Green"],
        2,
        "Green describes the colour of a leaf.",
      ),
    ],
  },
];
export const subjectIds = (world: World) =>
  world === "explorers" ? [0, 1, 2] : [];
export const story = [
  [
    "Beneath the garden",
    "A little seed rests in a pocket of soil. Inside its coat, a tiny plant is waiting.",
  ],
  [
    "A rainy morning",
    "Rain patters on the garden. Water soaks into the soil and softens the seed coat.",
  ],
  [
    "Here comes the sun",
    "Sunshine warms the earth. With water, air and warmth, the seed begins to wake.",
  ],
  [
    "Roots reach down",
    "A small root breaks through the coat. It grows down into the soil to gather water.",
  ],
  [
    "A shoot reaches up",
    "A shoot pushes toward the light. Two green leaves unfold and begin making food.",
  ],
  [
    "A flower opens",
    "At last a bright flower opens. A butterfly visits, and the garden comes alive.",
  ],
];
