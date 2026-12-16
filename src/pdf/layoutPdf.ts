import type { LayoutFigure } from "dovetail-designer/core";
import type { PrintPage } from "dovetail-designer/core";
import type { PrintedLayout } from "dovetail-designer/core";
import type { Units } from "dovetail-designer/core";
import { CONFIG } from "dovetail-designer/core";
import { PRINT_STYLE } from "dovetail-designer/core";
import { printPages } from "dovetail-designer/core";
import { CLI_CONFIG } from "../config.ts";
import { drawSvg } from "./drawMarkup.ts";
import { pageHeading } from "./pageHeading.ts";
import { fontFor } from "./pdfDocument.ts";
import { pdfDocument } from "./pdfDocument.ts";
import type { StyleRule } from "./printStyle.ts";
import { readStyle } from "./printStyle.ts";

const { pointsPerMillimeter: PER_MM } = CLI_CONFIG;
const { page: PAGE, margin: MARGIN, head: HEAD, area: AREA, colors: COLORS } = CONFIG.print;

const RULES: ReadonlyArray<StyleRule> = readStyle(PRINT_STYLE);

function printed(document: PDFKit.PDFDocument, layout: PrintedLayout, page: PrintPage): void {
  document.addPage({ size: [PAGE.width * PER_MM, PAGE.height * PER_MM], margin: 0 });
  const left = MARGIN * PER_MM;
  const top = MARGIN * PER_MM;
  const width = AREA.width * PER_MM;
  const heading = pageHeading(document, layout, page, left, top, width);
  document.save();
  document.rect(left, top, width, HEAD * PER_MM).clip();
  drawSvg(document, RULES, layout.calibration, heading.bar.x, heading.bar.y);
  heading.lines.forEach(({ text, weight, size, x, y }) => {
    document.font(fontFor(weight)).fontSize(size).fillColor(COLORS.ink);
    document.text(text, x, y, { lineBreak: false });
  });
  document.restore();
  drawSvg(document, RULES, page.drawing, left, top + HEAD * PER_MM);
}

/**
 * The layout as the app prints it, as a PDF: on US letter pages, each headed by the calibration bar
 * with its note and the page's words, laid out by {@link pageHeading} and cut off at the heading's
 * height as the app's are, and holding its part of the drawing at full size, `lines` describing the
 * joint and the bar in `units`. Titled `title`.
 */
export async function layoutPdf(
  figure: LayoutFigure,
  lines: ReadonlyArray<string>,
  units: Units,
  title: string,
): Promise<Uint8Array> {
  const layout = printPages(figure, lines, units);
  const { document, bytes } = pdfDocument(title);
  layout.pages.forEach((page) => {
    printed(document, layout, page);
  });
  return bytes();
}
