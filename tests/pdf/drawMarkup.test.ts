import type { Markup } from "dovetail-designer/core";
import { markup } from "dovetail-designer/core";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { DrawingError } from "../../src/pdf/drawMarkup.ts";
import { drawSvg } from "../../src/pdf/drawMarkup.ts";
import { extentOf } from "../../src/pdf/drawMarkup.ts";
import { pdfDocument } from "../../src/pdf/pdfDocument.ts";
import { readStyle } from "../../src/pdf/printStyle.ts";
import { pdfText } from "../support/pdfText.ts";

const RULES = readStyle(
  ".ink{stroke:#000000}.halo{paint-order:stroke;stroke:#ffffff;stroke-width:0.5em}",
);

function svg(
  content: ReadonlyArray<Markup>,
  attributes: Readonly<Record<string, string>> = {},
): Markup {
  return markup(
    "svg",
    { width: "100mm", height: "50mm", viewBox: "0 0 100 50", ...attributes },
    content,
  );
}

async function drawn(drawing: Markup, x = 0, y = 0): Promise<string> {
  const { document, bytes } = pdfDocument("drawing");
  document.addPage({ size: [612, 792], margin: 0 });
  drawSvg(document, RULES, drawing, x, y);
  const text = pdfText(await bytes());
  const start = text.indexOf("1 0 0 -1 0 792 cm");
  return text.slice(start, text.indexOf("endstream", start));
}

function drawingOf(content: ReadonlyArray<Markup>): () => Promise<string> {
  return () => drawn(svg(content));
}

