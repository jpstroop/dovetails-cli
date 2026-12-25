import type { Fitted } from "dovetail-designer/core";
import type { Marking } from "dovetail-designer/core";
import { CONFIG } from "dovetail-designer/core";
import { PRINT_STYLE } from "dovetail-designer/core";
import { printPage } from "dovetail-designer/core";
import { CLI_CONFIG } from "../config.ts";
import { drawSvg } from "./drawMarkup.ts";
import { pageHeading } from "./pageHeading.ts";
import { fontFor } from "./pdfDocument.ts";
import { pdfDocument } from "./pdfDocument.ts";
import type { StyleRule } from "./printStyle.ts";
import { readStyle } from "./printStyle.ts";

const { pointsPerMillimeter: PER_MM } = CLI_CONFIG;
const { page: SHEET, margin: MARGIN, head: HEAD, area: AREA, colors: COLORS } = CONFIG.print;

const RULES: ReadonlyArray<StyleRule> = readStyle(PRINT_STYLE);

/**
 * The layout as the app prints it, as a PDF titled `title`: one US letter page, headed by the words
 * describing the joint and the drawing's scale, cut off at the heading's height as the app's are,
 * above the whole drawing. Where the app turns a page in landscape sideways on a portrait sheet, the
 * sheet here is landscape and the page upright.
 */
export async function layoutPdf(
  fitted: Fitted,
  marking: Marking,
  title: string,
): Promise<Uint8Array> {
  const page = printPage(fitted, marking);
  const width = AREA[page.orientation].width * PER_MM;
  const head = HEAD * PER_MM;
  const { document, bytes } = await pdfDocument(title);
  document.addPage({
    size: [SHEET.width * PER_MM, SHEET.height * PER_MM],
    layout: page.orientation,
    margin: 0,
  });
  document.translate(MARGIN * PER_MM, MARGIN * PER_MM);
  document.save();
  document.rect(0, 0, width, head).clip();
  pageHeading(document, page, width).forEach(({ text, weight, size, y }) => {
    document.font(fontFor(weight)).fontSize(size).fillColor(COLORS.ink);
    document.text(text, 0, y, { lineBreak: false });
  });
  document.restore();
  drawSvg(document, RULES, page.drawing, 0, head);
  return bytes();
}
