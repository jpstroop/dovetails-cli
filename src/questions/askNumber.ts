import type { Design } from "dovetail-designer/core";
import type { NumberQuestion } from "dovetail-designer/core";
import { answerNumber } from "dovetail-designer/core";
import { showQuantity } from "dovetail-designer/core";
import type { Terminal } from "../terminal/terminal.ts";

/**
 * Asks a number question of `design`, showing what it starts from, its value or its suggestion,
 * in the design's units. Enter leaves the design as it is, as leaving the app's field alone does.
 * An answer the app refuses, Enter included, is refused with the app's message and asked again.
 */
export async function askNumber(
  terminal: Terminal,
  question: NumberQuestion,
  design: Design,
): Promise<Design> {
  const { units } = design;
  const shown = question.value ?? question.suggested?.suggestion;
  const prompt =
    shown === undefined
      ? `${question.label}: `
      : `${question.label} [${showQuantity(question.quantity, shown, units)}]: `;
  const text = await terminal.ask(prompt);
  const answer = answerNumber(question, text, units);
  if (answer.kind === "taken") {
    return text.trim() === "" ? design : answer.design;
  }
  terminal.say(answer.message);
  return askNumber(terminal, question, design);
}
