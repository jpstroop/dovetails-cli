import type { Design } from "dovetail-designer/core";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { NONE_ASKED } from "../../src/wizard/walkScreen.ts";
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
    const { design } = await walkScreen(terminal, "size", START, NONE_ASKED, never);
    expect(design).toBe(START);
    expect(terminal.transcript().slice(0, 2)).toEqual(["", "Step 2 of 4: Size and boards"]);
    expect(terminal.prompts()).toEqual([
      'Width [6"]: ',
      'Tail board thickness [3/4"]: ',
      "Tail board wood [Ash]: ",
      'Pin board thickness [3/4"]: ',
      "Pin board wood [Walnut]: ",
      "Slope [1:7]: ",
    ]);
    expect(terminal.left()).toBe(1);
  });

  it("asks for the units first, then the questions an answer brings, in their place", async () => {
    const terminal = scriptedTerminal(["", "", "1/16", ""]);
    const { design } = await walkScreen(terminal, "joint", START, NONE_ASKED, never);
    expect(terminal.transcript()[2]).toBe("Units");
    expect(terminal.prompts()).toEqual([
      "Choose 1 to 2 [1]: ",
      "Choose 1 to 5 [1]: ",
      'Proud [0"]: ',
      'Chamfer [1/32"]: ',
    ]);
    expect(design.joint).toEqual({ type: "through" });
    expect(design.proud).toBeCloseTo(1.5875);
  });

  it("asks for a half-blind joint's lap but no proud, dropping one given before", async () => {
    const terminal = scriptedTerminal(["", "2", "1/4"]);
    const proud: Design = { ...START, proud: 1.5875 };
    const { design } = await walkScreen(terminal, "joint", proud, NONE_ASKED, never);
    expect(terminal.prompts()).toEqual([
      "Choose 1 to 2 [1]: ",
      "Choose 1 to 5 [1]: ",
      'Lap [3/16"]: ',
    ]);
    expect(design.joint).toEqual({ type: "half_blind", lap: 6.35 });
    expect(design.proud ?? 0).toBe(0);
  });

  it("reads lengths in the units chosen on the screen", async () => {
    const terminal = scriptedTerminal(["2", "2", "5"]);
    const { design } = await walkScreen(terminal, "joint", START, NONE_ASKED, never);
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
    const { design: added } = await walkScreen(terminal, "layout", design, NONE_ASKED, () => 0);
    expect(terminal.prompts().slice(1 + pins + tails)).toEqual([
      "Add a tail? [y/N]: ",
      'Pin 5 [3/8"]: ',
      'Pin 6, top edge [3/16"]: ',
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
    await walkScreen(terminal, "layout", narrow, NONE_ASKED, () => 0);
    expect(terminal.prompts().at(-1)).toBe("Add a tail? [y/N]: ");
  });

  it("asks only what hasn't been asked, even when a new answer clears an earlier one", async () => {
    const asked = new Set(["Tails", "Pin width at baseline", "End pins"]);
    const design: Design = { ...START, layout: { type: "even", tails: 5 } };
    const kept = scriptedTerminal([""]);
    expect((await walkScreen(kept, "layout", design, asked, never)).design).toBe(design);
    expect(kept.prompts()).toEqual(["Choose 1 to 4 [1]: "]);
    const cleared = scriptedTerminal(["graduated", ""]);
    const walked = await walkScreen(cleared, "layout", design, asked, never);
    expect(cleared.prompts().slice(1)).toEqual(["Ratio [1.25]: "]);
    expect(walked.design.layout.type).toBe("graduated");
    expect(questionOf("layout", walked.design, "Tails", "number").value).toBeUndefined();
    expect(walked.asked).toEqual(new Set([...asked, "Layout type", "Ratio"]));
    expect(hasOpenQuestion("layout", walked.design, walked.asked)).toBe(false);
  });
});

describe("hasOpenQuestion", () => {
  it("is true until every question of the screen has been asked", async () => {
    expect(hasOpenQuestion("size", START, NONE_ASKED)).toBe(true);
    const { asked } = await walkScreen(
      scriptedTerminal(Array.from({ length: 6 }, () => "")),
      "size",
      START,
      NONE_ASKED,
      never,
    );
    expect(hasOpenQuestion("size", START, asked)).toBe(false);
    const mitered: Design = { ...START, joint: { type: "mitered", bottom: 19.05 } };
    expect(hasOpenQuestion("size", mitered, asked)).toBe(true);
  });
});
