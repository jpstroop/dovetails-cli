import PDFDocument from "pdfkit";
import { fileURLToPath } from "node:url";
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

/**
 * A new PDF without pages, titled `title`, with Inter, the designer's font, ready in each weight
 * {@link fontFor} gives, and `bytes` to finish it.
 */
export function pdfDocument(title: string): {
  readonly document: PDFKit.PDFDocument;
  readonly bytes: () => Promise<Uint8Array>;
} {
  const document = new PDFDocument({ autoFirstPage: false, info: { Title: title } });
  WEIGHTS.forEach((weight) => {
    const file = `@fontsource/inter/files/inter-latin-${weight}-normal.woff`;
    document.registerFont(`Inter ${weight}`, fileURLToPath(import.meta.resolve(file)));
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
