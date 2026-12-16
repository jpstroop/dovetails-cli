import type { Terminal } from "../../src/terminal/terminal.ts";
import { InputEndedError } from "../../src/terminal/terminal.ts";

/** A terminal answering from a script, with everything shown and typed kept as a transcript. */
export interface ScriptedTerminal extends Terminal {
  /** The prompts and lines shown so far, each prompt followed by its answer. */
  readonly transcript: () => ReadonlyArray<string>;
  /** The prompts asked so far, in order. */
  readonly prompts: () => ReadonlyArray<string>;
  /** The answers not yet given. */
  readonly left: () => number;
}

/**
 * A terminal typing `answers` in turn, one for each prompt, and ending the input after the last.
 */
export function scriptedTerminal(answers: ReadonlyArray<string>): ScriptedTerminal {
  const lines: Array<string> = [];
  const asked: Array<string> = [];
  const state = { next: 0 };
  return {
    ask: (prompt): Promise<string> => {
      asked.push(prompt);
      const answer = answers[state.next];
      if (answer === undefined) {
        lines.push(prompt);
        return Promise.reject(new InputEndedError());
      }
      state.next += 1;
      lines.push(`${prompt}${answer}`);
      return Promise.resolve(answer);
    },
    say: (text): void => {
      lines.push(...text.split("\n"));
    },
    transcript: () => [...lines],
    prompts: () => [...asked],
    left: () => answers.length - state.next,
  };
}
