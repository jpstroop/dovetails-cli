import { createInterface } from "node:readline";
import type { Terminal } from "./terminal.ts";
import { InputEndedError } from "./terminal.ts";
import { StoppedError } from "./terminal.ts";

/**
 * A terminal reading lines from `input` with Node's readline and writing to `output`, with line
 * editing when `output` is a terminal. Lines typed ahead, or piped in, wait their turn, even
 * once the input has ended. Ctrl-C stops it. `close` lets the program end.
 */
export function readlineTerminal(
  input: NodeJS.ReadableStream,
  output: NodeJS.WritableStream,
): Terminal & { readonly close: () => void } {
  const lines = createInterface({ input, output });
  const reader = lines[Symbol.asyncIterator]();
  const state = { ended: false, stopped: false };
  lines.on("close", () => {
    state.ended = true;
  });
  lines.on("SIGINT", () => {
    state.stopped = true;
    lines.close();
  });
  return {
    ask: async (prompt): Promise<string> => {
      lines.setPrompt(prompt);
      if (state.ended) {
        output.write(prompt);
      } else {
        lines.prompt();
      }
      const next = await reader.next();
      if (next.done === true) {
        output.write("\n");
        throw state.stopped ? new StoppedError() : new InputEndedError();
      }
      return next.value;
    },
    say: (text): void => {
      output.write(`${text}\n`);
    },
    close: (): void => {
      lines.close();
    },
  };
}
