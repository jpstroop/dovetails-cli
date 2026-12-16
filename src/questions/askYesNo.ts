import type { Terminal } from "../terminal/terminal.ts";

const YES = new Set(["y", "yes"]);
const NO = new Set(["n", "no"]);

/**
 * Asks a yes or no question, Enter taking `yes`, and asks again until the answer is one of them.
 */
export async function askYesNo(
  terminal: Terminal,
  question: string,
  yes: boolean,
): Promise<boolean> {
  const prompt = `${question}? ${yes ? "[Y/n]" : "[y/N]"}: `;
  const typed = (await terminal.ask(prompt)).trim().toLowerCase();
  if (typed === "") {
    return yes;
  }
  if (YES.has(typed) || NO.has(typed)) {
    return YES.has(typed);
  }
  terminal.say("Enter y or n.");
  return askYesNo(terminal, question, yes);
}
