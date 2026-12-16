import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { decimal } from "../../src/pdf/decimal.ts";

describe("decimal", () => {
  it("reads a number as SVG and CSS write one", () => {
    expect(decimal("12")).toBe(12);
    expect(decimal("-1.5")).toBe(-1.5);
    expect(decimal(".5")).toBe(0.5);
    expect(decimal("2.")).toBe(2);
    expect(decimal("1e1")).toBe(10);
    expect(decimal("-25e-1")).toBe(-2.5);
  });

  it("gives nothing for anything else", () => {
    ["", "-", ".", "1e", "e1", "1.2.3", " 1", "1 ", "0x10", "Infinity", "1px", "ten"].forEach(
      (text) => {
        expect(decimal(text)).toBeUndefined();
      },
    );
  });
});
