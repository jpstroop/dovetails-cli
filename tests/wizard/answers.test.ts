import type { Design } from "dovetail-designer/core";
import type { Question } from "dovetail-designer/core";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { NO_ANSWERS } from "../../src/wizard/answers.ts";
import { answersOf } from "../../src/wizard/answers.ts";
import { isAnswered } from "../../src/wizard/answers.ts";
import { START } from "../support/questions.ts";
import { questionOf } from "../support/questions.ts";

const RANGED: Design = { ...START, layout: { type: "random", samePins: false } };
const SAME: Design = { ...START, layout: { type: "random" } };
const CUSTOM: Design = { ...START, layout: { type: "custom", pinWidths: [5, 10, 5] } };

function tails(count: number | undefined): Question {
  const design: Design = { ...START, layout: { type: "even", tails: count } };
  return questionOf("layout", design, "Tails", "number");
}

function tailWood(species: string | undefined): Question {
  return questionOf("size", { ...START, tailBoard: { species } }, "Tail board wood", "wood");
}

describe("isAnswered", () => {
  it("is false for a question that hasn't been asked", () => {
    expect(isAnswered(tails(4), NO_ANSWERS)).toBe(false);
    expect(isAnswered(tails(4), answersOf([tailWood("oak")]))).toBe(false);
  });

  it.each<[string, Question, Question, boolean]>([
    ["a number kept", tails(4), tails(4), true],
    ["a number set by another answer", tails(4), tails(6), true],
    ["a number cleared", tails(4), tails(undefined), false],
    ["a number left to its suggestion", tails(undefined), tails(undefined), true],
    ["a suggestion set by another answer", tails(undefined), tails(6), true],
    ["a wood kept", tailWood("mahogany"), tailWood("mahogany"), true],
    ["a wood cleared", tailWood("mahogany"), tailWood(undefined), false],
    [
      "a choice kept",
      questionOf("layout", START, "Layout type", "choice"),
      questionOf("layout", START, "Layout type", "choice"),
      true,
    ],
    [
      "another choice made in its place",
      questionOf("layout", SAME, "Layout type", "choice"),
      questionOf("layout", START, "Layout type", "choice"),
      false,
    ],
    [
      "a check box kept",
      questionOf("layout", RANGED, "All pins the same width", "check"),
      questionOf("layout", RANGED, "All pins the same width", "check"),
      true,
    ],
    [
      "a check box reset",
      questionOf("layout", RANGED, "All pins the same width", "check"),
      questionOf("layout", SAME, "All pins the same width", "check"),
      false,
    ],
    [
      "an action turned down",
      questionOf("layout", CUSTOM, "Add a tail", "action"),
      questionOf("layout", CUSTOM, "Add a tail", "action"),
      true,
    ],
  ])("judges %s by whether the answer given still holds", (_, before, now, answered) => {
    expect(isAnswered(now, answersOf([before]))).toBe(answered);
  });
});
