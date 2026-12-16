import { CONFIG } from "dovetail-designer/core";
import { MARKINGS } from "dovetail-designer/core";
import { MARKING_LABELS } from "dovetail-designer/core";
import { designFileName } from "dovetail-designer/core";
import { evaluate } from "dovetail-designer/core";
import { layoutFigure } from "dovetail-designer/core";
import { layoutSvg } from "dovetail-designer/core";
import { parseDocument } from "dovetail-designer/core";
import { printTitle } from "dovetail-designer/core";
import { serializeDocument } from "dovetail-designer/core";
import { mkdir } from "node:fs/promises";
import { readFile } from "node:fs/promises";
import { readdir } from "node:fs/promises";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Options } from "../../src/options/options.ts";
import { deliver } from "../../src/output/deliver.ts";
import { FileError } from "../../src/output/files.ts";
import type { OutputFolder } from "../../src/output/outputFolder.ts";
import { layoutPdf } from "../../src/pdf/layoutPdf.ts";
import { InputEndedError } from "../../src/terminal/terminal.ts";
import type { Created } from "../../src/wizard/walkWizard.ts";
import { pdfDrawn } from "../support/pdfText.ts";
import { pdfText } from "../support/pdfText.ts";
import { START } from "../support/questions.ts";
import { questionOf } from "../support/questions.ts";
import { scriptedTerminal } from "../support/scriptedTerminal.ts";
import { tempFolder } from "../support/tempFolder.ts";

const folder = tempFolder();

const into = (): OutputFolder => ({ path: folder.path(), make: false });

const toMake = (): OutputFolder => ({ path: join(folder.path(), "out"), make: true });

const ASK: Options = {
  format: undefined,
  saveDesign: undefined,
  marking: undefined,
  folder: undefined,
};

function created(name = "Drawer"): Created {
  const fitted = evaluate(START);
  if (fitted.kind !== "fitted") {
    throw new Error(fitted.message);
  }
  return { design: START, name, fitted };
}

function given(options: Partial<Options>): Options {
  return { ...ASK, ...options };
}

