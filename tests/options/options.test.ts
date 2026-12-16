import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { MARKINGS } from "dovetail-designer/core";
import { OptionsError } from "../../src/options/options.ts";
import { USAGE } from "../../src/options/options.ts";
import { readCommand } from "../../src/options/options.ts";

describe("readCommand", () => {
  it("leaves everything to be asked when nothing is given", () => {
    expect(readCommand([])).toEqual({
      kind: "design",
      options: { format: undefined, saveDesign: undefined, marking: undefined, folder: undefined },
    });
  });

  it("reads the layout's format and marking, whether to save the design and the folder", () => {
    expect(
      readCommand(["--svg", "--save-design", "--marking", "ruler", "--out", "layouts"]),
    ).toEqual({
      kind: "design",
      options: { format: "svg", saveDesign: true, marking: "ruler", folder: "layouts" },
    });
    expect(readCommand(["--pdf", "--no-save-design"])).toEqual({
      kind: "design",
      options: { format: "pdf", saveDesign: false, marking: undefined, folder: undefined },
    });
  });

  it("reads every marking by its name", () => {
    MARKINGS.forEach((marking) => {
      expect(readCommand(["--marking", marking])).toEqual({
        kind: "design",
        options: { format: undefined, saveDesign: undefined, marking, folder: undefined },
      });
    });
  });

  it("refuses --marking without one of the markings", () => {
    expect(() => readCommand(["--marking"])).toThrow(/--marking needs a marking\./);
    expect(() => readCommand(["--marking", "--svg"])).toThrow(/--marking needs a marking\./);
    expect(() => readCommand(["--marking", "Dimensions"])).toThrow(
      /--marking is one of none, dimensions, distances, ruler, not Dimensions\./,
    );
    expect(() => readCommand(["--marking", "constructor"])).toThrow(OptionsError);
    expect(() => readCommand(["--marking", "none", "--marking", "ruler"])).toThrow(
      /--marking is given twice\./,
    );
  });

  it("shows how to use it for --help, whatever else is given", () => {
    expect(readCommand(["--pdf", "--help", "--nonsense"])).toEqual({ kind: "help" });
  });

  it("refuses an option it doesn't know", () => {
    expect(() => readCommand(["--png"])).toThrow(/Unknown option --png\./);
    expect(() => readCommand(["layouts"])).toThrow(/Unknown option layouts\./);
    expect(() => readCommand(["constructor"])).toThrow(OptionsError);
  });

  it("refuses an option given twice", () => {
    expect(() => readCommand(["--pdf", "--pdf"])).toThrow(/--pdf is given twice\./);
    expect(() => readCommand(["--out", "a", "--out", "b"])).toThrow(/--out is given twice\./);
  });

  it("refuses options that ask for opposite things", () => {
    expect(() => readCommand(["--svg", "--pdf"])).toThrow(/--pdf and --svg can't both be given\./);
    expect(() => readCommand(["--no-save-design", "--save-design"])).toThrow(
      /--save-design and --no-save-design can't both be given\./,
    );
  });

  it("refuses --out without a folder", () => {
    expect(() => readCommand(["--out"])).toThrow(/--out needs a folder\./);
    expect(() => readCommand(["--out", "--svg"])).toThrow(/--out needs a folder\./);
  });

  it("names every option in the usage", () => {
    [
      "--pdf",
      "--svg",
      "--save-design",
      "--no-save-design",
      "--marking <name>",
      "--out <folder>",
      "--help",
    ].forEach((option) => {
      expect(USAGE).toContain(option);
    });
    expect(USAGE).toContain("none, dimensions, distances, ruler");
    expect(USAGE).toContain("instead of the project's own out/.");
  });
});
