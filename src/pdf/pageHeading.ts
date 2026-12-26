import type { PrintPage } from "dovetail-designer/core";
import { CLI_CONFIG } from "../config.ts";
import { fontFor } from "./pdfDocument.ts";

const { heading: HEADING, weights: WEIGHTS } = CLI_CONFIG;

/** One line of the page heading's words, placed below the heading's top, in points. */
export interface HeadingLine {
  readonly text: string;
  readonly weight: number;
  readonly size: number;
  /** The top of the line's box, and its height. */
  readonly top: number;
  readonly height: number;
  /** Where the text is drawn from: the top of its font's ascent, centered in the line's box. */
  readonly y: number;
  /** How wide the text runs. */
  readonly width: number;
}

interface Paragraph {
  readonly text: string;
  readonly weight: number;
  readonly size: number;
  readonly lineHeight: number | undefined;
  /** The space below it. */
  readonly gap: number;
}

interface Wrapped {
  readonly lines: ReadonlyArray<HeadingLine>;
  /** Where the next paragraph's top is. */
  readonly next: number;
}

function wrapped(
  document: PDFKit.PDFDocument,
  { text, weight, size, lineHeight, gap }: Paragraph,
  top: number,
  widest: number,
): Wrapped {
  document.font(fontFor(weight)).fontSize(size);
  const height = lineHeight ?? document.currentLineHeight(true);
  const offset = (height - document.currentLineHeight()) / 2;
  const line = (words: string, at: number): HeadingLine => ({
    text: words,
    weight,
    size,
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
    return longer.width <= widest
      ? [...sofar.slice(0, -1), longer]
      : [...sofar, line(word, last.top + height)];
  }, []);
  return { lines, next: top + lines.length * height + gap };
}

/**
 * Lays out the printed page's heading `width` points wide, as the app's print does: a space, its
 * title, then the lines describing the joint and the scale, each below the last, measured in the
 * PDF's fonts.
 */
export function pageHeading(
  document: PDFKit.PDFDocument,
  { title, about, scaleNote }: Pick<PrintPage, "title" | "about" | "scaleNote">,
  width: number,
): ReadonlyArray<HeadingLine> {
  const words = {
    weight: WEIGHTS.regular,
    size: HEADING.textSize,
    lineHeight: HEADING.lineHeight,
    gap: HEADING.textGap,
  };
  const paragraphs: ReadonlyArray<Paragraph> = [
    {
      text: title,
      weight: WEIGHTS.bold,
      size: HEADING.titleSize,
      lineHeight: undefined,
      gap: HEADING.titleGap,
    },
    { ...words, text: about },
    { ...words, text: scaleNote },
  ];
  return paragraphs.reduce<Wrapped>(
    ({ lines, next }, paragraph) => {
      const placed = wrapped(document, paragraph, next, width);
      return { lines: [...lines, ...placed.lines], next: placed.next };
    },
    { lines: [], next: HEADING.spaceAbove },
  ).lines;
}
