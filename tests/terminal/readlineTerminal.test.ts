import { PassThrough } from "node:stream";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { readlineTerminal } from "../../src/terminal/readlineTerminal.ts";
import { InputEndedError } from "../../src/terminal/terminal.ts";
import { StoppedError } from "../../src/terminal/terminal.ts";

function streams(): {
  readonly input: PassThrough;
  readonly output: PassThrough;
  readonly shown: () => string;
} {
  const input = new PassThrough();
  const output = new PassThrough();
  const chunks: Array<string> = [];
  output.on("data", (chunk: Buffer) => {
    chunks.push(chunk.toString());
  });
  return { input, output, shown: () => chunks.join("") };
}

describe("readlineTerminal", () => {
  it("shows the prompt and gives the line typed after it", async () => {
    const { input, output, shown } = streams();
    const terminal = readlineTerminal(input, output);
    const answer = terminal.ask("Width [6″]: ");
    input.write("7\n");
    await expect(answer).resolves.toBe("7");
    expect(shown()).toContain("Width [6″]: ");
    terminal.close();
  });

  it("gives lines typed ahead in turn", async () => {
    const { input, output } = streams();
    const terminal = readlineTerminal(input, output);
    input.write("one\ntwo\n");
    await expect(terminal.ask("First: ")).resolves.toBe("one");
    await expect(terminal.ask("Second: ")).resolves.toBe("two");
    terminal.close();
  });

  it("still gives the lines piped in once the input has ended, then says it ended", async () => {
    const { input, output, shown } = streams();
    const terminal = readlineTerminal(input, output);
    input.end("only\n");
    await new Promise((resolve) => setImmediate(resolve));
    await expect(terminal.ask("First: ")).resolves.toBe("only");
    await expect(terminal.ask("Second: ")).rejects.toBeInstanceOf(InputEndedError);
    expect(shown()).toContain("First: ");
    expect(shown()).toContain("Second: \n");
  });

  it("says it was stopped when Ctrl-C is pressed in a terminal", async () => {
    const { input, output, shown } = streams();
    const terminal = readlineTerminal(input, Object.assign(output, { isTTY: true }));
    const answer = terminal.ask("Width [6″]: ");
    input.write("\u0003");
    await expect(answer).rejects.toBeInstanceOf(StoppedError);
    expect(shown()).toMatch(/Width \[6″\]: .*\n$/s);
  });

  it("shows a line of text", () => {
    const { input, output, shown } = streams();
    const terminal = readlineTerminal(input, output);
    terminal.say("Step 1 of 4: Joint");
    expect(shown()).toBe("Step 1 of 4: Joint\n");
    terminal.close();
  });
});
