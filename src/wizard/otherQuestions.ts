import type { Design } from "dovetail-designer/core";
import type { Question } from "dovetail-designer/core";
import type { SummaryLine } from "dovetail-designer/core";
import type { Asked } from "./walkScreen.ts";
import { NONE_ASKED } from "./walkScreen.ts";
import { questionsOf } from "./walkScreen.ts";

/** The designer's label for the summary line that shares the size screen with the size. */
const BOARDS_LABEL = "Boards";

function isAboutBoards(question: Question): boolean {
  return (
    question.kind === "wood" || (question.kind === "number" && question.quantity === "thickness")
  );
}

/**
 * The labels of the questions on a summary line's screen that belong to another line, to leave out
 * when changing this one. Only the size screen has two lines: the boards have the thicknesses and
 * woods, and the size has the rest.
 */
export function otherQuestions({ screen, label }: SummaryLine, design: Design): Asked {
  if (screen !== "size") {
    return NONE_ASKED;
  }
  const boards = label === BOARDS_LABEL;
  return new Set(
    questionsOf(screen, design)
      .filter((question) => isAboutBoards(question) !== boards)
      .map((question) => question.label),
  );
}
