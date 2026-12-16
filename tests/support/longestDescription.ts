import type { Design } from "dovetail-designer/core";
import { parseDocument } from "dovetail-designer/core";

/**
 * A mitered through design with every part a page heading can describe, in millimeters, which
 * prints on 20 pages: the longest heading the designer writes.
 */
export const LONGEST_DESCRIPTION: Design = parseDocument(
  JSON.stringify({
    format: "dovetail-design",
    version: 1,
    units: "mm",
    width: 762.3,
    slope: "1:7.5",
    proud: 1.6,
    chamfer: 0.8,
    tail_board: { thickness: 19.1, species: "mahogany" },
    pin_board: { thickness: 19.1, species: "mahogany" },
    joint: { type: "mitered", top: 12.7, bottom: 12.7, miter_style: "half_tail" },
    layout: { type: "even", tails: 12 },
  }),
);
