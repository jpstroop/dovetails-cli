import type { Design } from "dovetail-designer/core";
import type { PrintedLayout } from "dovetail-designer/core";
import { CONFIG } from "dovetail-designer/core";
import { evaluate } from "dovetail-designer/core";
import { layoutFigure } from "dovetail-designer/core";
import { printPages } from "dovetail-designer/core";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { CLI_CONFIG } from "../../src/config.ts";
import type { PageHeading } from "../../src/pdf/pageHeading.ts";
import { pageHeading } from "../../src/pdf/pageHeading.ts";
import { pdfDocument } from "../../src/pdf/pdfDocument.ts";
import { LONGEST_DESCRIPTION } from "../support/longestDescription.ts";
import { START } from "../support/questions.ts";

const PER_MM = CLI_CONFIG.pointsPerMillimeter;
const LEFT = CONFIG.print.margin * PER_MM;
const TOP = LEFT;
const WIDTH = CONFIG.print.area.width * PER_MM;
const HEAD = CONFIG.print.head * PER_MM;
const { heading: HEADING } = CLI_CONFIG;

function printedOf(design: Design): PrintedLayout {
  const fitted = evaluate(design);
  if (fitted.kind !== "fitted") {
    throw new Error(fitted.message);
  }
  return printPages(layoutFigure(fitted, "dimensions"), fitted.summary.lines, design.units);
}

function headingsOf(layout: PrintedLayout): ReadonlyArray<PageHeading> {
  const { document } = pdfDocument("heading");
  return layout.pages.map((page) => pageHeading(document, layout, page, LEFT, TOP, WIDTH));
}

const LONGEST = printedOf(LONGEST_DESCRIPTION);
const LONGEST_HEADINGS = headingsOf(LONGEST);

describe("pageHeading", () => {
  it("is checked against the longest heading the designer writes, on 20 pages", () => {
    expect(LONGEST.pages).toHaveLength(20);
    expect(LONGEST.pages.at(-1)?.about).toBe(
      "Mitered through dovetail (miters: bottom 12.7 mm, top 12.7 mm; half tails at the miters), " +
        "1:7.5 slope (7.6°), 762.3 mm wide. Tail board: 19.1 mm thick, mahogany/sapele. " +
        "Pin board: 19.1 mm thick, mahogany/sapele. Proud: 1.6 mm, ends chamfered 0.8 mm.",
    );
  });

  it("shows every line of every page's heading within the heading's height", () => {
    LONGEST_HEADINGS.forEach(({ row, lines }) => {
      expect(row.top + row.height).toBeLessThanOrEqual(TOP + HEAD);
      lines.forEach(({ top, height }) => {
        expect(top).toBeGreaterThanOrEqual(TOP);
        expect(top + height).toBeLessThanOrEqual(TOP + HEAD);
      });
    });
  });

  it("keeps every word of the note, the title and the page's words, in order", () => {
    LONGEST_HEADINGS.forEach(({ lines }, index) => {
      const page = LONGEST.pages[index];
      expect(lines.map(({ text }) => text).join(" ")).toBe(
        [LONGEST.calibrationNote, page?.title, page?.about, page?.placement].join(" "),
      );
    });
  });

  it("floats the calibration bar and its note at the top right", () => {
    const [heading] = LONGEST_HEADINGS;
    const row = heading?.row;
    expect(row?.top).toBe(TOP);
    expect((row?.left ?? 0) + (row?.width ?? 0)).toBeCloseTo(LEFT + WIDTH, 9);
    expect(heading?.bar.x).toBe(row?.left);
    const note = heading?.lines.filter(({ x }) => x > (row?.left ?? 0)) ?? [];
    expect(note.length).toBeGreaterThan(1);
    note.forEach(({ x, width }) => {
      expect(x + width).toBeLessThanOrEqual(LEFT + WIDTH + 1e-9);
    });
  });

  it("runs the words beside the bar, then under it across the full width", () => {
    LONGEST_HEADINGS.forEach(({ row, lines }) => {
      const words = lines.filter(({ x }) => x === LEFT);
      const beside = words.filter(({ top }) => top < row.top + row.height);
      const under = words.filter(({ top }) => top >= row.top + row.height);
      expect(beside.length).toBeGreaterThan(0);
      beside.forEach(({ width }) => {
        expect(LEFT + width).toBeLessThanOrEqual(row.left - HEADING.columnGap);
      });
      expect(under.length).toBeGreaterThan(0);
      expect(Math.max(...under.map(({ width }) => width))).toBeGreaterThan(
        row.left - HEADING.columnGap - LEFT,
      );
      under.forEach(({ width }) => {
        expect(width).toBeLessThanOrEqual(WIDTH);
      });
    });
  });

  it("sets the title on top, then the page's words a line height apart", () => {
    const lines = LONGEST_HEADINGS[0]?.lines.filter(({ x }) => x === LEFT) ?? [];
    const [title, ...words] = lines;
    expect(title).toMatchObject({ text: "Dovetail layout", top: TOP, size: HEADING.titleSize });
    expect(title?.weight).toBe(CLI_CONFIG.weights.bold);
    expect(title?.y).toBeGreaterThanOrEqual(TOP);
    words.forEach(({ size, height, y, top }) => {
      expect(size).toBe(HEADING.textSize);
      expect(height).toBe(HEADING.lineHeight);
      expect(y).toBeLessThan(top);
    });
    const gaps = words.slice(1).map(({ top }, index) => top - (words[index]?.top ?? 0));
    expect(new Set(gaps)).toEqual(
      new Set([HEADING.lineHeight, HEADING.lineHeight + HEADING.textGap]),
    );
    expect(words[0]?.top).toBeCloseTo(
      (title?.top ?? 0) + (title?.height ?? 0) + HEADING.titleGap,
      9,
    );
  });

  it("fits the heading of a layout on one page", () => {
    const [heading] = headingsOf(printedOf(START));
    expect(heading?.lines.at(-1)).toMatchObject({ text: "Full size." });
    heading?.lines.forEach(({ top, height }) => {
      expect(top + height).toBeLessThanOrEqual(TOP + HEAD);
    });
  });
});
