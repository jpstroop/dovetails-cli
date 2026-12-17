import type { Marking } from "dovetail-designer/core";
import { CONFIG } from "dovetail-designer/core";
import { MARKINGS } from "dovetail-designer/core";
import { MARKING_LABELS } from "dovetail-designer/core";
import { designFileName } from "dovetail-designer/core";
import { layoutFigure } from "dovetail-designer/core";
import { layoutSvg } from "dovetail-designer/core";
import { printTitle } from "dovetail-designer/core";
import { serializeDocument } from "dovetail-designer/core";
import { join } from "node:path";
import { parse } from "node:path";
import type { LayoutFormat } from "../options/options.ts";
import type { Options } from "../options/options.ts";
import { layoutPdf } from "../pdf/layoutPdf.ts";
import { askChoice } from "../questions/askChoice.ts";
import { askYesNo } from "../questions/askYesNo.ts";
import type { Terminal } from "../terminal/terminal.ts";
import type { Created } from "../wizard/walkWizard.ts";
import { isThere } from "./files.ts";
import { makeFolder } from "./files.ts";
import { writeWhole } from "./files.ts";
import type { OutputFolder } from "./outputFolder.ts";
import { summaryText } from "./summaryText.ts";

const FORMATS: ReadonlyArray<{
  readonly label: string;
  readonly detail: string;
  readonly format: LayoutFormat;
}> = [
  {
    label: "PDF",
    detail: "one letter page to print, shrunk if the layout doesn't fit, as the app prints",
    format: "pdf",
  },
  { label: "SVG", detail: "the whole drawing at full size", format: "svg" },
];

async function format(terminal: Terminal, given: LayoutFormat | undefined): Promise<LayoutFormat> {
  if (given !== undefined) {
    return given;
  }
  const chosen = await askChoice(terminal, "Layout file", FORMATS, (item) => item.format === "pdf");
  return chosen.format;
}

const MARKING_CHOICES: ReadonlyArray<{
  readonly label: string;
  readonly detail: undefined;
  readonly marking: Marking;
}> = MARKINGS.map((marking) => ({ label: MARKING_LABELS[marking], detail: undefined, marking }));

async function markingOf(terminal: Terminal, given: Marking | undefined): Promise<Marking> {
  if (given !== undefined) {
    return given;
  }
  const chosen = await askChoice(
    terminal,
    "Marking",
    MARKING_CHOICES,
    (item) => item.marking === CONFIG.marking,
  );
  return chosen.marking;
}

async function offered(
  terminal: Terminal,
  folder: OutputFolder,
  name: string,
  contents: () => Promise<string | Uint8Array>,
): Promise<void> {
  const path = join(folder.path, name);
  const replace = (await isThere(path))
    ? await askYesNo(terminal, `${path} is already there. Replace it`, false)
    : true;
  if (!replace) {
    terminal.say(`Left ${path} as it was.`);
    return;
  }
  const written = await contents();
  if (folder.make) {
    await makeFolder(folder.path);
  }
  await writeWhole(path, written);
  terminal.say(`Wrote ${path}`);
}

/**
 * Shows the joint's summary, then writes the layout in `folder` as a PDF or an SVG, drawn with its
 * marking, and the design file, which the app can open, if it is to be saved. What the options
 * leave out is asked first, then the layout is written before the design file, each whole or not
 * at all, and a file already there is replaced only when the answer is yes. Both files are named
 * after the design, as the app names its design file, and differ only in their extension. A folder
 * to be made is made only when a file is about to be written.
 */
export async function deliver(
  terminal: Terminal,
  { design, name, fitted }: Created,
  options: Options,
  folder: OutputFolder,
): Promise<void> {
  terminal.say("");
  summaryText(name, fitted).forEach((line) => {
    terminal.say(line);
  });
  terminal.say("");
  const layoutFormat = await format(terminal, options.format);
  const marking = await markingOf(terminal, options.marking);
  const save = options.saveDesign ?? (await askYesNo(terminal, "Save the design file too", false));
  const designFile = designFileName(name);
  const layoutFile = `${parse(designFile).name}.${layoutFormat}`;
  await offered(terminal, folder, layoutFile, (): Promise<string | Uint8Array> =>
    layoutFormat === "pdf"
      ? layoutPdf(fitted, marking, printTitle(design))
      : Promise.resolve(layoutSvg(layoutFigure(fitted, marking))),
  );
  if (save) {
    await offered(terminal, folder, designFile, () => Promise.resolve(serializeDocument(design)));
  }
}
