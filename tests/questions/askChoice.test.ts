import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { askChoice } from "../../src/questions/askChoice.ts";
import { scriptedTerminal } from "../support/scriptedTerminal.ts";

const SIZES = [
  { label: "Small", detail: undefined },
  { label: "Large", detail: "for a chest" },
];

describe("askChoice", () => {
  it("lists the answers under the heading, numbered, with any detail", async () => {
    const terminal = scriptedTerminal(["1"]);
    await askChoice(terminal, "Size", SIZES, () => false);
    expect(terminal.transcript()).toEqual([
      "Size",
      "  1. Small",
      "  2. Large: for a chest",
      "Choose 1 to 2: 1",
    ]);
  });

  it("lists the answers without a heading when there is none", async () => {
    const terminal = scriptedTerminal(["2"]);
    await askChoice(terminal, undefined, SIZES, () => false);
    expect(terminal.transcript()[0]).toBe("  1. Small");
  });

  it("takes an answer by its number", async () => {
    await expect(askChoice(scriptedTerminal(["2"]), "Size", SIZES, () => false)).resolves.toBe(
      SIZES[1],
    );
  });

  it("takes an answer by its label, in any case", async () => {
    await expect(
      askChoice(scriptedTerminal([" large "]), "Size", SIZES, () => false),
    ).resolves.toBe(SIZES[1]);
  });

  it("takes the chosen answer for Enter, showing its number", async () => {
    const terminal = scriptedTerminal([""]);
    const chosen = await askChoice(terminal, "Size", SIZES, ({ label }) => label === "Large");
    expect(chosen).toBe(SIZES[1]);
    expect(terminal.prompts()).toEqual(["Choose 1 to 2 [2]: "]);
  });

  it("asks again for an answer that isn't one of them", async () => {
    const terminal = scriptedTerminal(["0", "3", "medium", "", "1"]);
    await expect(askChoice(terminal, "Size", SIZES, () => false)).resolves.toBe(SIZES[0]);
    expect(
      terminal.transcript().filter((line) => line === "Enter a number from 1 to 2."),
    ).toHaveLength(4);
  });
});
