import type { Terminal } from "../terminal/terminal.ts";

/** One answer offered by {@link askChoice}: its label and what it means, if that needs saying. */
export interface Offered {
  readonly label: string;
  readonly detail: string | undefined;
}

function line({ label, detail }: Offered, index: number): string {
  return `  ${index + 1}. ${detail === undefined ? label : `${label}: ${detail}`}`;
}

function picked<T extends Offered>(text: string, offered: ReadonlyArray<T>): T | undefined {
  const typed = text.trim();
  if (/^\d+$/.test(typed)) {
    return offered[Number(typed) - 1];
  }
  return offered.find(({ label }) => label.toLowerCase() === typed.toLowerCase());
}

/**
 * Lists the answers, under `heading` when there is one, numbered from 1, and asks for one by its
 * number or its label, Enter taking the one `isChosen` picks, if any. Asks again until the answer
 * is one of them.
 */
export async function askChoice<T extends Offered>(
  terminal: Terminal,
  heading: string | undefined,
  offered: ReadonlyArray<T>,
  isChosen: (item: T) => boolean,
): Promise<T> {
  if (heading !== undefined) {
    terminal.say(heading);
  }
  offered.forEach((item, index) => {
    terminal.say(line(item, index));
  });
  const chosen = offered.findIndex(isChosen);
  const range = `1 to ${offered.length}`;
  const prompt = chosen === -1 ? `Choose ${range}: ` : `Choose ${range} [${chosen + 1}]: `;
  const ask = async (): Promise<T> => {
    const text = await terminal.ask(prompt);
    const item = text.trim() === "" ? offered[chosen] : picked(text, offered);
    if (item !== undefined) {
      return item;
    }
    terminal.say(`Enter a number from ${range}.`);
    return ask();
  };
  return ask();
}
