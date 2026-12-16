import { inflateSync } from "node:zlib";

const STREAM = /<<([^]*?)>>\s*stream\r?\n/g;

/** What a PDF says in its own words: its objects, with every compressed stream inflated. */
export function pdfText(bytes: Uint8Array): string {
  const raw = Buffer.from(bytes).toString("latin1");
  const pieces = [...raw.matchAll(STREAM)].reduce<{ readonly text: string; readonly at: number }>(
    ({ text, at }, match) => {
      const [whole, dictionary = ""] = match;
      const start = match.index + whole.length;
      const length = Number(/\/Length (\d+)/.exec(dictionary)?.[1] ?? 0);
      const body = Buffer.from(raw.slice(start, start + length), "latin1");
      const shown = dictionary.includes("/FlateDecode")
        ? inflateSync(body).toString("latin1")
        : body.toString("latin1");
      return { text: `${text}${raw.slice(at, start)}${shown}`, at: start + length };
    },
    { text: "", at: 0 },
  );
  return `${pieces.text}${raw.slice(pieces.at)}`;
}

/** The pages' sizes in points, from their media boxes, in order. */
export function pageSizes(bytes: Uint8Array): ReadonlyArray<readonly [number, number]> {
  return [...pdfText(bytes).matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)].map(
    ([, width, height]) => [Number(width), Number(height)] as const,
  );
}

/** What a PDF says, as {@link pdfText} gives it, less the date and the ID it was written with. */
export function pdfDrawn(bytes: Uint8Array): string {
  return pdfText(bytes)
    .replace(/\(D:\d+Z\)/g, "")
    .replace(/\/ID \[<[\da-f]+> <[\da-f]+>\]/g, "");
}
