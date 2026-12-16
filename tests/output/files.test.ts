import { mkdir } from "node:fs/promises";
import { readFile } from "node:fs/promises";
import { readdir } from "node:fs/promises";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { FileError } from "../../src/output/files.ts";
import { checkFolder } from "../../src/output/files.ts";
import { isThere } from "../../src/output/files.ts";
import { makeFolder } from "../../src/output/files.ts";
import { writeWhole } from "../../src/output/files.ts";
import { tempFolder } from "../support/tempFolder.ts";

const folder = tempFolder();

describe("isThere", () => {
  it("says whether anything is at a path", async () => {
    await writeFile(join(folder.path(), "a.svg"), "");
    await expect(isThere(join(folder.path(), "a.svg"))).resolves.toBe(true);
    await expect(isThere(folder.path())).resolves.toBe(true);
    await expect(isThere(join(folder.path(), "b.svg"))).resolves.toBe(false);
  });

  it("throws when it can't tell, as under a file", async () => {
    await writeFile(join(folder.path(), "a.svg"), "");
    await expect(isThere(join(folder.path(), "a.svg", "b.svg"))).rejects.toThrow(
      /Can't tell whether .*b\.svg is there\./,
    );
  });
});

describe("checkFolder", () => {
  it("takes a folder", async () => {
    await expect(checkFolder(folder.path())).resolves.toBeUndefined();
  });

  it("refuses a folder that isn't there", async () => {
    await expect(checkFolder(join(folder.path(), "missing"))).rejects.toThrow(
      /Can't find the folder .*missing\. \(Error: ENOENT/,
    );
  });

  it("refuses a file", async () => {
    await writeFile(join(folder.path(), "a.svg"), "");
    await expect(checkFolder(join(folder.path(), "a.svg"))).rejects.toThrow(
      /a\.svg isn't a folder\. \(it's a file\)/,
    );
  });
});

describe("makeFolder", () => {
  it("makes a folder, and leaves one already there as it is", async () => {
    const path = join(folder.path(), "out");
    await makeFolder(path);
    await writeFile(join(path, "a.svg"), "mine");
    await makeFolder(path);
    await expect(readFile(join(path, "a.svg"), "utf8")).resolves.toBe("mine");
  });

  it("throws, leaving it as it was, when a file is there", async () => {
    const path = join(folder.path(), "out");
    await writeFile(path, "mine");
    const error = await makeFolder(path).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(FileError);
    expect(error).toHaveProperty(
      "message",
      expect.stringMatching(/^Couldn't make the folder .*out\./),
    );
    await expect(readFile(path, "utf8")).resolves.toBe("mine");
  });
});

describe("writeWhole", () => {
  it("writes the file, leaving nothing else behind", async () => {
    const path = join(folder.path(), "a.svg");
    await writeWhole(path, "<svg/>");
    await expect(readFile(path, "utf8")).resolves.toBe("<svg/>");
    await expect(readdir(folder.path())).resolves.toEqual(["a.svg"]);
  });

  it("writes bytes", async () => {
    const path = join(folder.path(), "a.pdf");
    await writeWhole(path, new Uint8Array([37, 80, 68, 70]));
    await expect(readFile(path, "latin1")).resolves.toBe("%PDF");
  });

  it("replaces a file that is there", async () => {
    const path = join(folder.path(), "a.svg");
    await writeFile(path, "old");
    await writeWhole(path, "new");
    await expect(readFile(path, "utf8")).resolves.toBe("new");
  });

  it("throws, leaving nothing behind, when it can't write", async () => {
    const path = join(folder.path(), "missing", "a.svg");
    const error = await writeWhole(path, "<svg/>").catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(FileError);
    expect(error).toHaveProperty("message", expect.stringMatching(/^Couldn't write .*a\.svg\./));
    await expect(readdir(folder.path())).resolves.toEqual([]);
  });

  it("throws, leaving the folder in the way and nothing else, when it can't move the file into place", async () => {
    const path = join(folder.path(), "a.svg");
    await mkdir(join(path, "inside"), { recursive: true });
    await expect(writeWhole(path, "<svg/>")).rejects.toThrow(/Couldn't write .*a\.svg\./);
    await expect(readdir(folder.path())).resolves.toEqual(["a.svg"]);
  });
});
