import { CONFIG as DESIGNER } from "dovetail-designer/core";

/** Points in an inch, the PDF's unit. */
const POINTS_PER_INCH = 72;

/**
 * The tool's own sizes and choices, in one place. The page, its margins and the heading's height
 * come from the designer; the heading's type sizes and gaps follow the designer's print stylesheet.
 */
export const CLI_CONFIG = {
  /** Points in an inch, a millimeter and a CSS pixel. */
  pointsPerInch: POINTS_PER_INCH,
  pointsPerMillimeter: POINTS_PER_INCH / DESIGNER.inch,
  pointsPerPixel: 0.75,
  /** The marking the layout is drawn with, as the designer first shows it. */
  marking: "dimensions",
  /** Each printed page's heading. */
  heading: {
    /** The title's size and the space below it, in points. */
    titleSize: 13,
    titleGap: 2,
    /** The size of the heading's other lines and the space below each, in points. */
    textSize: 8,
    textGap: 2,
    /** The space between the heading's words and the calibration bar, in points. */
    columnGap: 12,
    /** The space between the calibration bar and its note, in points. */
    calibrationGap: 8,
    /** The widest the calibration note runs, in points. */
    noteWidth: 2.2 * POINTS_PER_INCH,
  },
  /** The font weights of plain text, the view titles and the page titles. */
  weights: { regular: 400, semibold: 600, bold: 700 },
} as const;
