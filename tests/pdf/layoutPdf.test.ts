import type { Design } from "dovetail-designer/core";
import type { Fitted } from "dovetail-designer/core";
import type { Marking } from "dovetail-designer/core";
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

const LEFT = CONFIG.print.margin * POINTS_PER_MM;
const TOP = LEFT + CONFIG.print.head * POINTS_PER_MM;

function fittedOf(design: Design): Fitted {
  const fitted = evaluate(design);
  if (fitted.kind !== "fitted") {
    throw new Error(fitted.message);
  }
  return fitted;
}

function fittedAt(width: number): Fitted {
  return fittedOf({ ...START, width });
}

async function pdfOf(fitted: Fitted, marking: Marking = "dimensions"): Promise<Uint8Array> {
  const figure = layoutFigure(fitted, marking);
  return layoutPdf(figure, fitted.summary.lines, fitted.design.units, "through-even-6in-layout");
}

/** A page's drawing: the part of the page it shows in, in points, and how it is placed there. */
interface PlacedDrawing {
  readonly width: number;
  readonly height: number;
  /** Where the drawing's origin is on the page, in points. */
  readonly x: number;
  readonly y: number;
  /** How many points a millimeter takes, across and down. */
  readonly scale: readonly [number, number];
  /** The drawing's own content, in its millimeters. */
  readonly content: string;
}

const PLACED = new RegExp(
  `\\n${LEFT} ${TOP} ([\\d.]+) ([\\d.]+) re\\nW n\\n1 0 0 1 (\\S+) (\\S+) cm\\n` +
    "(\\S+) 0 0 (\\S+) 0 0 cm\\n([^]*?)endstream",
  "g",
);

function drawingsIn(text: string): ReadonlyArray<PlacedDrawing> {
  return [...text.matchAll(PLACED)].map(([, width, height, x, y, across, down, content]) => ({
    width: Number(width),
    height: Number(height),
    x: Number(x),
    y: Number(y),
    scale: [Number(across), Number(down)],
    content: content ?? "",
  }));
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
    const [drawing, ...others] = drawingsIn(pdfText(await pdfOf(fitted)));
    expect(others).toEqual([]);
    expect(drawing?.width).toBeCloseTo((page?.tile.box.width ?? 0) * POINTS_PER_MM, 2);
    expect(drawing?.height).toBeCloseTo((page?.tile.box.height ?? 0) * POINTS_PER_MM, 2);
    expect(drawing?.scale[0]).toBeCloseTo(POINTS_PER_MM, 5);
    expect(drawing?.scale[1]).toBeCloseTo(POINTS_PER_MM, 5);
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
    const fitted = fittedOf(LONGEST_DESCRIPTION);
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

  describe("with a page cut short to keep the joint whole", () => {
    const thickness = 19.05;
    const halfBlind: Design = {
      ...START,
      pinBoard: { ...START.pinBoard, thickness },
      joint: { type: "half_blind", lap: 4.7625 },
      layout: { type: "graduated", tails: 4 },
    };
    const pdf = pdfOf(fittedOf(halfBlind), "ruler");

    it("keeps both pages full letter pages, each with its heading and calibration bar", async () => {
      const bytes = await pdf;
      const text = pdfText(bytes);
      expect(pageSizes(bytes)).toEqual([
        [612, 792],
        [612, 792],
      ]);
      const width = CONFIG.print.area.width * POINTS_PER_MM;
      const head = CONFIG.print.head * POINTS_PER_MM;
      expect(text.split(`\n${LEFT} ${LEFT} ${width} ${head} re\nW n`)).toHaveLength(3);
      const bars = [...text.matchAll(/1 0 0 1 (\S+ \S+) cm\n72 0 0 72 0 0 cm/g)];
      expect(bars).toHaveLength(2);
      expect(new Set(bars.map(([, place]) => place)).size).toBe(1);
    });

    it("draws the short page from the same corner, at full size", async () => {
      const drawings = drawingsIn(pdfText(await pdf));
      const [short] = drawings;
      const full = CONFIG.print.area.width * POINTS_PER_MM;
      expect(drawings).toHaveLength(2);
      expect(short?.width).toBeLessThan(full - 1);
      drawings.forEach(({ scale }) => {
        expect(scale[0]).toBeCloseTo(POINTS_PER_MM, 5);
        expect(scale[1]).toBeCloseTo(POINTS_PER_MM, 5);
      });
    });

    it("has the whole joint, from the baseline through the lap, past the seam on the second page", async () => {
      const shown = drawingsIn(pdfText(await pdf)).map(({ x, y, width, height }) => ({
        left: (LEFT - x) / POINTS_PER_MM,
        right: (LEFT + width - x) / POINTS_PER_MM,
        top: (TOP - y) / POINTS_PER_MM,
        bottom: (TOP + height - y) / POINTS_PER_MM,
      }));
      const seam = (shown[1]?.left ?? 0) + CONFIG.print.overlap / 2;
      expect(seam).toBeLessThan(-thickness);
      expect(shown[1]?.right).toBeGreaterThan(0);
      expect(shown[1]?.top).toBeLessThan(-halfBlind.width);
      expect(shown[1]?.bottom).toBeGreaterThan(0);
    });

    it("draws the seam line and its crosses on both pages, in the middle of the overlap", async () => {
      const [first, second] = drawingsIn(pdfText(await pdf));
      const seam = /\n(\S+) \S+ m\n\1 \S+ l\n\S+ w\n0 J\n0 j\n\[2 2\] 0 d\n/;
      const cross = /\n(\S+) (\S+) m\n\S+ \2 l\n(\S+) \S+ m\n\3 \S+ l\n/g;
      const at = Number(seam.exec(first?.content ?? "")?.[1]);
      const half = (CONFIG.print.overlap / 2) * POINTS_PER_MM;
      const pageX = (x: number | undefined): number => (x ?? 0) + at * POINTS_PER_MM;
      expect(pageX(first?.x)).toBeCloseTo(LEFT + (first?.width ?? 0) - half, 2);
      expect(pageX(second?.x)).toBeCloseTo(LEFT + half, 2);
      expect(Number(seam.exec(second?.content ?? "")?.[1])).toBe(at);
      const crossesOf = (content: string | undefined): ReadonlyArray<string> =>
        [...(content ?? "").matchAll(cross)]
          .filter(([, , , x]) => Number(x) === at)
          .map(([whole]) => whole);
      expect(crossesOf(first?.content)).toHaveLength(4);
      expect(crossesOf(second?.content)).toEqual(crossesOf(first?.content));
      expect(second?.y).toBe(first?.y);
    });
  });

  it("draws the calibration bar in the design's units", async () => {
    const text = pdfText(await pdfOf(fittedOf({ ...START, units: "mm" })));
    expect(text).toContain(`${POINTS_PER_MM.toFixed(6)} 0 0 ${POINTS_PER_MM.toFixed(6)} 0 0 cm`);
    expect(text).not.toContain("\n72 0 0 72 0 0 cm");
  });
});
