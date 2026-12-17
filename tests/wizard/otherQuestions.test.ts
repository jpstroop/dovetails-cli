import type { Design } from "dovetail-designer/core";
import { wizardSummary } from "dovetail-designer/core";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { otherQuestions } from "../../src/wizard/otherQuestions.ts";
import { START } from "../support/questions.ts";

const MITERED: Design = { ...START, joint: { type: "mitered", bottom: 19.05 } };
const SIZE = ["Width", "Slope"];
const WOODS = ["Tail board wood", "Pin board wood"];
const BOARDS = ["Tail board thickness", "Tail board wood", "Pin board thickness", "Pin board wood"];

function othersOf(design: Design): Readonly<Record<string, ReadonlyArray<string>>> {
  return Object.fromEntries(
    wizardSummary(design).map((line) => [line.label, [...otherQuestions(line, design)]]),
  );
}

describe("otherQuestions", () => {
  it("leaves the boards out of the size and the size out of the boards, and nothing else", () => {
    expect(othersOf(START)).toEqual({ Joint: [], Size: BOARDS, Boards: SIZE, Layout: [] });
  });

  it("counts one thickness for both boards as the boards'", () => {
    expect(othersOf(MITERED)).toEqual({
      Joint: [],
      Size: ["Board thickness (both boards)", ...WOODS],
      Boards: SIZE,
      Layout: [],
    });
  });
});
