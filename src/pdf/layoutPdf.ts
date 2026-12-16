import type { LayoutFigure } from "dovetail-designer/core";
import type { PrintPage } from "dovetail-designer/core";
import type { PrintedLayout } from "dovetail-designer/core";
import type { Units } from "dovetail-designer/core";
import { CONFIG } from "dovetail-designer/core";
import { PRINT_STYLE } from "dovetail-designer/core";
import { printPages } from "dovetail-designer/core";
import { CLI_CONFIG } from "../config.ts";
import { drawSvg } from "./drawMarkup.ts";
import { extentOf } from "./drawMarkup.ts";
import { fontFor } from "./pdfDocument.ts";
import { pdfDocument } from "./pdfDocument.ts";
import type { StyleRule } from "./printStyle.ts";
import { readStyle } from "./printStyle.ts";

const { pointsPerMillimeter: PER_MM, heading: HEADING, weights: WEIGHTS } = CLI_CONFIG;
const { page: PAGE, margin: MARGIN, head: HEAD, area: AREA, colors: COLORS } = CONFIG.print;

const RULES: ReadonlyArray<StyleRule> = readStyle(PRINT_STYLE);

interface Words {
  readonly text: string;
  readonly weight: number;
  readonly size: number;
  readonly gap: number;
}

function written(
  document: PDFKit.PDFDocument,
  words: ReadonlyArray<Words>,
  x: number,
  y: number,
  width: number,
): void {
  words.reduce((top, { text, weight, size, gap }) => {
    document.font(fontFor(weight)).fontSize(size).fillColor(COLORS.ink);
    const options = { width, lineGap: 0 };
    document.text(text, x, top, options);
    return top + document.heightOfString(text, options) + gap;
  }, y);
}

function calibrationRow(
  document: PDFKit.PDFDocument,
  { calibration, calibrationNote }: PrintedLayout,
  right: number,
  top: number,
): number {
  const bar = extentOf(calibration);
  document.font(fontFor(WEIGHTS.regular)).fontSize(HEADING.textSize);
  const noteWidth = Math.min(document.widthOfString(calibrationNote), HEADING.noteWidth);
  const noteHeight = document.heightOfString(calibrationNote, { width: noteWidth });
  const height = Math.max(bar.height, noteHeight);
  const width = bar.width + HEADING.calibrationGap + noteWidth;
  const left = right - width;
  drawSvg(document, RULES, calibration, left, top + (height - bar.height) / 2);
  written(
    document,
    [{ text: calibrationNote, weight: WEIGHTS.regular, size: HEADING.textSize, gap: 0 }],
    left + bar.width + HEADING.calibrationGap,
    top + (height - noteHeight) / 2,
    noteWidth,
  );
  return width;
}

function printed(document: PDFKit.PDFDocument, layout: PrintedLayout, page: PrintPage): void {
  document.addPage({ size: [PAGE.width * PER_MM, PAGE.height * PER_MM], margin: 0 });
  const left = MARGIN * PER_MM;
  const top = MARGIN * PER_MM;
  const right = left + AREA.width * PER_MM;
  document.save();
  document.rect(left, top, right - left, HEAD * PER_MM).clip();
  const row = calibrationRow(document, layout, right, top);
  const text = { weight: WEIGHTS.regular, size: HEADING.textSize, gap: HEADING.textGap };
  written(
    document,
    [
      { text: page.title, weight: WEIGHTS.bold, size: HEADING.titleSize, gap: HEADING.titleGap },
      { ...text, text: page.about },
      { ...text, text: page.placement },
    ],
    left,
    top,
    right - left - row - HEADING.columnGap,
  );
  document.restore();
  drawSvg(document, RULES, page.drawing, left, top + HEAD * PER_MM);
}

/**
 * The layout as the app prints it, as a PDF: on US letter pages, each headed by its words and the
 * calibration bar with its note, cut off at the heading's height as the app's are, and holding its
 * part of the drawing at full size, `lines` describing the joint and the bar in `units`. Titled
 * `title`.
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
