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

function headed(design: Design, marking: Marking): Headed {
  const page = printPage(fittedOf(design), marking);
  const width = CONFIG.print.area[page.orientation].width * PER_MM;
  return { page, width, lines: pageHeading(pdfDocument("heading").document, page, width) };
}

describe("pageHeading", () => {
  it.each([
    { marking: "dimensions", orientation: "portrait" },
    { marking: "ruler", orientation: "landscape" },
  ] as const)(
    "shows every word of the longest heading, in order, within its height and width, $orientation",
    ({ marking, orientation }) => {
      const { page, width, lines } = headed(LONGEST_DESCRIPTION, marking);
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

  it("runs the words across the full width before starting another line", () => {
    const { width, lines } = headed(LONGEST_DESCRIPTION, "dimensions");
    const [, first, second] = lines;
    const { document } = pdfDocument("heading");
    document.font("Inter 400").fontSize(HEADING.textSize);
    const next = second?.text.split(" ")[0] ?? "";
    expect(document.widthOfString(`${first?.text ?? ""} ${next}`)).toBeGreaterThan(width);
  });

  it.each(["dimensions", "ruler"] as const)(
    "leaves a quarter inch above the title, with %s",
    (marking) => {
      const [title] = headed(LONGEST_DESCRIPTION, marking).lines;
      expect(title?.top).toBe(CLI_CONFIG.pointsPerInch / 4);
    },
  );

  it("sets the title on top, then the description and the scale, a line height apart", () => {
    const { page, lines } = headed(LONGEST_DESCRIPTION, "dimensions");
    const [title, ...words] = lines;
    expect(title).toMatchObject({
      text: page.title,
      top: HEADING.spaceAbove,
      size: HEADING.titleSize,
      weight: WEIGHTS.bold,
    });
    words.forEach(({ size, weight, height, y, top }) => {
      expect(size).toBe(HEADING.textSize);
      expect(weight).toBe(WEIGHTS.regular);
      expect(height).toBe(HEADING.lineHeight);
      expect(y).toBeLessThan(top);
    });
    expect(words[0]?.top).toBeCloseTo(
      HEADING.spaceAbove + (title?.height ?? 0) + HEADING.titleGap,
      9,
    );
    const gaps = words
      .slice(1)
      .map(({ top }, index) => Number((top - (words[index]?.top ?? 0)).toFixed(6)));
    expect(gaps).toEqual([HEADING.lineHeight, HEADING.lineHeight + HEADING.textGap]);
    expect(words.at(-1)?.text).toBe("Scale: 1:4.27.");
  });

  it("gives full size as a ratio", () => {
    expect(headed(START, "dimensions").lines.at(-1)?.text).toBe("Scale: 1:1.");
  });
});
