import { CONFIG } from "dovetail-designer/core";
import { newDesign } from "dovetail-designer/core";
import { deliver } from "./output/deliver.ts";
import { FileError } from "./output/files.ts";
import { outputFolder } from "./output/outputFolder.ts";
import { OptionsError } from "./options/options.ts";
import { USAGE } from "./options/options.ts";
import { readCommand } from "./options/options.ts";
import type { Terminal } from "./terminal/terminal.ts";
import { InputEndedError } from "./terminal/terminal.ts";
import { StoppedError } from "./terminal/terminal.ts";
import { walkWizard } from "./wizard/walkWizard.ts";

/** What a run of the tool works with: its arguments, the terminal, its folders, and chance. */
export interface Run {
  readonly args: ReadonlyArray<string>;
  readonly terminal: Terminal;
  /** The folder it was run from, which `--out` is relative to. */
  readonly folder: string;
  /** The project's own folder to write the files in unless `--out` says otherwise. */
  readonly projectOut: string;
  /** A number from 0 up to 1, for an action that picks at random. */
  readonly random: () => number;
}

/**
 * The exit code of a run that worked, of one that couldn't finish, of a wrong command line, and of
 * one stopped with Ctrl-C, as shells give it.
 */
export const EXIT = { done: 0, failed: 1, usage: 2, stopped: 130 } as const;

/**
 * Runs the tool: reads the command line, walks through the wizard and writes the files, returning
 * the exit code. A wrong command line shows the usage; input that ends early, or a file or folder
 * that can't be written, shows why; stopping it says so.
 */
export async function run({ args, terminal, folder, projectOut, random }: Run): Promise<number> {
  try {
    const command = readCommand(args);
    if (command.kind === "help") {
      terminal.say(USAGE);
      return EXIT.done;
    }
    const out = await outputFolder(command.options.folder, folder, projectOut);
    const start = newDesign(CONFIG.startWidth, CONFIG.units);
    await deliver(terminal, await walkWizard(terminal, start, random), command.options, out);
    return EXIT.done;
  } catch (error) {
    if (error instanceof OptionsError) {
      terminal.say(`${error.message}\n\n${USAGE}`);
      return EXIT.usage;
    }
    if (error instanceof StoppedError) {
      terminal.say(error.message);
      return EXIT.stopped;
    }
    if (error instanceof InputEndedError || error instanceof FileError) {
      terminal.say(error.message);
      return EXIT.failed;
    }
    throw error;
  }
}
