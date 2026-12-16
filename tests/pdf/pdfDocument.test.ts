import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { fontFor } from "../../src/pdf/pdfDocument.ts";
import { pdfDocument } from "../../src/pdf/pdfDocument.ts";
import { pageSizes } from "../support/pdfText.ts";
import { pdfText } from "../support/pdfText.ts";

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
    const { document, bytes } = pdfDocument("through-even-6in-layout");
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
});
