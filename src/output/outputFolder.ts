import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CLI_CONFIG } from "../config.ts";
import { checkFolder } from "./files.ts";
import { isThere } from "./files.ts";

/** The folder the files are written in, and whether to make it when the first is written. */
export interface OutputFolder {
  readonly path: string;
  readonly make: boolean;
}

/**
 * The path of the project's own output folder, wherever the tool is run from, given the file URL
 * of a module directly in the project's `src` folder.
 */
export function projectOut(moduleUrl: string): string {
  return fileURLToPath(new URL(`../${CLI_CONFIG.outFolder}`, moduleUrl));
}

/**
 * The folder to write in: the one `given` with `--out`, from the folder the tool was run in, which
 * has to be there, or else the project's own, made once a file is written if it isn't there yet.
 * Throws a {@link FileError} when the folder given is missing or either is something else.
 */
export async function outputFolder(
  given: string | undefined,
  runIn: string,
  project: string,
): Promise<OutputFolder> {
  const path = given === undefined ? project : resolve(runIn, given);
  const make = given === undefined;
  if (!make || (await isThere(path))) {
    await checkFolder(path);
  }
  return { path, make };
}
