import type { Design } from "dovetail-designer/core";
import type { Marking } from "dovetail-designer/core";
import type { PrintPage } from "dovetail-designer/core";
import { CONFIG } from "dovetail-designer/core";
import { printPage } from "dovetail-designer/core";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { CLI_CONFIG } from "../../src/config.ts";
import type { HeadingLine } from "../../src/pdf/pageHeading.ts";
import { pageHeading } from "../../src/pdf/pageHeading.ts";
import { pdfDocument } from "../../src/pdf/pdfDocument.ts";
import { LONGEST_DESCRIPTION } from "../support/longestDescription.ts";
import { START } from "../support/questions.ts";
import { fittedOf } from "../support/questions.ts";

const PER_MM = CLI_CONFIG.pointsPerMillimeter;
const HEAD = CONFIG.print.head * PER_MM;
const { heading: HEADING, weights: WEIGHTS } = CLI_CONFIG;

interface Headed {
  readonly page: PrintPage;
  readonly width: number;
  readonly lines: ReadonlyArray<HeadingLine>;
}

async function headed(design: Design, marking: Marking): Promise<Headed> {
  const page = printPage(fittedOf(design), marking);
  const width = CONFIG.print.area[page.orientation].width * PER_MM;
  const { document } = await pdfDocument("heading");
  return { page, width, lines: pageHeading(document, page, width) };
}

describe("pageHeading", () => {
  it.each([
    { marking: "dimensions", orientation: "portrait" },
    { marking: "ruler", orientation: "landscape" },
  ] as const)(
    "shows every word of the longest heading, in order, within its height and width, $orientation",
    async ({ marking, orientation }) => {
      const { page, width, lines } = await headed(LONGEST_DESCRIPTION, marking);
      expect(page.orientation).toBe(orientation);
      expect(lines.map(({ text }) => text).join(" ")).toBe(
        [page.title, page.about, page.scaleNote].join(" "),
      );
      lines.forEach((line) => {
        expect(line.top).toBeGreaterThanOrEqual(0);
        expect(line.top + line.height).toBeLessThanOrEqual(HEAD);
        expect(line.width).toBeLessThanOrEqual(width);
      });
    },
  );

  it("runs the words across the full width before starting another line", async () => {
    const { width, lines } = await headed(LONGEST_DESCRIPTION, "dimensions");
    const [, first, second] = lines;
    const { document } = await pdfDocument("heading");
    document.font("Inter 400").fontSize(HEADING.textSize);
    const next = second?.text.split(" ")[0] ?? "";
    expect(document.widthOfString(`${first?.text ?? ""} ${next}`)).toBeGreaterThan(width);
  });

  it("sets the title on top, then the description and the scale, a line height apart", async () => {
    const { page, lines } = await headed(LONGEST_DESCRIPTION, "dimensions");
    const [title, ...words] = lines;
    expect(title).toMatchObject({
      text: page.title,
      top: 0,
      size: HEADING.titleSize,
      weight: WEIGHTS.bold,
    });
    words.forEach(({ size, weight, height, y, top }) => {
      expect(size).toBe(HEADING.textSize);
      expect(weight).toBe(WEIGHTS.regular);
      expect(height).toBe(HEADING.lineHeight);
      expect(y).toBeLessThan(top);
    });
    expect(words[0]?.top).toBeCloseTo((title?.height ?? 0) + HEADING.titleGap, 9);
    const gaps = words
      .slice(1)
      .map(({ top }, index) => Number((top - (words[index]?.top ?? 0)).toFixed(6)));
    expect(gaps).toEqual([HEADING.lineHeight, HEADING.lineHeight + HEADING.textGap]);
    expect(words.at(-1)?.text).toBe("Scale: 1:4.27.");
  });

  it("gives full size as a ratio", async () => {
    const { lines } = await headed(START, "dimensions");
    expect(lines.at(-1)?.text).toBe("Scale: 1:1.");
  });
});
