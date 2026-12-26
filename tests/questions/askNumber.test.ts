import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { askNumber } from "../../src/questions/askNumber.ts";
import { START } from "../support/questions.ts";
import { questionOf } from "../support/questions.ts";
import { scriptedTerminal } from "../support/scriptedTerminal.ts";

const HALF_BLIND = questionOf("joint", START, "Joint type", "choice").choices.find(
  ({ value }) => value === "half_blind",
);

describe("askNumber", () => {
  it("shows the value in the design's units and takes the answer typed", async () => {
    const terminal = scriptedTerminal(["8"]);
    const design = await askNumber(terminal, questionOf("size", START, "Width", "number"), START);
    expect(terminal.prompts()).toEqual(['Width [6"]: ']);
    expect(design.width).toBeCloseTo(203.2);
  });

  it("reads lengths as the app does, such as fractions and millimeters", async () => {
    const width = questionOf("size", START, "Width", "number");
    const metric = { ...START, units: "mm" } as const;
    expect((await askNumber(scriptedTerminal(["7 1/2"]), width, START)).width).toBeCloseTo(190.5);
    expect((await askNumber(scriptedTerminal(["200mm"]), width, START)).width).toBeCloseTo(200);
    expect((await askNumber(scriptedTerminal(["150"]), width, metric)).width).toBeCloseTo(150);
  });

  it("shows a length as it is typed, so that typing what it shows answers the same", async () => {
    const wide = { ...START, width: 38.1 };
    const question = questionOf("size", wide, "Width", "number");
    const terminal = scriptedTerminal(['1 1/2"']);
    const design = await askNumber(terminal, question, wide);
    expect(terminal.prompts()).toEqual(['Width [1 1/2"]: ']);
    expect(design.width).toBeCloseTo(38.1);
  });

  it("leaves the design as it is for Enter", async () => {
    const width = await askNumber(
      scriptedTerminal([""]),
      questionOf("size", START, "Width", "number"),
      START,
    );
    expect(width).toBe(START);
    const slope = await askNumber(
      scriptedTerminal([""]),
      questionOf("size", START, "Slope", "number"),
      START,
    );
    expect(slope.slope).toBeUndefined();
  });

  it("shows the suggestion a question follows, and keeps following it for Enter", async () => {
    const terminal = scriptedTerminal([""]);
    const question = questionOf("size", START, "Tail board thickness", "number");
    const design = await askNumber(terminal, question, START);
    expect(terminal.prompts()).toEqual(['Tail board thickness [3/4"]: ']);
    expect(design.tailBoard.thickness).toBeUndefined();
  });

  it("asks without a value when there is none to show", async () => {
    const question = { ...questionOf("size", START, "Width", "number"), value: undefined };
    const terminal = scriptedTerminal(["", "5"]);
    const design = await askNumber(terminal, question, START);
    expect(terminal.prompts()).toEqual(["Width: ", "Width: "]);
    expect(design.width).toBeCloseTo(127);
  });

  it("refuses text it can't read with the app's message, and asks again", async () => {
    const terminal = scriptedTerminal(["wide", "6"]);
    await askNumber(terminal, questionOf("size", START, "Width", "number"), START);
    expect(terminal.transcript()[1]).toBe(
      'Cannot read "wide" as a length; use forms like 0.75, 3⁄4 or 1-1⁄2',
    );
    expect(terminal.prompts()).toHaveLength(2);
  });

  it("refuses an answer that doesn't work with the problem the app shows, and asks again", async () => {
    const terminal = scriptedTerminal(["0", "5"]);
    const design = await askNumber(terminal, questionOf("layout", START, "Tails", "number"), START);
    expect(terminal.transcript()[1]).toBe("Must be a whole number of at least 1");
    expect(design.layout).toEqual({ type: "even", tails: 5 });
  });

  it("refuses a length the app refuses beside its field, such as a lap of nothing", async () => {
    const design = HALF_BLIND?.choose();
    if (design === undefined) {
      throw new Error("No half-blind joint.");
    }
    const terminal = scriptedTerminal(["0", "1/4"]);
    const lapped = await askNumber(terminal, questionOf("joint", design, "Lap", "number"), START);
    expect(terminal.transcript()[1]).toBe("Must be greater than zero");
    expect(lapped.joint).toEqual({ ...design.joint, lap: 6.35 });
  });
});
