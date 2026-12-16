import type { Design } from "dovetail-designer/core";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { askQuestion } from "../../src/questions/askQuestion.ts";
import { START } from "../support/questions.ts";
import { questionOf } from "../support/questions.ts";
import { scriptedTerminal } from "../support/scriptedTerminal.ts";

const never = (): number => {
  throw new Error("Nothing should be picked at random.");
};

function layoutOf(type: string): Design {
  const choice = questionOf("layout", START, "Layout type", "choice").choices.find(
    ({ value }) => value === type,
  );
  if (choice === undefined) {
    throw new Error(`No ${type} layout.`);
  }
  return choice.choose();
}

describe("askQuestion", () => {
  it("asks a number question once", async () => {
    const question = questionOf("size", START, "Width", "number");
    const answered = await askQuestion(scriptedTerminal(["5"]), question, START, never);
    expect(answered.design.width).toBeCloseTo(127);
    expect(answered.again).toBe(false);
  });

  it("asks a choice under its label and makes the choice", async () => {
    const terminal = scriptedTerminal(["2"]);
    const question = questionOf("joint", START, "Joint type", "choice");
    const answered = await askQuestion(terminal, question, START, never);
    expect(terminal.transcript()[0]).toBe("Joint type");
    expect(terminal.prompts()).toEqual(["Choose 1 to 5 [1]: "]);
    expect(answered.design.joint.type).toBe("half_blind");
    expect(answered.again).toBe(false);
  });

  it("keeps the design as it is when the choice made is the one already made", async () => {
    const lapped = { ...START, joint: { type: "half_blind", lap: 3 } } as const;
    const question = questionOf("joint", lapped, "Joint type", "choice");
    const answered = await askQuestion(scriptedTerminal(["2"]), question, lapped, never);
    expect(answered.design).toBe(lapped);
  });

  it("asks a check box as yes or no, keeping the design when it stays as it was", async () => {
    const random = layoutOf("random");
    const question = questionOf("layout", random, "All pins the same width", "check");
    const kept = await askQuestion(scriptedTerminal([""]), question, random, never);
    expect(kept.design).toBe(random);
    const unchecked = await askQuestion(scriptedTerminal(["n"]), question, random, never);
    expect(unchecked.design.layout).toEqual({ type: "random", samePins: false });
    expect(unchecked.again).toBe(false);
  });

  it("asks for a board's wood", async () => {
    const question = questionOf("size", START, "Pin board wood", "wood");
    const answered = await askQuestion(scriptedTerminal(["cherry"]), question, START, never);
    expect(answered.design.pinBoard.species).toBe("cherry");
    expect(answered.again).toBe(false);
  });

  it("offers an action, done with a number picked at random and offered again", async () => {
    const random = layoutOf("random");
    const question = questionOf("layout", random, "New seed", "action");
    const terminal = scriptedTerminal(["y"]);
    const done = await askQuestion(terminal, question, random, () => 0.5);
    expect(terminal.prompts()).toEqual(["New seed? [y/N]: "]);
    expect(done.design).toEqual(question.act(0.5));
    expect(done.design).not.toEqual(random);
    expect(done.again).toBe(true);
  });

  it("leaves the design as it is when an action is turned down", async () => {
    const random = layoutOf("random");
    const question = questionOf("layout", random, "New seed", "action");
    const declined = await askQuestion(scriptedTerminal([""]), question, random, never);
    expect(declined.design).toBe(random);
    expect(declined.again).toBe(false);
  });
});
