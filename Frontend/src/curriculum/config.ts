import { boardNames, gradeName, pages } from "../data/catalog";

export type Grade = "LKG" | "UKG" | "1" | "2" | "3" | "4" | "5";

export function defineClass(options: {
  grade: Grade;
  subjects: number[];
  complexity: string;
}) {
  const { grade } = options;
  return {
    ...options,
    id: Number(grade) ? "class-" + grade.padStart(2, "0") : grade.toLowerCase(),
    displayName: gradeName(grade),
    world: "explorers" as const,
    boards: boardNames,
    features: Object.keys(pages.explorers),
    modes: ["Stories", "Voice", "Games", "Quiz"],
  };
}
export type ClassConfig = ReturnType<typeof defineClass>;
