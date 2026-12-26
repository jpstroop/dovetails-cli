import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Created } from "../../src/wizard/walkWizard.ts";
import { walkWizard } from "../../src/wizard/walkWizard.ts";
import { START } from "../support/questions.ts";
import { scriptedTerminal } from "../support/scriptedTerminal.ts";

const never = (): number => {
  throw new Error("Nothing should be picked at random.");
};

const JOINT = ["", "", ""];
const SIZE = ["", "", "", "", "", ""];
const LAYOUT = ["", "", "", ""];
const FIRST = [...JOINT, ...SIZE, ...LAYOUT, "Drawer"];
const DONE = ["", ""];
const GRADUATED = [...JOINT, ...SIZE, "graduated", "5", "1/2", "", "", "Box"];
const TO_SECRET_MITERED = ["2", "", "5", "", "", ""];

interface Changed {
  readonly created: Created;
  /** The steps shown and the prompts asked after the first summary. */
  readonly steps: ReadonlyArray<string>;
  readonly prompts: ReadonlyArray<string>;
}

async function changed(
  first: ReadonlyArray<string>,
  answers: ReadonlyArray<string>,
): Promise<Changed> {
  const terminal = scriptedTerminal([...first, ...answers, ...DONE]);
  const created = await walkWizard(terminal, START, never);
  expect(terminal.left()).toBe(0);
  const shown = terminal.transcript();
  const summary = shown.findIndex((line) => line.startsWith("  1. Create design"));
  return {
    created,
    steps: shown.slice(summary).filter((line) => line.startsWith("Step ")),
    prompts: terminal.prompts().slice(first.length + 1),
  };
}

