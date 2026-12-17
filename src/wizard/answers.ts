import type { Question } from "dovetail-designer/core";

type Answer = string | number | boolean | undefined;

/**
 * What each question asked so far, by its label, was left at: its answer, or undefined for one
 * left to follow its suggestion.
 */
export type Answers = ReadonlyMap<string, Answer>;

/** No questions asked yet. */
export const NO_ANSWERS: Answers = new Map();

function answerOf(question: Question): Answer {
  switch (question.kind) {
    case "number":
    case "wood":
      return question.value;
    case "choice":
      return question.chosen;
    case "check":
      return question.checked;
    case "action":
      return undefined;
  }
}

/** The answers these questions now have. */
export function answersOf(questions: ReadonlyArray<Question>): Answers {
  return new Map(questions.map((question) => [question.label, answerOf(question)]));
}

/**
 * Whether a question has been asked and what was answered still holds. An answer is lost when
 * another one clears it, as a new layout type clears the number of tails, or makes another choice
 * in its place. A number given in its place by another question holds, as when one thickness sets
 * both boards.
 */
export function isAnswered(question: Question, answers: Answers): boolean {
  if (!answers.has(question.label)) {
    return false;
  }
  const given = answers.get(question.label);
  const now = answerOf(question);
  return question.kind === "number" || question.kind === "wood"
    ? given === undefined || now !== undefined
    : now === given;
}
