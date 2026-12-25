import { topics as original } from "../data/catalog";
import { classes } from "../curriculum/classes";
import type { Grade } from "../curriculum/config";
import { primary } from "../curriculum/primary";

// Both boards use the local samples until verified lesson data is supplied.
export function getCurriculum({
  grade,
  board,
}: {
  grade: Grade;
  board: string;
}) {
  const config = classes.find((c) => c.grade === grade);
  if (!config) throw new Error("This class is unavailable.");
  const topics = original.map((subject, i) => primary(grade, subject, i));
  return { config, board, topics, ids: config.subjects };
}
