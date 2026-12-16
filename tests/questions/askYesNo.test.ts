import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { askYesNo } from "../../src/questions/askYesNo.ts";
import { scriptedTerminal } from "../support/scriptedTerminal.ts";

describe("askYesNo", () => {
  it("asks with the answer Enter gives in capitals", async () => {
    const yes = scriptedTerminal([""]);
    await expect(askYesNo(yes, "All pins the same width", true)).resolves.toBe(true);
    expect(yes.prompts()).toEqual(["All pins the same width? [Y/n]: "]);
    const no = scriptedTerminal([""]);
    await expect(askYesNo(no, "New seed", false)).resolves.toBe(false);
    expect(no.prompts()).toEqual(["New seed? [y/N]: "]);
  });

  it("takes y, yes, n and no in any case", async () => {
    await expect(askYesNo(scriptedTerminal(["Y"]), "Go", false)).resolves.toBe(true);
    await expect(askYesNo(scriptedTerminal(["yes"]), "Go", false)).resolves.toBe(true);
    await expect(askYesNo(scriptedTerminal([" N "]), "Go", true)).resolves.toBe(false);
    await expect(askYesNo(scriptedTerminal(["no"]), "Go", true)).resolves.toBe(false);
  });

  it("asks again for anything else", async () => {
    const terminal = scriptedTerminal(["maybe", "y"]);
    await expect(askYesNo(terminal, "Go", false)).resolves.toBe(true);
    expect(terminal.transcript()).toContain("Enter y or n.");
    expect(terminal.prompts()).toHaveLength(2);
  });
});
