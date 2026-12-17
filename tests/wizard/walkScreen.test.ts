import type { Design } from "dovetail-designer/core";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { NO_ANSWERS } from "../../src/wizard/answers.ts";
import { answersOf } from "../../src/wizard/answers.ts";
import { hasOpenQuestion } from "../../src/wizard/walkScreen.ts";
import { walkScreen } from "../../src/wizard/walkScreen.ts";
import { START } from "../support/questions.ts";
import { questionOf } from "../support/questions.ts";
import { scriptedTerminal } from "../support/scriptedTerminal.ts";

const never = (): number => {
  throw new Error("Nothing should be picked at random.");
};

function custom(): Design {
  const choice = questionOf("layout", START, "Layout type", "choice").choices.find(
    ({ value }) => value === "custom",
  );
  if (choice === undefined) {
    throw new Error("No custom layout.");
  }
  return choice.choose();
}

describe("walkScreen", () => {
  it("asks a screen's questions under its heading, in the app's order", async () => {
    const terminal = scriptedTerminal(Array.from({ length: 7 }, () => ""));
    const { design } = await walkScreen(terminal, "size", START, NO_ANSWERS, never);
    expect(design).toBe(START);
    expect(terminal.transcript().slice(0, 2)).toEqual(["", "Step 2 of 4: Size and boards"]);
    expect(terminal.prompts()).toEqual([
      "Width [6″]: ",
      "Tail board thickness [3⁄4″]: ",
      "Tail board wood [Ash]: ",
      "Pin board thickness [3⁄4″]: ",
      "Pin board wood [Walnut]: ",
      "Slope [1:7]: ",
    ]);
    expect(terminal.left()).toBe(1);
  });

  it("asks for the units first, then the questions an answer brings, in their place", async () => {
    const terminal = scriptedTerminal(["", "", "1/16", ""]);
    const { design } = await walkScreen(terminal, "joint", START, NO_ANSWERS, never);
    expect(terminal.transcript()[2]).toBe("Units");
    expect(terminal.prompts()).toEqual([
      "Choose 1 to 2 [1]: ",
      "Choose 1 to 5 [1]: ",
      "Proud [0″]: ",
      "Chamfer [1⁄32″]: ",
    ]);
    expect(design.joint).toEqual({ type: "through" });
    expect(design.proud).toBeCloseTo(1.5875);
  });

  it("asks for a half-blind joint's lap but no proud, dropping one given before", async () => {
    const terminal = scriptedTerminal(["", "2", "1/4"]);
    const proud: Design = { ...START, proud: 1.5875 };
    const { design } = await walkScreen(terminal, "joint", proud, NO_ANSWERS, never);
    expect(terminal.prompts()).toEqual([
      "Choose 1 to 2 [1]: ",
      "Choose 1 to 5 [1]: ",
      "Lap [3⁄16″]: ",
    ]);
    expect(design.joint).toEqual({ type: "half_blind", lap: 6.35 });
    expect(design.proud ?? 0).toBe(0);
  });

  it("reads lengths in the units chosen on the screen", async () => {
    const terminal = scriptedTerminal(["2", "2", "5"]);
    const { design } = await walkScreen(terminal, "joint", START, NO_ANSWERS, never);
    expect(terminal.prompts().at(-1)).toBe("Lap [4.8 mm]: ");
    expect(design.units).toBe("mm");
    expect(design.joint).toEqual({ type: "half_blind", lap: 5 });
  });

  it("offers an action until it is turned down, asking the questions it changes", async () => {
    const design = custom();
    const pins = 5;
    const tails = 4;
    const kept = Array.from({ length: pins + tails }, () => "");
    const terminal = scriptedTerminal(["", ...kept, "y", "", "", "", "", ""]);
    const { design: added } = await walkScreen(terminal, "layout", design, NO_ANSWERS, () => 0);
    expect(terminal.prompts().slice(1 + pins + tails)).toEqual([
      "Add a tail? [y/N]: ",
      "Pin 5 [3⁄8″]: ",
      "Pin 6, top edge [3⁄16″]: ",
      "Tail 5 [1]: ",
      "Add a tail? [y/N]: ",
      "Remove a tail? [y/N]: ",
    ]);
    expect(added.layout).toEqual(
      questionOf("layout", design, "Add a tail", "action").act(0).layout,
    );
    expect(terminal.left()).toBe(0);
  });

  it("doesn't offer an action the app disables", async () => {
    const design = custom();
    const removed = questionOf("layout", design, "Remove a tail", "action");
    const narrow = [1, 2, 3].reduce(
      (current) => questionOf("layout", current, "Remove a tail", "action").act(0),
      removed.act(0),
    );
    expect(questionOf("layout", narrow, "Remove a tail", "action").enabled).toBe(false);
    const terminal = scriptedTerminal(Array.from({ length: 8 }, () => ""));
    await walkScreen(terminal, "layout", narrow, NO_ANSWERS, () => 0);
    expect(terminal.prompts().at(-1)).toBe("Add a tail? [y/N]: ");
  });

  it("asks only what isn't answered, and again what a new answer clears", async () => {
    const asked = answersOf([
      questionOf("layout", { ...START, layout: { type: "even", tails: 5 } }, "Tails", "number"),
      questionOf("layout", START, "Pin width at baseline", "number"),
      questionOf("layout", START, "End pins", "choice"),
    ]);
    const design: Design = { ...START, layout: { type: "even", tails: 5 } };
    const kept = scriptedTerminal([""]);
    expect((await walkScreen(kept, "layout", design, asked, never)).design).toBe(design);
    expect(kept.prompts()).toEqual(["Choose 1 to 4 [1]: "]);
    const cleared = scriptedTerminal(["graduated", "6", ""]);
    const walked = await walkScreen(cleared, "layout", design, asked, never);
    expect(cleared.prompts().slice(1)).toEqual(["Tails [4]: ", "Ratio [1.25]: "]);
    expect(walked.design.layout).toMatchObject({ type: "graduated", tails: 6 });
    expect(hasOpenQuestion("layout", walked.design, walked.answers)).toBe(false);
  });
});

describe("hasOpenQuestion", () => {
  it("is true until every question of the screen has been answered", async () => {
    expect(hasOpenQuestion("size", START, NO_ANSWERS)).toBe(true);
    const { answers } = await walkScreen(
      scriptedTerminal(Array.from({ length: 6 }, () => "")),
      "size",
      START,
      NO_ANSWERS,
      never,
    );
    expect(hasOpenQuestion("size", START, answers)).toBe(false);
    const mitered: Design = { ...START, joint: { type: "mitered", bottom: 19.05 } };
    expect(hasOpenQuestion("size", mitered, answers)).toBe(true);
  });
});
