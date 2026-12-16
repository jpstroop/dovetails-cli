import type { PrintPage } from "dovetail-designer/core";
import type { PrintedLayout } from "dovetail-designer/core";
import { CLI_CONFIG } from "../config.ts";
import { extentOf } from "./drawMarkup.ts";
import { fontFor } from "./pdfDocument.ts";

const { heading: HEADING, weights: WEIGHTS } = CLI_CONFIG;

/** One line of a page heading's words, placed on the page, in points. */
export interface HeadingLine {
  readonly text: string;
  readonly weight: number;
  readonly size: number;
  readonly x: number;
  /** The top of the line's box, and its height. */
  readonly top: number;
  readonly height: number;
  /** Where the text is drawn from: the top of its font's ascent, centered in the line's box. */
  readonly y: number;
  /** How wide the text runs. */
  readonly width: number;
}

/** A rectangle on the page, in points. */
interface Area {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/**
 * A page heading laid out as the app's print lays it out: the calibration bar and its note at the
 * top right, with the title and the page's words running beside them and then under them across
 * the full width.
 */
export interface PageHeading {
  /** The calibration bar with its note, and where the bar is drawn from. */
  readonly row: Area;
  readonly bar: { readonly x: number; readonly y: number };
  /** The note's lines, then the title's and the words'. */
  readonly lines: ReadonlyArray<HeadingLine>;
}

interface Paragraph {
  readonly text: string;
  readonly weight: number;
  readonly size: number;
  readonly lineHeight: number | undefined;
}

interface Wrapped {
  readonly lines: ReadonlyArray<HeadingLine>;
  /** The bottom of the last line's box. */
  readonly bottom: number;
}

function wrapped(
  document: PDFKit.PDFDocument,
  { text, weight, size, lineHeight }: Paragraph,
  x: number,
  top: number,
  widthAt: (lineTop: number) => number,
): Wrapped {
  document.font(fontFor(weight)).fontSize(size);
  const height = lineHeight ?? document.currentLineHeight(true);
  const offset = (height - document.currentLineHeight()) / 2;
  const line = (words: string, at: number): HeadingLine => ({
    text: words,
    weight,
    size,
    x,
    top: at,
    height,
    y: at + offset,
    width: document.widthOfString(words),
  });
  const lines = text.split(" ").reduce<ReadonlyArray<HeadingLine>>((sofar, word) => {
    const last = sofar.at(-1);
    if (last === undefined) {
      return [line(word, top)];
    }
    const longer = line(`${last.text} ${word}`, last.top);
    return longer.width <= widthAt(last.top)
      ? [...sofar.slice(0, -1), longer]
      : [...sofar, line(word, last.top + height)];
  }, []);
  return { lines, bottom: top + lines.length * height };
}

/**
 * Lays out a printed page's heading in the area from `left`, `top`, `width` points wide, measuring
 * its words in the PDF's fonts.
 */
export function pageHeading(
  document: PDFKit.PDFDocument,
  { calibration, calibrationNote }: PrintedLayout,
  { title, about, placement }: PrintPage,
  left: number,
  top: number,
  width: number,
): PageHeading {
  const text = { weight: WEIGHTS.regular, size: HEADING.textSize, lineHeight: HEADING.lineHeight };
  const bar = extentOf(calibration);
  document.font(fontFor(text.weight)).fontSize(text.size);
  const noteWidth = Math.min(document.widthOfString(calibrationNote), HEADING.noteWidth);
  const noteX = left + width - noteWidth;
  const unplaced = wrapped(document, { ...text, text: calibrationNote }, noteX, 0, () => noteWidth);
  const noteHeight = unplaced.bottom + HEADING.textGap;
  const row: Area = {
    left: noteX - HEADING.calibrationGap - bar.width,
    top,
    width: bar.width + HEADING.calibrationGap + noteWidth,
    height: Math.max(bar.height, noteHeight),
  };
  const noteTop = top + (row.height - noteHeight) / 2;
  const note = unplaced.lines.map((line) => ({
    ...line,
    top: line.top + noteTop,
    y: line.y + noteTop,
  }));
  const beside = width - row.width - HEADING.columnGap;
  const widthAt = (lineTop: number): number => (lineTop < top + row.height ? beside : width);
  const titled = wrapped(
    document,
    { text: title, weight: WEIGHTS.bold, size: HEADING.titleSize, lineHeight: undefined },
    left,
    top,
    widthAt,
  );
  const described = wrapped(
    document,
    { ...text, text: about },
    left,
    titled.bottom + HEADING.titleGap,
    widthAt,
  );
  const placed = wrapped(
    document,
    { ...text, text: placement },
    left,
    described.bottom + HEADING.textGap,
    widthAt,
  );
  return {
    row,
    bar: { x: row.left, y: top + (row.height - bar.height) / 2 },
    lines: [...note, ...titled.lines, ...described.lines, ...placed.lines],
  };
}
