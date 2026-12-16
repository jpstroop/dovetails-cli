import type { Markup } from "dovetail-designer/core";
import { PRINT_STYLE } from "dovetail-designer/core";
import { markup } from "dovetail-designer/core";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { StyleError } from "../../src/pdf/printStyle.ts";
import { declared } from "../../src/pdf/printStyle.ts";
import { readStyle } from "../../src/pdf/printStyle.ts";

const RULES = readStyle(PRINT_STYLE);

function styled(element: Markup, ...ancestors: ReadonlyArray<Markup>): ReadonlyArray<string> {
  return declared(RULES, element, ancestors).map(([name, value]) => `${name}:${value}`);
}

describe("readStyle", () => {
  it("reads the designer's print stylesheet, one rule for each selector", () => {
    expect(RULES.length).toBeGreaterThan(PRINT_STYLE.split("}").length - 1);
    expect(RULES[0]).toEqual({
      parts: [{ tag: "text", classes: [] }],
      specificity: 1,
      order: 0,
      declarations: [["font-family", 'Inter, system-ui, -apple-system, "Segoe UI", sans-serif']],
    });
  });

  it("reads descendants and elements with several classes", () => {
    expect(
      readStyle(".a .b,p.c.d{fill:red}").map(({ parts, specificity }) => [parts, specificity]),
    ).toEqual([
      [
        [
          { tag: undefined, classes: ["a"] },
          { tag: undefined, classes: ["b"] },
        ],
        20,
      ],
      [[{ tag: "p", classes: ["c", "d"] }], 21],
    ]);
  });

  it("refuses what it can't read", () => {
    expect(() => readStyle("#id{fill:red}")).toThrow(/Can't read the selector "#id"\./);
    expect(() => readStyle("a > b{fill:red}")).toThrow(/Can't read the selector ">"\./);
    expect(() => readStyle("a{fill red}")).toThrow(/Can't read the declaration "fill red"\./);
    expect(() => readStyle("a fill:red}")).toThrow(/Can't read the rule "a fill:red"\./);
    expect(() => readStyle("a{b{fill:red}")).toThrow(StyleError);
  });
});

describe("declared", () => {
  it("gives an element the declarations of the rules for its classes", () => {
    expect(styled(markup("path", { class: "stipple" }))).toEqual(["fill:#000000"]);
    expect(styled(markup("path", { class: "pin-outline other" }))).toEqual(["stroke:#000000"]);
    expect(styled(markup("path", {}))).toEqual([]);
  });

  it("gives the declarations of more specific rules after the others", () => {
    expect(styled(markup("text", { class: "mark-text on-wood" }))).toEqual([
      'font-family:Inter, system-ui, -apple-system, "Segoe UI", sans-serif',
      "fill:#000000",
      "paint-order:stroke",
      "stroke:#ffffff",
      "stroke-width:0.3em",
      "stroke-linejoin:round",
    ]);
  });

  it("gives the declarations of later rules of the same specificity after the others", () => {
    expect(
      declared(readStyle(".a{fill:red}.b{fill:blue}"), markup("g", { class: "b a" }), []),
    ).toEqual([
      ["fill", "red"],
      ["fill", "blue"],
    ]);
  });

  it("matches a descendant only inside an element its selector names", () => {
    const seam = markup("line", { class: "seam" });
    const marks = markup("g", { class: "alignment" });
    expect(styled(seam)).toEqual([]);
    expect(styled(seam, marks)).toEqual(["stroke-dasharray:2 2"]);
    expect(styled(seam, marks, markup("g", {}))).toEqual(["stroke-dasharray:2 2"]);
    const titles = markup("g", { class: "view-titles" });
    expect(styled(markup("text", { class: "mark-text" }), titles, markup("g", {}))).toContain(
      "font-weight:600",
    );
  });
});
