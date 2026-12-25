import type { World } from "./catalog";

// The first links in each section are pinned for everyday use.
type Section = [label: string, tools: string[], pinned: number];
export const sections: Record<World, Section[]> = {
  explorers: [
    ["Learn", ["home", "subjects", "map", "lesson"], 4],
    ["Explore", ["tutor", "voice", "storybook", "visual"], 4],
    ["Play and progress", ["quiz", "rewards", "progress", "results"], 4],
  ],
};
export const guide: Record<World, Record<string, string>> = {
  explorers: {
    home: "Say hello to Momo and choose a place to play.",
    subjects: "Pick a place to learn numbers, words or science.",
    map: "Tap a numbered stop to start a lesson.",
    lesson: "Read or listen, then tap Mark complete.",
    tutor: "Ask Momo for a clue or an explanation.",
    voice: "Talk to Momo and listen to the answer.",
    storybook: "Turn the pages and follow the story.",
    visual: "Try a puzzle or play with shapes.",
    quiz: "Finish a quiz to unlock a castle part for this subject.",
    results: "See which answers you got right and try again.",
    rewards:
      "Earn parts by studying, build your castle and play a memory game.",
    progress: "See what you’ve finished in each subject.",
  },
};
