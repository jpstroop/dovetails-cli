/** Where the questions are asked and the answers typed: a terminal, or a script in the tests. */
export interface Terminal {
  /**
   * Shows a prompt and waits for the line typed after it, without its line ending. Throws an
   * {@link InputEndedError} once there are no more lines to read.
   */
  readonly ask: (prompt: string) => Promise<string>;
  /** Shows a line of text. */
  readonly say: (text: string) => void;
}

/** The input ran out before the questions were done, as when a script of answers is too short. */
export class InputEndedError extends Error {
  /** An error saying the input ended. */
  constructor() {
    super("The input ended before the design was finished.");
    this.name = "InputEndedError";
  }
}
