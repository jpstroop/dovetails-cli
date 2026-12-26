import { CONFIG as DESIGNER } from "dovetail-designer/core";

/** Points in an inch, the PDF's unit. */
const POINTS_PER_INCH = 72;

/**
 * The tool's own sizes and choices, in one place. The page, its margins and the heading's height
 * come from the designer; the heading's type sizes and gaps follow the designer's print stylesheet.
 */
export const CLI_CONFIG = {
  /** The folder in the project the files are written in unless `--out` says otherwise. */
  outFolder: "out",
  /** Points in an inch and in a millimeter. */
  pointsPerInch: POINTS_PER_INCH,
  pointsPerMillimeter: POINTS_PER_INCH / DESIGNER.inch,
  /** The printed page's heading. */
  heading: {
    /** The space above the title, in points: 1⁄4″. */
    spaceAbove: POINTS_PER_INCH / 4,
    /** The title's size and the space below it, in points. */
    titleSize: 13,
    titleGap: 2,
    /** The size and line height of the heading's other lines and the space below each, in points. */
    textSize: 8,
    lineHeight: 9,
    textGap: 2,
  },
  /** The font weights of plain text, the view titles and the page title. */
  weights: { regular: 400, semibold: 600, bold: 700 },
} as const;
