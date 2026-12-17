import type { Marking } from "dovetail-designer/core";
import { MARKINGS } from "dovetail-designer/core";
import { CLI_CONFIG } from "../config.ts";

const MARKING_NAMES = MARKINGS.join(", ");

/** What the layout is written as: a PDF of one letter page, as the app prints it, or an SVG. */
export type LayoutFormat = "pdf" | "svg";

/** What the command line asks for; anything left out is asked at the end. */
export interface Options {
  readonly format: LayoutFormat | undefined;
  readonly saveDesign: boolean | undefined;
  /** What the layout drawing marks on the boards. */
  readonly marking: Marking | undefined;
  /** The folder to write the files in, as typed. */
  readonly folder: string | undefined;
}

/** What to do: show how to use the tool, or design a joint. */
export type Command =
  { readonly kind: "help" } | { readonly kind: "design"; readonly options: Options };

/** The command line can't be read, with what's wrong. */
export class OptionsError extends Error {
  /** An error with the message to show above the usage. */
  constructor(message: string) {
    super(message);
    this.name = "OptionsError";
  }
}

/** How to use the tool, as `--help` shows it. */
export const USAGE = [
  "Usage: npm start -- [options]",
  "",
  "Asks the New design questions of the Dovetail Designer, then writes the layout as a PDF or an SVG.",
  "",
  "Options:",
  "  --pdf             Write the layout as a PDF of one letter page, shrunk if it doesn't fit.",
  "  --svg             Write the layout as one SVG drawing at full size.",
  "  --save-design     Also save the design file, which the Dovetail Designer can open.",
  "  --no-save-design  Don't save the design file.",
  `  --marking <name>  Draw the layout with this marking: ${MARKING_NAMES}.`,
  `  --out <folder>    Write the files in this folder, instead of the project's own ${CLI_CONFIG.outFolder}/.`,
  "  --help            Show this.",
].join("\n");

const FLAGS: ReadonlyMap<string, (options: Options) => Options> = new Map([
  ["--pdf", (options: Options): Options => ({ ...options, format: "pdf" })],
  ["--svg", (options: Options): Options => ({ ...options, format: "svg" })],
  ["--save-design", (options: Options): Options => ({ ...options, saveDesign: true })],
  ["--no-save-design", (options: Options): Options => ({ ...options, saveDesign: false })],
]);

const CLASHES: ReadonlyArray<readonly [string, string]> = [
  ["--pdf", "--svg"],
  ["--save-design", "--no-save-design"],
];

interface Valued {
  readonly needs: string;
  readonly given: (options: Options, value: string) => Options;
}

function marked(options: Options, value: string): Options {
  const marking = MARKINGS.find((name) => name === value);
  if (marking === undefined) {
    throw new OptionsError(`--marking is one of ${MARKING_NAMES}, not ${value}.`);
  }
  return { ...options, marking };
}

const VALUED: ReadonlyMap<string, Valued> = new Map([
  ["--out", { needs: "a folder", given: (options, folder) => ({ ...options, folder }) }],
  ["--marking", { needs: "a marking", given: marked }],
]);

function read(args: ReadonlyArray<string>, options: Options): Options {
  const [arg, ...rest] = args;
  if (arg === undefined) {
    return options;
  }
  const valued = VALUED.get(arg);
  if (valued !== undefined) {
    const [value, ...after] = rest;
    if (value === undefined || value.startsWith("--")) {
      throw new OptionsError(`${arg} needs ${valued.needs}.`);
    }
    return read(after, valued.given(options, value));
  }
  const flag = FLAGS.get(arg);
  if (flag === undefined) {
    throw new OptionsError(`Unknown option ${arg}.`);
  }
  return read(rest, flag(options));
}

/**
 * Reads the command line's arguments. Throws an {@link OptionsError} for an unknown option, an
 * option given twice, options that ask for opposite things, `--out` without a folder, or
 * `--marking` without one of the markings.
 */
export function readCommand(args: ReadonlyArray<string>): Command {
  if (args.includes("--help")) {
    return { kind: "help" };
  }
  const twice = args.find((arg, index) => arg.startsWith("--") && args.indexOf(arg) !== index);
  if (twice !== undefined) {
    throw new OptionsError(`${twice} is given twice.`);
  }
  const clash = CLASHES.find(([one, other]) => args.includes(one) && args.includes(other));
  if (clash !== undefined) {
    throw new OptionsError(`${clash[0]} and ${clash[1]} can't both be given.`);
  }
  const none: Options = {
    format: undefined,
    saveDesign: undefined,
    marking: undefined,
    folder: undefined,
  };
  return { kind: "design", options: read(args, none) };
}
