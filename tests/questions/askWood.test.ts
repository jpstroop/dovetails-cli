import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { askWood } from "../../src/questions/askWood.ts";
import { START } from "../support/questions.ts";
import { questionOf } from "../support/questions.ts";
import { scriptedTerminal } from "../support/scriptedTerminal.ts";

const TAIL_WOOD = questionOf("size", START, "Tail board wood", "wood");

async function wood(answers: ReadonlyArray<string>): Promise<string | undefined> {
  return (await askWood(scriptedTerminal(answers), TAIL_WOOD, START)).tailBoard.species;
}

describe("askWood", () => {
  it("lists the woods and shows the wood the board follows", async () => {
    const terminal = scriptedTerminal([""]);
    await askWood(terminal, TAIL_WOOD, START);
    expect(terminal.transcript()).toEqual([
      "Woods: Ash, Beech, Cherry, Mahogany/Sapele, Maple, Oak, Padauk, Pine, Walnut, or a #rrggbb color.",
      "Tail board wood [Ash]: ",
    ]);
  });

  it("leaves the design as it is for Enter", async () => {
    await expect(askWood(scriptedTerminal([""]), TAIL_WOOD, START)).resolves.toBe(START);
  });

  it("shows the name of a wood given", async () => {
    const given = { ...START, tailBoard: { species: "cherry" } };
    const terminal = scriptedTerminal([""]);
    await askWood(terminal, questionOf("size", given, "Tail board wood", "wood"), given);
    expect(terminal.prompts()).toEqual(["Tail board wood [Cherry]: "]);
  });

  it("takes a wood by its name or its key, in any case", async () => {
    await expect(wood(["Cherry"])).resolves.toBe("cherry");
    await expect(wood(["mahogany/sapele"])).resolves.toBe("mahogany");
    await expect(wood(["MAHOGANY"])).resolves.toBe("mahogany");
  });

  it("takes a color of its own", async () => {
    await expect(wood(["#AA33CC"])).resolves.toBe("#aa33cc");
  });

  it("follows the suggestion when given the suggested wood", async () => {
    await expect(wood(["ash"])).resolves.toBeUndefined();
  });

  it("refuses a wood it doesn't know with the app's message, and asks again", async () => {
    const terminal = scriptedTerminal(["teak", "oak"]);
    const design = await askWood(terminal, TAIL_WOOD, START);
    expect(terminal.transcript()[2]).toBe(
      'Unknown species "teak"; use one of ash, beech, cherry, mahogany, maple, oak, padauk, pine, walnut or a #rrggbb color.',
    );
    expect(design.tailBoard.species).toBe("oak");
  });
});
