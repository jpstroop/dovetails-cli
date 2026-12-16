import type { Fitted } from "dovetail-designer/core";
import { CONFIG } from "dovetail-designer/core";
import { evaluate } from "dovetail-designer/core";
import { layoutFigure } from "dovetail-designer/core";
import { printPages } from "dovetail-designer/core";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { layoutPdf } from "../../src/pdf/layoutPdf.ts";
import { pageHeading } from "../../src/pdf/pageHeading.ts";
import { pdfDocument } from "../../src/pdf/pdfDocument.ts";
import { LONGEST_DESCRIPTION } from "../support/longestDescription.ts";
import { START } from "../support/questions.ts";
import { pageSizes } from "../support/pdfText.ts";
import { pdfText } from "../support/pdfText.ts";

const POINTS_PER_MM = 72 / 25.4;

function fittedAt(width: number): Fitted {
  const fitted = evaluate({ ...START, width });
  if (fitted.kind !== "fitted") {
    throw new Error(fitted.message);
  }
  return fitted;
}

async function pdfOf(fitted: Fitted): Promise<Uint8Array> {
  const figure = layoutFigure(fitted, "dimensions");
  return layoutPdf(figure, fitted.summary.lines, fitted.design.units, "through-even-6in-layout");
}

describe("layoutPdf", () => {
  it("prints a layout that fits on one US letter page, titled", async () => {
    const pdf = await pdfOf(fittedAt(152.4));
    expect(pageSizes(pdf)).toEqual([[612, 792]]);
    expect(pdfText(pdf)).toContain("(through-even-6in-layout)");
  });

  it("draws the layout at full size below the heading, inside the margins", async () => {
    const fitted = fittedAt(152.4);
    const [page] = printPages(layoutFigure(fitted, "dimensions"), [], "in").pages;
    const text = pdfText(await pdfOf(fitted));
    const left = CONFIG.print.margin * POINTS_PER_MM;
    const top = left + CONFIG.print.head * POINTS_PER_MM;
    const drawing = new RegExp(
      `\\n${left} ${top} ([\\d.]+) ([\\d.]+) re\\nW n\\n[^\\n]* cm\\n([\\d.]+) 0 0 ([\\d.]+) 0 0 cm`,
    );
    const [, width, height, across, down] = drawing.exec(text) ?? [];
    expect(Number(width)).toBeCloseTo((page?.tile.box.width ?? 0) * POINTS_PER_MM, 2);
    expect(Number(height)).toBeCloseTo((page?.tile.box.height ?? 0) * POINTS_PER_MM, 2);
    expect(Number(across)).toBeCloseTo(POINTS_PER_MM, 5);
    expect(Number(down)).toBeCloseTo(POINTS_PER_MM, 5);
  });

  it("heads each page with its title and words, and the calibration bar at full size", async () => {
    const text = pdfText(await pdfOf(fittedAt(152.4)));
    const margin = CONFIG.print.margin * POINTS_PER_MM;
    const width = CONFIG.print.area.width * POINTS_PER_MM;
    const head = CONFIG.print.head * POINTS_PER_MM;
    expect(text).toContain(`\n${margin} ${margin} ${width} ${head} re\nW n`);
    expect(text).toMatch(/\/F\d+ 13 Tf/);
    expect(text.match(/\/F\d+ 8 Tf/g)?.length).toBeGreaterThanOrEqual(3);
    expect(text).toContain("72 0 0 72 0 0 cm");
  });

  it("draws every line of each page's heading, for the longest heading", async () => {
    const fitted = evaluate(LONGEST_DESCRIPTION);
    if (fitted.kind !== "fitted") {
      throw new Error(fitted.message);
    }
    const layout = printPages(layoutFigure(fitted, "dimensions"), fitted.summary.lines, "mm");
    const margin = CONFIG.print.margin * POINTS_PER_MM;
    const width = CONFIG.print.area.width * POINTS_PER_MM;
    const { document } = pdfDocument("heading");
    const lines = layout.pages.flatMap(
      (page) => pageHeading(document, layout, page, margin, margin, width).lines,
    );
    const text = pdfText(await pdfOf(fitted));
    const drawn = (size: number): ReadonlyArray<number> =>
      [...text.matchAll(new RegExp(`1 0 0 1 ([\\d.]+) [\\d.]+ Tm\\n/F\\d+ ${size} Tf`, "g"))].map(
        ([, x]) => Number(x),
      );
    expect(drawn(13)).toHaveLength(20);
    expect(drawn(8).toSorted()).toEqual(
      lines
        .filter(({ size }) => size === 8)
        .map(({ x }) => Number(x.toFixed(6)))
        .toSorted(),
    );
  });

  it("tiles a layout too big for a page across pages, as the app prints it", async () => {
    const fitted = fittedAt(400);
    const pages = printPages(layoutFigure(fitted, "dimensions"), [], "in").pages.length;
    expect(pages).toBeGreaterThan(1);
    expect(pageSizes(await pdfOf(fitted))).toEqual(Array.from({ length: pages }, () => [612, 792]));
  });

  it("draws the calibration bar in the design's units", async () => {
    const fitted = evaluate({ ...START, units: "mm" });
    if (fitted.kind !== "fitted") {
      throw new Error(fitted.message);
    }
    const text = pdfText(await pdfOf(fitted));
    expect(text).toContain(`${POINTS_PER_MM.toFixed(6)} 0 0 ${POINTS_PER_MM.toFixed(6)} 0 0 cm`);
    expect(text).not.toContain("\n72 0 0 72 0 0 cm");
  });
});
