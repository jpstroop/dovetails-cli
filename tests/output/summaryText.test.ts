import { evaluate } from "dovetail-designer/core";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { summaryText } from "../../src/output/summaryText.ts";
import { START } from "../support/questions.ts";

describe("summaryText", () => {
  it("shows the name, the joint's lines and the pin and tail table in columns", () => {
    const fitted = evaluate(START);
    if (fitted.kind !== "fitted") {
      throw new Error(fitted.message);
    }
    expect(summaryText("Drawer", fitted)).toEqual([
      "Drawer",
      "Through dovetail, 1:7 slope (8.1°), 6″ wide",
      "Tail board: 3⁄4″ thick, ash",
      "Pin board: 3⁄4″ thick, walnut",
      "",
      "Part    From the bottom edge  At the baseline  At the end",
      "Pin 1   0″                    3⁄16″            ~5⁄64″",
      "Tail 1  3⁄16″                 1 1⁄8″           ~1 11⁄32″",
      "Pin 2   1 5⁄16″               3⁄8″             ~5⁄32″",
      "Tail 2  1 11⁄16″              1 1⁄8″           ~1 11⁄32″",
      "Pin 3   2 13⁄16″              3⁄8″             ~5⁄32″",
      "Tail 3  3 3⁄16″               1 1⁄8″           ~1 11⁄32″",
      "Pin 4   4 5⁄16″               3⁄8″             ~5⁄32″",
      "Tail 4  4 11⁄16″              1 1⁄8″           ~1 11⁄32″",
      "Pin 5   5 13⁄16″              3⁄16″            ~5⁄64″",
    ]);
  });

  it("shows lengths in the design's units", () => {
    const fitted = evaluate({ ...START, units: "mm" });
    if (fitted.kind !== "fitted") {
      throw new Error(fitted.message);
    }
    expect(summaryText("Drawer", fitted)[6]).toBe(
      "Pin 1   0 mm                  4.8 mm           2 mm",
    );
  });
});
