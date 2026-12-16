import { mkdir } from "node:fs/promises";
import { readdir } from "node:fs/promises";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { FileError } from "../../src/output/files.ts";
import { outputFolder } from "../../src/output/outputFolder.ts";
import { projectOut } from "../../src/output/outputFolder.ts";
import { tempFolder } from "../support/tempFolder.ts";

const folder = tempFolder();

describe("projectOut", () => {
  it.each(["dovetails-cli", "My Tools", "50% #1 été?"])(
    "is out beside src, in a project folder named %j",
    (name) => {
      const project = join(folder.path(), name);
      const main = pathToFileURL(join(project, "src", "main.ts")).href;
      expect(projectOut(main)).toBe(join(project, "out"));
    },
  );
});

describe("outputFolder", () => {
  const project = (): string => join(folder.path(), "out");

  it("is the project's own when none is given, to be made later if it isn't there", async () => {
    const expected = { path: project(), make: true };
    await expect(outputFolder(undefined, "/elsewhere", project())).resolves.toEqual(expected);
    await expect(readdir(folder.path())).resolves.toEqual([]);
    await mkdir(project());
    await expect(outputFolder(undefined, "/elsewhere", project())).resolves.toEqual(expected);
  });

  it("refuses the project's own when it's a file", async () => {
    await writeFile(project(), "");
    await expect(outputFolder(undefined, folder.path(), project())).rejects.toThrow(
      /out isn't a folder\./,
    );
  });

  it("is the one given, from where it was run, never to be made", async () => {
    const layouts = join(folder.path(), "layouts");
    await mkdir(layouts);
    const expected = { path: layouts, make: false };
    await expect(outputFolder("layouts", folder.path(), project())).resolves.toEqual(expected);
    await expect(outputFolder(layouts, "/elsewhere", project())).resolves.toEqual(expected);
    await expect(outputFolder(".", layouts, project())).resolves.toEqual(expected);
  });

  it("refuses one given that isn't there", async () => {
    await expect(outputFolder("out", folder.path(), project())).rejects.toBeInstanceOf(FileError);
    await expect(readdir(folder.path())).resolves.toEqual([]);
  });
});
