import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { InputEndedError } from "../../src/terminal/terminal.ts";
import { StoppedError } from "../../src/terminal/terminal.ts";

describe("InputEndedError", () => {
  it("says the input ended before the design was finished", () => {
    const error = new InputEndedError();
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("InputEndedError");
    expect(() => {
      throw error;
    }).toThrow(/input ended before the design was finished/);
  });
});

describe("StoppedError", () => {
  it("says it stopped", () => {
    const error = new StoppedError();
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("StoppedError");
    expect(() => {
      throw error;
    }).toThrow(/^Stopped\.$/);
  });
});
