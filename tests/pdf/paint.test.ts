import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { INITIAL_PAINT } from "../../src/pdf/paint.ts";
import { StyleError } from "../../src/pdf/printStyle.ts";
import { cssLength } from "../../src/pdf/paint.ts";
import { painted } from "../../src/pdf/paint.ts";

describe("cssLength", () => {
  it("reads plain numbers and lengths in em", () => {
    expect(cssLength("dy", "2.5", 10)).toBe(2.5);
    expect(cssLength("dy", "-.5", 10)).toBe(-0.5);
    expect(cssLength("dy", "0.35em", 10)).toBeCloseTo(3.5);
    expect(cssLength("dy", "5e-1em", 10)).toBe(5);
  });

  it("refuses anything else", () => {
    expect(() => cssLength("dy", "3px", 10)).toThrow(/Can't read dy: 3px\./);
  });
});

describe("painted", () => {
  it("starts from SVG's paint", () => {
    expect(painted(INITIAL_PAINT, [])).toEqual(INITIAL_PAINT);
  });

  it("paints with each property, the last given of each counting", () => {
    expect(
      painted(INITIAL_PAINT, [
        ["fill", "#d9c7a0"],
        ["fill", "none"],
        ["fill-opacity", "0.55"],
        ["stroke", "#000000"],
        ["stroke-width", "0.2"],
        ["stroke-linecap", "round"],
        ["stroke-linejoin", "bevel"],
        ["stroke-dasharray", "1 0.6"],
        ["font-size", "3.048"],
        ["font-weight", "600"],
        ["font-family", "Inter"],
        ["text-anchor", "middle"],
        ["paint-order", "stroke"],
      ]),
    ).toEqual({
      fill: "none",
      fillOpacity: 0.55,
      stroke: "#000000",
      strokeWidth: 0.2,
      lineCap: "round",
      lineJoin: "bevel",
      dashes: [1, 0.6],
      fontSize: 3.048,
      fontWeight: 600,
      textAnchor: "middle",
      strokeFirst: true,
    });
  });

  it("passes the paint down, to be changed only where given", () => {
    const parent = painted(INITIAL_PAINT, [
      ["stroke", "#555555"],
      ["stroke-dasharray", "2,2"],
    ]);
    expect(painted(parent, [["paint-order", "normal"]])).toEqual(parent);
    expect(painted(parent, [["stroke-dasharray", "none"]]).dashes).toEqual([]);
  });

  it("takes a length in em of the element's own font size, wherever that is given", () => {
    const halo = painted(INITIAL_PAINT, [
      ["stroke-width", "0.3em"],
      ["font-size", "10"],
    ]);
    expect(halo.strokeWidth).toBeCloseTo(3);
    expect(painted({ ...INITIAL_PAINT, fontSize: 4 }, [["font-size", "2em"]]).fontSize).toBe(8);
  });

  it("reads font weights by name", () => {
    expect(painted(INITIAL_PAINT, [["font-weight", "bold"]]).fontWeight).toBe(700);
    expect(painted(INITIAL_PAINT, [["font-weight", "normal"]]).fontWeight).toBe(400);
  });

  it("refuses a property or value it can't paint", () => {
    expect(() => painted(INITIAL_PAINT, [["opacity", "0.5"]])).toThrow(
      /Can't paint with opacity\./,
    );
    expect(() => painted(INITIAL_PAINT, [["stroke-linecap", "pointy"]])).toThrow(
      /Can't read stroke-linecap: pointy\./,
    );
    expect(() => painted(INITIAL_PAINT, [["font-weight", "heavy"]])).toThrow(StyleError);
    expect(() => painted(INITIAL_PAINT, [["stroke-dasharray", "2 x"]])).toThrow(StyleError);
  });
});
