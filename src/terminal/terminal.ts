/** Where the questions are asked and the answers typed: a terminal, or a script in the tests. */
export interface Terminal {
  /**
   * Shows a prompt and waits for the line typed after it, without its line ending. Throws an
   * {@link InputEndedError} once there are no more lines to read, or a {@link StoppedError} once
   * the person using it has stopped it.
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

/** The person using the terminal stopped it, as with Ctrl-C, before the questions were done. */
export class StoppedError extends Error {
  /** An error saying it stopped. */
  constructor() {
    super("Stopped.");
    this.name = "StoppedError";
  }
}
