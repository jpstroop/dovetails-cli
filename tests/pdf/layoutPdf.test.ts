import type { Design } from "dovetail-designer/core";
import type { Marking } from "dovetail-designer/core";
import { CONFIG } from "dovetail-designer/core";
import { MARKINGS } from "dovetail-designer/core";
import { layoutFigure } from "dovetail-designer/core";
import { printPage } from "dovetail-designer/core";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { layoutPdf } from "../../src/pdf/layoutPdf.ts";
import { pageHeading } from "../../src/pdf/pageHeading.ts";
import { pdfDocument } from "../../src/pdf/pdfDocument.ts";
import { LONGEST_DESCRIPTION } from "../support/longestDescription.ts";
import { pageSizes } from "../support/pdfText.ts";
import { pdfText } from "../support/pdfText.ts";
import { START } from "../support/questions.ts";
import { fittedOf } from "../support/questions.ts";

const POINTS_PER_MM = 72 / 25.4;
const MARGIN = 36;
const HEAD = 68.4;
const SHEETS = { portrait: [612, 792], landscape: [792, 612] } as const;

const HALF_BLIND: Design = {
  ...START,
  pinBoard: { ...START.pinBoard, thickness: 19.05 },
  joint: { type: "half_blind", lap: 4.7625 },
  layout: { type: "graduated", tails: 4 },
};

const WIDE: Design = { ...START, width: 914.4 };

async function pdfOf(design: Design, marking: Marking): Promise<Uint8Array> {
  return layoutPdf(fittedOf(design), marking, "through-even-6in-layout");
}

const UPRIGHT = `1 0 0 1 ${MARGIN} ${MARGIN} cm\n`;

const CONTENTS = new RegExp(
  `1 0 0 -1 0 (\\S+) cm\\n([^]*?)q\\n0 0 (\\S+) ${HEAD} re\\nW n\\n([^]*?)\\nQ\\nq\\n` +
    `0 ${HEAD} (\\S+) (\\S+) re\\nW n\\n1 0 0 1 (\\S+) (\\S+) cm\\n(\\S+) 0 0 (\\S+) 0 0 cm\\n`,
);

interface Contents {
  /** The height the page's contents are measured down from. */
  readonly top: number;
  /** How the page's contents are placed on the sheet. */
  readonly placed: string;
  readonly headingWidth: number;
  readonly heading: string;
  /** The drawing's size below the heading, where its origin is, and points to its millimeter. */
  readonly width: number;
  readonly height: number;
  readonly x: number;
  readonly y: number;
  readonly scale: readonly [number, number];
}

function contentsOf(pdf: Uint8Array): Contents {
  const found = CONTENTS.exec(pdfText(pdf));
  if (found === null) {
    throw new Error("The page isn't a heading above a drawing.");
  }
  const [, top, placed = "", headingWidth, heading = "", width, height, x, y, across, down] = found;
  return {
    top: Number(top),
    placed,
    headingWidth: Number(headingWidth),
    heading,
    width: Number(width),
    height: Number(height),
    x: Number(x),
    y: Number(y),
    scale: [Number(across), Number(down)],
  };
}

describe("layoutPdf", () => {
  it("is one US letter page, titled", async () => {
    const pdf = await pdfOf(START, "dimensions");
    expect(pageSizes(pdf)).toEqual([SHEETS.portrait]);
    expect(pdfText(pdf)).toContain("(through-even-6in-layout)");
  });

  it.each(
    Object.entries({ START, HALF_BLIND, WIDE, LONGEST_DESCRIPTION }).flatMap(([name, design]) =>
      MARKINGS.map((marking) => ({ name, design, marking })),
    ),
  )(
    "prints $name with $marking whole and upright on one sheet, inside its margins",
    async ({ design, marking }) => {
      const pdf = await pdfOf(design, marking);
      const page = printPage(fittedOf(design), marking);
      const [across, down] = SHEETS[page.orientation];
      const { top: sheetTop, placed, headingWidth, width, height, x, y, scale } = contentsOf(pdf);
      expect(pageSizes(pdf)).toEqual([[across, down]]);
      expect(pdfText(pdf)).not.toContain("/Rotate");
      expect(sheetTop).toBe(down);
      expect(placed).toBe(UPRIGHT);
      expect(headingWidth).toBeLessThanOrEqual(across - 2 * MARGIN);
      expect(width).toBeLessThanOrEqual(across - 2 * MARGIN);
      expect(HEAD + height).toBeLessThanOrEqual(down - 2 * MARGIN);
      const [left = 0, top = 0, wide = 0, high = 0] = String(page.drawing.attributes["viewBox"])
        .split(" ")
        .map(Number);
      expect(scale[0]).toBe(scale[1]);
      expect(scale[0] / POINTS_PER_MM).toBeCloseTo(page.scale, 3);
      expect(x + left * scale[0]).toBeGreaterThan(-0.01);
      expect(x + (left + wide) * scale[0]).toBeLessThan(width + 0.01);
      expect(y + top * scale[1]).toBeGreaterThan(HEAD - 0.01);
      expect(y + (top + high) * scale[1]).toBeLessThan(HEAD + height + 0.01);
    },
  );

  it("draws a layout that fits at full size", async () => {
    const { width, height, scale } = contentsOf(await pdfOf(START, "dimensions"));
    const { box } = layoutFigure(fittedOf(START), "dimensions");
    expect(width).toBeCloseTo(box.width * POINTS_PER_MM, 2);
    expect(height).toBeCloseTo(box.height * POINTS_PER_MM, 2);
    expect(scale[0]).toBeCloseTo(POINTS_PER_MM, 3);
  });

  it("gives a page in landscape a landscape sheet, with its heading across it", async () => {
    const pdf = await pdfOf(HALF_BLIND, "ruler");
    const { headingWidth } = contentsOf(pdf);
    expect(pageSizes(pdf)).toEqual([SHEETS.landscape]);
    expect(headingWidth).toBeCloseTo(CONFIG.print.area.landscape.width * POINTS_PER_MM, 5);
  });

  it.each(["dimensions", "ruler"] as const)(
    "draws every line of the longest heading, with %s",
    async (marking) => {
      const { heading, headingWidth } = contentsOf(await pdfOf(LONGEST_DESCRIPTION, marking));
      const { document } = await pdfDocument("heading");
      const lines = pageHeading(
        document,
        printPage(fittedOf(LONGEST_DESCRIPTION), marking),
        headingWidth,
      );
      const drawn = [...heading.matchAll(/1 0 0 1 (\S+) \S+ Tm\n\/F\d+ (\S+) Tf/g)].map(
        ([, x, size]) => [Number(x), Number(size)],
      );
      expect(drawn).toEqual(lines.map(({ size }) => [0, size]));
      expect(drawn.length).toBeGreaterThan(3);
    },
  );
});