describe("deliver", () => {
  it("shows the summary, then asks for the layout's format, its marking and whether to save the design", async () => {
    const terminal = scriptedTerminal(["", "", ""]);
    await deliver(terminal, created(), ASK, into());
    const shown = terminal.transcript();
    expect(shown.slice(0, 3)).toEqual([
      "",
      "Drawer",
      "Through dovetail, 1:7 slope (8.1°), 6″ wide",
    ]);
    expect(shown.slice(shown.indexOf("Layout file"))).toEqual([
      "Layout file",
      "  1. PDF: letter pages to print at full size, as the app prints",
      "  2. SVG: the whole drawing at full size",
      "Choose 1 to 2 [1]: ",
      "Marking",
      "  1. None",
      "  2. Dimensions",
      "  3. Distances from the top edge",
      "  4. Diagonal ruler",
      "Choose 1 to 4 [2]: ",
      "Save the design file too? [y/N]: ",
      `Wrote ${join(folder.path(), "drawer.pdf")}`,
    ]);
    await expect(readdir(folder.path())).resolves.toEqual(["drawer.pdf"]);
    const pdf = await readFile(join(folder.path(), "drawer.pdf"));
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  });

  it("writes the layout as the designer's SVG, at full size in millimeters", async () => {
    const terminal = scriptedTerminal(["2", "", "n"]);
    const { fitted } = created();
    await deliver(terminal, created(), ASK, into());
    const svg = await readFile(join(folder.path(), "drawer.svg"), "utf8");
    expect(svg).toBe(layoutSvg(layoutFigure(fitted, "dimensions")));
    const { box } = layoutFigure(fitted, "dimensions");
    expect(svg).toContain(`width="${box.width}mm" height="${box.height}mm"`);
    expect(svg).toContain(`viewBox="${box.x} ${box.y} ${box.width} ${box.height}"`);
    const tailBoard = /<g class="tail-board"[^>]*><path d="([^"]+)"/.exec(svg)?.[1] ?? "";
    const heights = [...tailBoard.matchAll(/[\d.-]+,([\d.-]+)/g)].map(([, y]) => Number(y));
    expect(Math.max(...heights) - Math.min(...heights)).toBeCloseTo(START.width, 6);
  });

  it("takes what the options give without asking, saving the design file after the layout", async () => {
    const terminal = scriptedTerminal([]);
    const design = created();
    await deliver(
      terminal,
      design,
      given({ format: "svg", saveDesign: true, marking: "distances" }),
      into(),
    );
    expect(terminal.prompts()).toEqual([]);
    expect(terminal.transcript().slice(-2)).toEqual([
      `Wrote ${join(folder.path(), "drawer.svg")}`,
      `Wrote ${join(folder.path(), "drawer.json")}`,
    ]);
    await expect(readFile(join(folder.path(), "drawer.svg"), "utf8")).resolves.toBe(
      layoutSvg(layoutFigure(design.fitted, "distances")),
    );
    const saved = await readFile(join(folder.path(), "drawer.json"), "utf8");
    expect(saved).toBe(serializeDocument(design.design));
    expect(parseDocument(saved)).toEqual(design.design);
  });

  it("saves the design file when the answer is yes", async () => {
    await deliver(scriptedTerminal(["svg", "", "y"]), created(), ASK, into());
    await expect(readdir(folder.path())).resolves.toEqual(["drawer.json", "drawer.svg"]);
  });

  it("replaces a file already there only when the answer is yes", async () => {
    const path = join(folder.path(), "drawer.svg");
    await writeFile(path, "mine");
    const kept = scriptedTerminal([""]);
    const options = given({ format: "svg", saveDesign: false, marking: "none" });
    await deliver(kept, created(), options, into());
    expect(kept.prompts()).toEqual([`${path} is already there. Replace it? [y/N]: `]);
    expect(kept.transcript().at(-1)).toBe(`Left ${path} as it was.`);
    await expect(readFile(path, "utf8")).resolves.toBe("mine");
    await deliver(scriptedTerminal(["y"]), created(), options, into());
    await expect(readFile(path, "utf8")).resolves.toMatch(/^<svg /);
  });

  it.each([
    { answers: ["y", ""], replaced: "drawer.svg", kept: "drawer.json" },
    { answers: ["", "y"], replaced: "drawer.json", kept: "drawer.svg" },
  ])("asks for each file already there, replacing only $replaced", async (row) => {
    const layout = join(folder.path(), "drawer.svg");
    const saved = join(folder.path(), "drawer.json");
    await writeFile(layout, "mine");
    await writeFile(saved, "mine");
    const terminal = scriptedTerminal(row.answers);
    const options = given({ format: "svg", saveDesign: true, marking: "none" });
    await deliver(terminal, created(), options, into());
    expect(terminal.prompts()).toEqual([
      `${layout} is already there. Replace it? [y/N]: `,
      `${saved} is already there. Replace it? [y/N]: `,
    ]);
    await expect(readFile(join(folder.path(), row.kept), "utf8")).resolves.toBe("mine");
    await expect(readFile(join(folder.path(), row.replaced), "utf8")).resolves.not.toBe("mine");
  });

  it("writes no design file once the layout can't be written", async () => {
    await mkdir(join(folder.path(), "drawer.svg", "in-the-way"), {
      recursive: true,
    });
    const terminal = scriptedTerminal(["y"]);
    const options = given({ format: "svg", saveDesign: true, marking: "ruler" });
    await expect(deliver(terminal, created(), options, into())).rejects.toBeInstanceOf(FileError);
    await expect(readdir(folder.path())).resolves.toEqual(["drawer.svg"]);
  });

  it("titles the PDF's pages with the app's print title, whatever the file is named", async () => {
    const design = questionOf("joint", START, "Joint type", "choice").choices[1]?.choose() ?? START;
    const fitted = evaluate(design);
    if (fitted.kind !== "fitted") {
      throw new Error(fitted.message);
    }
    await deliver(
      scriptedTerminal([]),
      { design, name: "Drawer", fitted },
      given({ format: "pdf", saveDesign: true, marking: "dimensions" }),
      into(),
    );
    const title = printTitle(design);
    expect(title).toBe("half-blind-even-6in-layout");
    await expect(readdir(folder.path())).resolves.toEqual(["drawer.json", "drawer.pdf"]);
    const pdf = await readFile(join(folder.path(), "drawer.pdf"));
    expect(pdfText(pdf)).toContain(`(${title})`);
  });

  it("names the layout and the design file after the design, as the app names the design file", async () => {
    const svg = given({ format: "svg", saveDesign: true, marking: "none" });
    const pdf = given({ format: "pdf", saveDesign: true, marking: "none" });
    await deliver(scriptedTerminal([]), created("../Chest Corners, Été"), svg, into());
    await deliver(scriptedTerminal([]), created("?!"), pdf, into());
    expect(designFileName("../Chest Corners, Été")).toBe("chest-corners-ete.json");
    await expect(readdir(folder.path())).resolves.toEqual([
      "chest-corners-ete.json",
      "chest-corners-ete.svg",
      "dovetail-designer.json",
      "dovetail-designer.pdf",
    ]);
  });

  it("draws the layout with the marking chosen by its number or its name", async () => {
    const { fitted } = created();
    const path = join(folder.path(), "drawer.svg");
    const drawn = async (answers: ReadonlyArray<string>): Promise<string> => {
      const options = given({ format: "svg", saveDesign: false });
      await deliver(scriptedTerminal(answers), created(), options, into());
      return readFile(path, "utf8");
    };
    for (const [index, marking] of MARKINGS.entries()) {
      const answer = String(index + 1);
      const svg = await drawn(index === 0 ? [answer] : [answer, "y"]);
      expect(svg).toBe(layoutSvg(layoutFigure(fitted, marking)));
    }
    await expect(drawn([MARKING_LABELS.ruler.toUpperCase(), "y"])).resolves.toBe(
      layoutSvg(layoutFigure(fitted, "ruler")),
    );
    await expect(drawn(["", "y"])).resolves.toBe(layoutSvg(layoutFigure(fitted, CONFIG.marking)));
  });

  it("prints the PDF with the marking chosen, as the app prints it", async () => {
    const { fitted } = created();
    for (const marking of MARKINGS) {
      const options = given({ format: "pdf", saveDesign: false, marking });
      const answers = marking === MARKINGS[0] ? [] : ["y"];
      await deliver(scriptedTerminal(answers), created(), options, into());
      const pdf = await readFile(join(folder.path(), "drawer.pdf"));
      const figure = layoutFigure(fitted, marking);
      const printed = await layoutPdf(figure, fitted.summary.lines, "in", printTitle(START));
      expect(pdfDrawn(pdf)).toBe(pdfDrawn(printed));
    }
  });

  it("makes the folder to be made with the first file, and writes the next in it", async () => {
    const options = given({ format: "svg", saveDesign: true, marking: "none" });
    await deliver(scriptedTerminal([]), created(), options, toMake());
    await expect(readdir(toMake().path)).resolves.toEqual(["drawer.json", "drawer.svg"]);
  });

  it("makes no folder when the input ends at the last question", async () => {
    const options = given({ format: "svg", marking: "none" });
    await expect(
      deliver(scriptedTerminal([]), created(), options, toMake()),
    ).rejects.toBeInstanceOf(InputEndedError);
    await expect(readdir(folder.path())).resolves.toEqual([]);
  });

  it("makes no folder again when one it was given has gone", async () => {
    const options = given({ format: "svg", saveDesign: false, marking: "none" });
    const gone: OutputFolder = { path: join(folder.path(), "gone"), make: false };
    await expect(deliver(scriptedTerminal([]), created(), options, gone)).rejects.toThrow(
      /Couldn't write .*drawer\.svg\./,
    );
    await expect(readdir(folder.path())).resolves.toEqual([]);
  });
});
