import PDFDocument from "pdfkit";
import { readFile } from "node:fs/promises";
import { decompress } from "woff2-encoder";
import { CLI_CONFIG } from "../config.ts";

const { weights } = CLI_CONFIG;

const WEIGHTS: ReadonlyArray<number> = [weights.regular, weights.semibold, weights.bold];

/** The name of the font for text of a weight: the nearest weight of Inter there is. */
export function fontFor(weight: number): string {
  const nearest = WEIGHTS.reduce((best, item) =>
    Math.abs(item - weight) < Math.abs(best - weight) ? item : best,
  );
  return `Inter ${nearest}`;
}

/** Inter's Latin letters in a weight, unpacked to TrueType, as pdfkit can't embed WOFF2. */
async function interFont(weight: number): Promise<Uint8Array> {
  const file = import.meta.resolve(`@fontsource/inter/files/inter-latin-${weight}-normal.woff2`);
  return decompress(await readFile(new URL(file)));
}

/**
 * A new PDF without pages, titled `title`, with Inter, the designer's font, ready in each weight
 * {@link fontFor} gives, and `bytes` to finish it.
 */
export async function pdfDocument(title: string): Promise<{
  readonly document: PDFKit.PDFDocument;
  readonly bytes: () => Promise<Uint8Array>;
}> {
  const fonts = await Promise.all(
    WEIGHTS.map(async (weight) => [fontFor(weight), await interFont(weight)] as const),
  );
  const document = new PDFDocument({ autoFirstPage: false, info: { Title: title } });
  fonts.forEach(([name, font]) => {
    document.registerFont(name, font);
  });
  const chunks: Array<Uint8Array> = [];
  document.on("data", (chunk: Uint8Array) => {
    chunks.push(chunk);
  });
  const ended = new Promise<Uint8Array>((resolve) => {
    document.on("end", () => {
      resolve(Buffer.concat(chunks));
    });
  });
  return {
    document,
    bytes: (): Promise<Uint8Array> => {
      document.end();
      return ended;
    },
  };
}