describe("extentOf", () => {
  it("gives an svg's size in points from its width and height in any unit", () => {
    const { width, height } = extentOf(svg([], { width: "2in", height: "25.4mm" }));
    expect(width).toBe(144);
    expect(height).toBeCloseTo(72, 9);
    expect(extentOf(svg([], { width: "10pt", height: "16px" }))).toEqual({ width: 10, height: 12 });
    expect(extentOf(svg([], { width: "16", height: "1e1pt" }))).toEqual({ width: 12, height: 10 });
  });

  it("refuses a size it can't read", () => {
    expect(() => extentOf(svg([], { width: "wide" }))).toThrow(
      /Can't read width="wide" on <svg>\./,
    );
    expect(() => extentOf(markup("svg", {}))).toThrow(/Can't read width="undefined" on <svg>\./);
    expect(() => extentOf(svg([], { width: "in" }))).toThrow(/Can't read width="in" on <svg>\./);
    expect(() => extentOf(svg([], { width: "2 in" }))).toThrow(
      /Can't read width="2 in" on <svg>\./,
    );
  });
});

describe("drawSvg", () => {
  it("draws the view box at the svg's size, at its place, cut off at its edges", async () => {
    const content = await drawn(svg([]), 36, 72);
    expect(content).toContain("36 72 283.464567 141.732283 re\nW n");
    expect(content).toContain("1 0 0 1 36 72 cm\n2.834646 0 0 2.834646 0 0 cm");
  });

  it("fits a view box of another shape in the middle, as a browser does", async () => {
    const content = await drawn(svg([], { width: "2in", height: "1in", viewBox: "10 20 1 1" }));
    expect(content).toContain("1 0 0 1 -684 -1440 cm\n72 0 0 72 0 0 cm");
  });

  it("takes the svg's size for a view box when it has none", async () => {
    const content = await drawn(
      markup("svg", { width: "10pt", height: "20pt" }, [
        markup("rect", { x: 1, y: 1, width: 2, height: 2 }),
      ]),
    );
    expect(content).toContain("0 0 10 20 re\nW n\nq\n1 1 2 2 re");
  });

  it("refuses a view box it can't read", async () => {
    await expect(drawn(svg([], { viewBox: "0 0 10" }))).rejects.toThrow(
      /Can't read viewBox="0 0 10"\./,
    );
    await expect(drawn(svg([], { viewBox: "0 0 10 10 1" }))).rejects.toThrow(DrawingError);
    await expect(drawn(svg([], { viewBox: "0 0 0 10" }))).rejects.toThrow(DrawingError);
    await expect(drawn(svg([], { viewBox: "0 0 10 -1" }))).rejects.toThrow(DrawingError);
    await expect(drawn(svg([], { viewBox: "0 0 ten 10" }))).rejects.toThrow(/Can't read viewBox/);
  });

  it("refuses anything but an svg as the drawing", async () => {
    await expect(drawn(markup("g", {}))).rejects.toThrow(/Can't draw <g> as a drawing\./);
  });

  it("fills and strokes a path, with the stylesheet's paint over its attributes", async () => {
    const content = await drawingOf([
      markup("g", { fill: "#d9c7a0", "stroke-width": 0.2 }, [
        markup("path", { d: "M 0,0 L 10,0 L 10,10 Z", class: "ink" }),
      ]),
    ])();
    expect(content).toMatch(
      /0 0 m\n10 0 l\n10 10 l\nh\n0\.2 w[\s\S]*0\.85098\d* 0\.78039\d* 0\.62745\d* scn[\s\S]*0 0 0 SCN\nB\n/,
    );
  });

  it("fills only, strokes only, or leaves out what has no paint", async () => {
    const filled = await drawingOf([markup("path", { d: "M 0,0 L 1,1" })])();
    expect(filled).toMatch(/0 0 m\n1 1 l\n[\s\S]*\nf\n/);
    const stroked = await drawingOf([
      markup("path", { d: "M 0,0 L 1,1", fill: "none", class: "ink" }),
    ])();
    expect(stroked).toMatch(/0 0 m\n1 1 l\n[\s\S]*\nS\n/);
    const unpainted = await drawingOf([markup("path", { d: "M 0,0 L 1,1", fill: "none" })])();
    expect(unpainted).not.toContain("0 0 m");
    const unstroked = await drawingOf([
      markup("path", { d: "M 0,0 L 1,1", fill: "none", "stroke-width": 0, class: "ink" }),
    ])();
    expect(unstroked).not.toContain("0 0 m");
  });

  it("dashes lines and fills with an opacity", async () => {
    const content = await drawingOf([
      markup("path", {
        d: "M 0,0 L 1,1",
        class: "ink",
        "stroke-dasharray": "1 0.6",
        "fill-opacity": 0.55,
      }),
    ])();
    expect(content).toContain("[1 0.6] 0 d");
    expect(content).toMatch(/\/Gs\d+ gs/);
  });

  it("draws lines without a fill, and rectangles", async () => {
    const content = await drawingOf([
      markup("line", { x1: 1, y1: 2, x2: 3, y2: "4", class: "ink" }),
      markup("rect", { x: 5, y: 6, width: 7, height: 8 }),
    ])();
    expect(content).toMatch(/1 2 m\n3 4 l\n[\s\S]*\nS\n/);
    expect(content).toMatch(/5 6 7 8 re\n[\s\S]*\nf\n/);
  });

  it("moves, turns and scales what it draws", async () => {
    const content = await drawingOf([
      markup("g", { transform: "translate(5) rotate(90) scale(2)" }, [
        markup("path", {
          d: "M 0,0 L 1,1",
          transform: "translate(1, 2) rotate(30 1 1) scale(2 3)",
        }),
      ]),
    ])();
    expect(content).toContain("1 0 0 1 5 0 cm");
    expect(content).toContain("0 1 -1 0 0 0 cm");
    expect(content).toContain("2 0 0 2 0 0 cm");
    expect(content).toContain("1 0 0 1 1 2 cm");
    expect(content).toContain("2 0 0 3 0 0 cm");
  });

  it("refuses a transform it can't draw", async () => {
    await expect(drawingOf([markup("g", { transform: "skewX(10)" })])()).rejects.toThrow(
      /Can't draw transform="skewX\(10\)"\./,
    );
    await expect(drawingOf([markup("g", { transform: "translate(1" })])()).rejects.toThrow(
      /Can't read transform="translate\(1"\./,
    );
    await expect(drawingOf([markup("g", { transform: "translate(a)" })])()).rejects.toThrow(
      /Can't read transform="translate\(a\)"\./,
    );
  });

  it("writes text at its baseline, from its anchor, moved by dy", async () => {
    const content = await drawingOf([
      markup("text", { x: 10, y: 20, "font-size": 4, dy: "0.5em" }, ["Pin"]),
      markup("text", { x: 10, y: 20, "font-size": 4, "text-anchor": "end" }, ["Pin"]),
      markup("text", { x: 10, y: 20, "font-size": 4, "text-anchor": "middle" }, ["Pin"]),
      markup("text", { "font-size": 4 }, ["Pin"]),
    ])();
    const places = [...content.matchAll(/1 0 0 1 ([\d.]+) ([\d.]+) Tm/g)].map(([, x, y]) => [
      Number(x),
      792 - Number(y),
    ]);
    expect(places[0]).toEqual([10, 22]);
    const width = 10 - (places[1]?.[0] ?? 0);
    expect(width).toBeGreaterThan(5);
    expect(places[2]?.[0]).toBeCloseTo(10 - width / 2, 4);
    expect(places[3]).toEqual([0, 0]);
  });

  it("writes text in the weight given, and in pieces", async () => {
    const content = await drawingOf([markup("text", { "font-weight": 700 }, ["3⁄4", "″"])])();
    expect(content).toMatch(/\/F\d+ 16 Tf/);
  });

  it("strokes text under its fill for a halo, and over it otherwise", async () => {
    const halo = await drawingOf([markup("text", { class: "halo", "font-size": 4 }, ["Pin"])])();
    expect(halo).toMatch(/1 Tr\n\[[^\n]*TJ\n[\s\S]*Tf\n\[[^\n]*TJ/);
    expect(halo).toContain("2 w");
    const over = await drawingOf([markup("text", { class: "ink" }, ["Pin"])])();
    expect(over).toMatch(/2 Tr[\s\S]*TJ/);
    const outline = await drawingOf([markup("text", { class: "halo", fill: "none" }, ["Pin"])])();
    expect(outline.match(/TJ/g)).toHaveLength(1);
    const nothing = await drawingOf([markup("text", { fill: "none" }, ["Pin"])])();
    expect(nothing).not.toContain("TJ");
  });

  it("refuses an element or attribute it can't draw", async () => {
    await expect(drawingOf([markup("circle", { r: 1 })])()).rejects.toThrow(
      /Can't draw <circle>\./,
    );
    await expect(drawingOf([markup("path", { d: "M 0,0", opacity: 1 })])()).rejects.toThrow(
      /Can't draw opacity on <path>\./,
    );
    await expect(drawingOf([markup("path", {})])()).rejects.toThrow(
      /Can't draw <path> without d\./,
    );
    await expect(drawingOf([markup("rect", { x: "left" })])()).rejects.toThrow(
      /Can't read x="left" on <rect>\./,
    );
    await expect(drawingOf([markup("g", {}, ["loose"])])()).rejects.toThrow(
      /Can't draw text inside <g>\./,
    );
    await expect(drawingOf([markup("text", {}, [markup("tspan", {})])])()).rejects.toThrow(
      /Can't draw <tspan> inside <text>\./,
    );
  });

  it("takes the names of what it draws as they are", async () => {
    await expect(
      drawingOf([markup("g", { class: "tail-board", role: "img", "aria-label": "Layout" })])(),
    ).resolves.toContain("cm");
  });
});
