import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { fontFor } from "../../src/pdf/pdfDocument.ts";
import { pdfDocument } from "../../src/pdf/pdfDocument.ts";
import { pageSizes } from "../support/pdfText.ts";
import { pdfText } from "../support/pdfText.ts";

const CAP_HEIGHT = 1490;

function embeddedFonts(pdf: Uint8Array): ReadonlyArray<Buffer> {
  return pdfText(pdf)
    .split(/stream\r?\n/)
    .filter((piece) => piece.startsWith("true\0") || piece.startsWith("\0\x01\0\0"))
    .map((piece) => Buffer.from(piece, "latin1"));
}

function tableAt(font: Buffer, tag: string): number {
  return font.readUInt32BE(font.indexOf(tag, 0, "latin1") + 8);
}

/** The contours, and the lowest and highest points, of a glyph in a font. */
function outline(font: Buffer, glyph: number): readonly [number, number, number] {
  const loca = tableAt(font, "loca");
  const long = font.readInt16BE(tableAt(font, "head") + 50) === 1;
  const offset = long
    ? font.readUInt32BE(loca + glyph * 4)
    : font.readUInt16BE(loca + glyph * 2) * 2;
  const start = tableAt(font, "glyf") + offset;
  return [font.readInt16BE(start), font.readInt16BE(start + 4), font.readInt16BE(start + 8)];
}

describe("fontFor", () => {
  it("takes the nearest weight of Inter there is", () => {
    expect(fontFor(400)).toBe("Inter 400");
    expect(fontFor(300)).toBe("Inter 400");
    expect(fontFor(550)).toBe("Inter 600");
    expect(fontFor(600)).toBe("Inter 600");
    expect(fontFor(700)).toBe("Inter 700");
    expect(fontFor(900)).toBe("Inter 700");
  });
});

describe("pdfDocument", () => {
  it("makes a titled PDF of the pages added, with Inter in each weight", async () => {
    const { document, bytes } = await pdfDocument("through-even-6in-layout");
    document.addPage({ size: [612, 792], margin: 0 });
    [400, 600, 700].forEach((weight) => {
      document.font(fontFor(weight)).text("3⁄4″", 72, 72);
    });
    const pdf = await bytes();
    expect(Buffer.from(pdf).subarray(0, 5).toString()).toBe("%PDF-");
    expect(pageSizes(pdf)).toEqual([[612, 792]]);
    const text = pdfText(pdf);
    expect(text).toContain("(through-even-6in-layout)");
    expect(text.match(/\/FontName \/[A-Z]{6}\+Inter/g)).toHaveLength(3);
  });

  it("embeds the outlines of the letters used, in each weight", async () => {
    const { document, bytes } = await pdfDocument("letters");
    document.addPage({ size: [612, 792], margin: 0 });
    [400, 600, 700].forEach((weight) => {
      document.font(fontFor(weight)).text("I", 72, 72);
    });
    const fonts = embeddedFonts(await bytes());
    expect(fonts.map((font) => outline(font, 1))).toEqual([
      [1, 0, CAP_HEIGHT],
      [1, 0, CAP_HEIGHT],
      [1, 0, CAP_HEIGHT],
    ]);
  });
});
