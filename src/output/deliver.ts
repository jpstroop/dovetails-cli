import { designFileName } from "dovetail-designer/core";
import { layoutFigure } from "dovetail-designer/core";
import { layoutSvg } from "dovetail-designer/core";
import { printTitle } from "dovetail-designer/core";
import { serializeDocument } from "dovetail-designer/core";
import { join } from "node:path";
import { CLI_CONFIG } from "../config.ts";
import type { LayoutFormat } from "../options/options.ts";
import type { Options } from "../options/options.ts";
import { layoutPdf } from "../pdf/layoutPdf.ts";
import { askChoice } from "../questions/askChoice.ts";
import { askYesNo } from "../questions/askYesNo.ts";
import type { Terminal } from "../terminal/terminal.ts";
import type { Created } from "../wizard/walkWizard.ts";
import { isThere } from "./files.ts";
import { writeWhole } from "./files.ts";
import { summaryText } from "./summaryText.ts";

const FORMATS: ReadonlyArray<{
  readonly label: string;
  readonly detail: string;
  readonly format: LayoutFormat;
}> = [
  { label: "PDF", detail: "letter pages to print at full size, as the app prints", format: "pdf" },
  { label: "SVG", detail: "the whole drawing at full size", format: "svg" },
];

async function format(terminal: Terminal, given: LayoutFormat | undefined): Promise<LayoutFormat> {
  if (given !== undefined) {
    return given;
  }
  const chosen = await askChoice(terminal, "Layout file", FORMATS, (item) => item.format === "pdf");
  return chosen.format;
}

async function offered(
  terminal: Terminal,
  path: string,
  contents: () => Promise<string | Uint8Array>,
): Promise<void> {
  const replace = (await isThere(path))
    ? await askYesNo(terminal, `${path} is already there. Replace it`, false)
    : true;
  if (!replace) {
    terminal.say(`Left ${path} as it was.`);
    return;
  }
  await writeWhole(path, await contents());
  terminal.say(`Wrote ${path}`);
}

/**
 * Shows the joint's summary, then writes the layout in `folder` as a PDF or an SVG, and the design
 * file, which the app can open, if it is to be saved. What the options leave out is asked first,
 * then the layout is written before the design file, each whole or not at all, and a file already
 * there is replaced only when the answer is yes. Files are named as the app names them: the layout
 * after its print title, the design file after the design's name.
 */
export async function deliver(
  terminal: Terminal,
  { design, name, fitted }: Created,
  options: Options,
  folder: string,
): Promise<void> {
  terminal.say("");
  summaryText(name, fitted).forEach((line) => {
    terminal.say(line);
  });
  terminal.say("");
  const layoutFormat = await format(terminal, options.format);
  const save = options.saveDesign ?? (await askYesNo(terminal, "Save the design file too", false));
  const title = printTitle(design);
  const figure = layoutFigure(fitted, CLI_CONFIG.marking);
  await offered(
    terminal,
    join(folder, `${title}.${layoutFormat}`),
    (): Promise<string | Uint8Array> =>
      layoutFormat === "pdf"
        ? layoutPdf(figure, fitted.summary.lines, fitted.design.units, title)
        : Promise.resolve(layoutSvg(figure)),
  );
  if (save) {
    await offered(terminal, join(folder, designFileName(name)), () =>
      Promise.resolve(serializeDocument(design)),
    );
  }
}