describe("walkWizard", () => {
  it("walks through every screen in turn, offering the suggestions, then creates the design", async () => {
    const terminal = scriptedTerminal([...JOINT, ...SIZE, ...LAYOUT, "", ""]);
    const created = await walkWizard(terminal, START, never);
    expect(terminal.transcript()[0]).toBe("New design");
    expect(terminal.transcript().filter((line) => line.startsWith("Step "))).toEqual([
      "Step 1 of 4: Joint",
      "Step 2 of 4: Size and boards",
      "Step 3 of 4: Layout",
      "Step 4 of 4: Name",
    ]);
    expect(created.design).toEqual(START);
    expect(created.name).toBe("Through, 4 tails");
    expect(created.fitted.kind).toBe("fitted");
    expect(created.fitted.design.width).toBeCloseTo(START.width);
    expect(terminal.left()).toBe(0);
  });

  it("asks for the width in the units chosen on the first screen", async () => {
    const terminal = scriptedTerminal(["2", "", "", "150", ...SIZE.slice(1), ...LAYOUT, "", ""]);
    const created = await walkWizard(terminal, START, never);
    expect(terminal.prompts()[JOINT.length]).toBe("Width [152.4 mm]: ");
    expect(created.design.units).toBe("mm");
    expect(created.design.width).toBe(150);
  });

  it("asks for the name, offering one from the joint, then shows the choices made", async () => {
    const terminal = scriptedTerminal([...JOINT, ...SIZE, ...LAYOUT, " Blanket chest ", ""]);
    const created = await walkWizard(terminal, START, never);
    expect(created.name).toBe("Blanket chest");
    const shown = terminal.transcript();
    const named = shown.indexOf("Name [Through, 4 tails]:  Blanket chest ");
    expect(shown.slice(named + 1)).toEqual([
      "  1. Create design",
      "  2. Change joint: Through",
      "  3. Change size: 6″ wide, 1:7 slope",
      "  4. Change boards: Tail board: 3⁄4″ thick, ash; Pin board: 3⁄4″ thick, walnut",
      "  5. Change layout: Even, 4 tails",
      "Choose 1 to 5 [1]: ",
    ]);
  });

  it("changes the step behind a choice, then goes straight back to the last screen, keeping the name", async () => {
    const terminal = scriptedTerminal([
      ...JOINT,
      ...SIZE,
      ...LAYOUT,
      "Drawer",
      "3",
      "8",
      "",
      "",
      "",
    ]);
    const created = await walkWizard(terminal, START, never);
    expect(created.design.width).toBeCloseTo(203.2);
    expect(created.name).toBe("Drawer");
    expect(terminal.prompts().filter((prompt) => prompt.startsWith("Name"))).toEqual([
      "Name [Through, 4 tails]: ",
      "Name [Drawer]: ",
    ]);
    expect(terminal.left()).toBe(0);
  });

  it("says why a layout doesn't work and goes on only once it does", async () => {
    const terminal = scriptedTerminal([
      ...JOINT,
      "1/2",
      ...SIZE.slice(1),
      "",
      "12",
      "",
      "",
      "2",
      "2",
      ...SIZE.slice(1),
      "",
      "",
      "4",
      "",
      "",
      "",
      "",
    ]);
    const created = await walkWizard(terminal, START, never);
    const shown = terminal.transcript();
    const problem = shown.findIndex((line) => line.startsWith("This design doesn’t work yet: "));
    expect(shown.slice(problem, problem + 5)).toEqual([
      "This design doesn’t work yet: Pins add up to 4 1⁄2″ at the baseline, leaving no room for tails in 1⁄2″.",
      "Change which step?",
      "  1. Joint",
      "  2. Size and boards",
      "  3. Layout",
    ]);
    expect(shown[problem + 5]).toBe("Choose 1 to 3 [3]: 2");
    expect(shown.filter((line) => line.startsWith("This design doesn’t work yet: "))).toHaveLength(
      2,
    );
    expect(created.design.width).toBeCloseTo(50.8);
    expect(created.design.layout).toEqual({ type: "even", tails: 4 });
    expect(terminal.left()).toBe(0);
  });

  it("goes back to the layout by default once it doesn't work", async () => {
    const terminal = scriptedTerminal([
      ...JOINT,
      ...SIZE,
      "",
      "40",
      "",
      "",
      "",
      "",
      "4",
      "",
      "",
      "",
      "",
    ]);
    const created = await walkWizard(terminal, START, never);
    expect(created.design.layout).toEqual({ type: "even", tails: 4 });
    expect(terminal.left()).toBe(0);
  });

  it.each([
    ["joint", "2", JOINT, "Step 1 of 4: Joint"],
    ["size", "3", ["", ""], "Step 2 of 4: Size and boards"],
    ["boards", "4", ["", "", "", ""], "Step 2 of 4: Size and boards"],
    ["layout", "5", LAYOUT, "Step 3 of 4: Layout"],
  ])("asks only that step's questions to change the %s", async (_, pick, answers, step) => {
    const { created, steps, prompts } = await changed(FIRST, [pick, ...answers]);
    expect(steps).toEqual([step, "Step 4 of 4: Name"]);
    expect(prompts.slice(answers.length)).toEqual(["Name [Drawer]: ", "Choose 1 to 5 [1]: "]);
    expect(created.design).toEqual(START);
    expect(created.name).toBe("Drawer");
  });

  it("asks only for the width and slope to change the size", async () => {
    const { created, prompts } = await changed(FIRST, ["3", "8", "1:6"]);
    expect(prompts.slice(0, -2)).toEqual(['Width [6"]: ', "Slope [1:7]: "]);
    expect(created.design).toEqual({ ...START, width: 203.2, slope: 6 });
  });

  it("asks only for the thicknesses and woods to change the boards", async () => {
    const { created, prompts } = await changed(FIRST, ["4", "20mm", "oak", "21mm", "cherry"]);
    expect(prompts.slice(0, -2)).toEqual([
      'Tail board thickness [3/4"]: ',
      "Tail board wood [Ash]: ",
      'Pin board thickness [3/4"]: ',
      "Pin board wood [Walnut]: ",
    ]);
    expect(created.design).toEqual({
      ...START,
      tailBoard: { thickness: 20, species: "oak" },
      pinBoard: { thickness: 21, species: "cherry" },
    });
  });

  it("still asks for each board's thickness once a miter goes, after changing the size", async () => {
    const first = ["", "5", "", "", "", "", "", "", "", "5", "", "Box"];
    const { prompts } = await changed(first, [
      ...["3", "", "", ""],
      ...["4", "", "", "", ""],
      ...["2", "", "1", "", "", "", "", ""],
    ]);
    expect(prompts.slice(0, 2)).toEqual(['Width [6"]: ', "Slope [1:7]: "]);
    expect(prompts.slice(4, 7)).toEqual([
      'Board thickness (both boards) [3/4"]: ',
      "Tail board wood [Ash]: ",
      "Pin board wood [Walnut]: ",
    ]);
    expect(prompts.filter((prompt) => / board thickness /.test(prompt))).toEqual([
      'Tail board thickness [3/4"]: ',
      'Pin board thickness [3/4"]: ',
    ]);
  });

  it("asks the whole step when a change of size stops the design working", async () => {
    const first = [...JOINT, "24", ...SIZE.slice(1), "", "40", "", "", "Drawer"];
    const { created, steps, prompts } = await changed(first, [
      ...["3", "6", ""],
      ...["2", "24", ...SIZE.slice(1)],
    ]);
    expect(steps).toEqual([
      "Step 2 of 4: Size and boards",
      "Step 2 of 4: Size and boards",
      "Step 4 of 4: Name",
    ]);
    expect(prompts[2]).toBe("Choose 1 to 3 [3]: ");
    expect(prompts.slice(3, -2)).toHaveLength(SIZE.length);
    expect(created.design.width).toBeCloseTo(609.6);
  });

  it("says why a change stops the design working, then goes back once a step fixes it", async () => {
    const { created, steps, prompts } = await changed(FIRST, [
      "5",
      "",
      "40",
      "",
      "",
      "2",
      "24",
      ...SIZE.slice(1),
    ]);
    expect(steps).toEqual([
      "Step 3 of 4: Layout",
      "Step 2 of 4: Size and boards",
      "Step 4 of 4: Name",
    ]);
    expect(prompts[LAYOUT.length]).toBe("Choose 1 to 3 [3]: ");
    expect(created.design.layout).toEqual({ type: "even", tails: 40 });
    expect(created.design.width).toBeCloseTo(609.6);
    expect(created.name).toBe("Drawer");
  });

  it.each([
    ["in", "", 'Board thickness (both boards) [3/4"]: '],
    ["mm", "2", "Board thickness (both boards) [19 mm]: "],
  ])("asks only for the thickness a miter brings up, in %s", async (_, units, prompt) => {
    const first = [units, ...FIRST.slice(1)];
    const { created, steps, prompts } = await changed(first, ["2", "", "5", "", "", "20mm"]);
    expect(steps).toEqual([
      "Step 1 of 4: Joint",
      "Step 2 of 4: Size and boards",
      "Step 4 of 4: Name",
    ]);
    expect(prompts.slice(4, 6)).toEqual([prompt, "Name [Drawer]: "]);
    expect(created.design.tailBoard.thickness).toBe(20);
    expect(created.design.pinBoard.thickness).toBe(20);
  });

  it("asks only for what a secret mitered joint didn't ask, in both later steps", async () => {
    const first = ["", "5", "", "", "", "", "", "", "", "5", "", "Box"];
    const { created, steps, prompts } = await changed(first, ["2", "", "1", "", "", "", "", ""]);
    expect(steps).toEqual([
      "Step 1 of 4: Joint",
      "Step 2 of 4: Size and boards",
      "Step 3 of 4: Layout",
      "Step 4 of 4: Name",
    ]);
    expect(prompts.slice(JOINT.length)).toEqual([
      'Tail board thickness [3/4"]: ',
      'Pin board thickness [3/4"]: ',
      "Choose 1 to 4 [1]: ",
      "Choose 1 to 3 [1]: ",
      "Name [Box]: ",
      "Choose 1 to 5 [1]: ",
    ]);
    expect(created.design.layout).toEqual({ type: "even", tails: 5 });
  });

  it("asks only for the custom pins and tails that a half tail brings up", async () => {
    const first = [...JOINT, ...SIZE, "custom", ...Array.from({ length: 11 }, () => ""), "Box"];
    const { prompts } = await changed(first, [
      ...["2", "", "3", "", "", "half-tail", ""],
      ...["", "3/8", "", ""],
    ]);
    expect(prompts.slice(6, -2)).toEqual([
      'Board thickness (both boards) [3/4"]: ',
      'Pin 1 [3/16"]: ',
      "Tail 1, bottom edge [0.5]: ",
      "Tail 5 [1]: ",
    ]);
  });

  it("leaves an answer that a change of joint clears to its suggestion", async () => {
    const { created, steps, prompts } = await changed(GRADUATED, TO_SECRET_MITERED);
    expect(steps).toEqual([
      "Step 1 of 4: Joint",
      "Step 2 of 4: Size and boards",
      "Step 4 of 4: Name",
    ]);
    expect(prompts.slice(4)).toEqual([
      'Board thickness (both boards) [3/4"]: ',
      "Name [Box]: ",
      "Choose 1 to 5 [1]: ",
    ]);
    expect(created.design.layout).toEqual({ type: "even", tails: 5 });
  });

  it("doesn't ask for the layout type again once the joint is changed back", async () => {
    const { created, steps } = await changed(GRADUATED, [
      ...TO_SECRET_MITERED,
      ...["", "2", "", "1", ""],
    ]);
    expect(steps.slice(3)).toEqual(["Step 1 of 4: Joint", "Step 4 of 4: Name"]);
    expect(created.design.joint).toEqual({ type: "through" });
    expect(created.design.layout).toEqual({ type: "even", tails: 5 });
  });

  it("doesn't ask again what was asked before an earlier change", async () => {
    const { steps } = await changed(FIRST, [
      ...["2", "", "5", "", "", "", ""],
      ...["2", "", "1", ""],
    ]);
    expect(steps).toEqual([
      "Step 1 of 4: Joint",
      "Step 2 of 4: Size and boards",
      "Step 4 of 4: Name",
      "Step 1 of 4: Joint",
      "Step 4 of 4: Name",
    ]);
  });

  it("still asks the later steps when an answer in the first pass stops the design working", async () => {
    const terminal = scriptedTerminal([
      ...["", "2", "1/2"],
      ...["", "", "", "1/4", "", ""],
      ...LAYOUT,
      ...["1", "", "", "1/8"],
      ...DONE,
    ]);
    const created = await walkWizard(terminal, START, never);
    expect(terminal.transcript().filter((line) => /^(Step|This design)/.test(line))).toEqual([
      "Step 1 of 4: Joint",
      "Step 2 of 4: Size and boards",
      "Step 3 of 4: Layout",
      "This design doesn’t work yet: Lap (1⁄2″) must be thinner than the pin board (1⁄4″).",
      "Step 1 of 4: Joint",
      "Step 4 of 4: Name",
    ]);
    expect(created.design.joint).toEqual({ type: "half_blind", lap: 3.175 });
    expect(terminal.left()).toBe(0);
  });
});
