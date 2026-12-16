import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { walkWizard } from "../../src/wizard/walkWizard.ts";
import { START } from "../support/questions.ts";
import { scriptedTerminal } from "../support/scriptedTerminal.ts";

const never = (): number => {
  throw new Error("Nothing should be picked at random.");
};

const JOINT = ["", "", ""];
const SIZE = ["", "", "", "", "", ""];
const LAYOUT = ["", "", "", ""];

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

  it("goes back to the step behind a choice, then on from there, keeping the name", async () => {
    const terminal = scriptedTerminal([
      ...JOINT,
      ...SIZE,
      ...LAYOUT,
      "Drawer",
      "3",
      "8",
      ...SIZE.slice(1),
      ...LAYOUT,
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
      "6",
      ...SIZE.slice(1),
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
    expect(created.design.width).toBeCloseTo(152.4);
    expect(created.design.layout).toEqual({ type: "even", tails: 4 });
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
});
