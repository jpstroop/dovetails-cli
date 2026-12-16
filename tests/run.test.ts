import { parseDocument } from "dovetail-designer/core";
import { mkdir } from "node:fs/promises";
import { readFile } from "node:fs/promises";
import { readdir } from "node:fs/promises";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { USAGE } from "../src/options/options.ts";
import { EXIT } from "../src/run.ts";
import type { Run } from "../src/run.ts";
import { run } from "../src/run.ts";
import type { Terminal } from "../src/terminal/terminal.ts";
import { StoppedError } from "../src/terminal/terminal.ts";
import { START } from "./support/questions.ts";
import { scriptedTerminal } from "./support/scriptedTerminal.ts";
import { tempFolder } from "./support/tempFolder.ts";

const folder = tempFolder();

const out = (): string => join(folder.path(), "project", "out");

const places = (): Pick<Run, "folder" | "projectOut"> => ({
  folder: folder.path(),
  projectOut: out(),
});

const never = (): number => {
  throw new Error("Nothing should be picked at random.");
};

const WIZARD = Array.from({ length: 15 }, () => "");

describe("run", () => {
  it("shows how to use it for --help", async () => {
    const terminal = scriptedTerminal([]);
    await expect(run({ args: ["--help"], terminal, ...places(), random: never })).resolves.toBe(
      EXIT.done,
    );
    expect(terminal.transcript()).toEqual(USAGE.split("\n"));
  });

  it("shows what's wrong with the command line, and how to use it", async () => {
    const terminal = scriptedTerminal([]);
    await expect(run({ args: ["--png"], terminal, ...places(), random: never })).resolves.toBe(
      EXIT.usage,
    );
    expect(terminal.transcript()).toEqual(["Unknown option --png.", "", ...USAGE.split("\n")]);
  });

  it("walks through the wizard and writes the files in the project's own folder, not where it was run", async () => {
    const terminal = scriptedTerminal([...WIZARD, "", "", "y"]);
    await expect(run({ args: [], terminal, ...places(), random: never })).resolves.toBe(EXIT.done);
    await expect(readdir(folder.path())).resolves.toEqual(["project"]);
    await expect(readdir(out())).resolves.toEqual([
      "through-4-tails.json",
      "through-even-6in-layout.pdf",
    ]);
    const saved = await readFile(join(out(), "through-4-tails.json"), "utf8");
    expect(parseDocument(saved)).toEqual(START);
  });

  it("writes the files in the folder --out names, from where it was run", async () => {
    await mkdir(join(folder.path(), "layouts"));
    const terminal = scriptedTerminal(WIZARD);
    const args = ["--out", "layouts", "--svg", "--marking", "ruler", "--no-save-design"];
    await expect(run({ args, terminal, ...places(), random: never })).resolves.toBe(EXIT.done);
    await expect(readdir(join(folder.path(), "layouts"))).resolves.toEqual([
      "through-even-6in-layout.svg",
    ]);
    await expect(readdir(folder.path())).resolves.toEqual(["layouts"]);
  });

  it("says so before asking anything when the folder isn't there", async () => {
    const terminal = scriptedTerminal(WIZARD);
    const args = ["--out", "missing"];
    await expect(run({ args, terminal, ...places(), random: never })).resolves.toBe(EXIT.failed);
    expect(terminal.prompts()).toEqual([]);
    expect(terminal.transcript()[0]).toMatch(/^Can't find the folder .*missing\./);
  });

  it("says so before asking anything when a file is where the project's own folder goes", async () => {
    await mkdir(join(folder.path(), "project"));
    await writeFile(out(), "mine");
    const terminal = scriptedTerminal(WIZARD);
    await expect(run({ args: [], terminal, ...places(), random: never })).resolves.toBe(
      EXIT.failed,
    );
    expect(terminal.prompts()).toEqual([]);
    expect(terminal.transcript()[0]).toMatch(/out isn't a folder\./);
    await expect(readFile(out(), "utf8")).resolves.toBe("mine");
  });

  it("says so, writing nothing, when the input ends before the design is finished", async () => {
    const terminal = scriptedTerminal(WIZARD.slice(0, 5));
    await expect(run({ args: [], terminal, ...places(), random: never })).resolves.toBe(
      EXIT.failed,
    );
    expect(terminal.transcript().at(-1)).toBe("The input ended before the design was finished.");
    await expect(readdir(folder.path())).resolves.toEqual([]);
  });

  it.each([
    ["before the design is finished", WIZARD.slice(0, 5)],
    ["at the last question", [...WIZARD, "", ""]],
  ])("says it stopped, writing nothing, when stopped %s", async (_, answers) => {
    const script = scriptedTerminal(answers);
    const terminal: Terminal = {
      ask: (prompt) =>
        script.left() > 0 ? script.ask(prompt) : Promise.reject(new StoppedError()),
      say: script.say,
    };
    await expect(run({ args: [], terminal, ...places(), random: never })).resolves.toBe(
      EXIT.stopped,
    );
    expect(script.transcript().at(-1)).toBe("Stopped.");
    await expect(readdir(folder.path())).resolves.toEqual([]);
  });

  it("says so when a file can't be written", async () => {
    await mkdir(join(out(), "through-even-6in-layout.svg", "in-the-way"), {
      recursive: true,
    });
    const terminal = scriptedTerminal([...WIZARD, "y"]);
    const args = ["--svg", "--marking", "none", "--no-save-design"];
    await expect(run({ args, terminal, ...places(), random: never })).resolves.toBe(EXIT.failed);
    expect(terminal.transcript().at(-1)).toMatch(
      /^Couldn't write .*through-even-6in-layout\.svg\./,
    );
  });

  it("lets anything else it doesn't expect through", async () => {
    const broken: Terminal = {
      ask: () => Promise.reject(new RangeError("broken")),
      say: () => undefined,
    };
    await expect(run({ args: [], terminal: broken, ...places(), random: never })).rejects.toThrow(
      /broken/,
    );
  });
});
