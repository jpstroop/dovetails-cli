import type { Design } from "dovetail-designer/core";
import type { Question } from "dovetail-designer/core";
import type { WizardScreen } from "dovetail-designer/core";
import { evaluate } from "dovetail-designer/core";
import { screenHeading } from "dovetail-designer/core";
import { screenQuestions } from "dovetail-designer/core";
import { suggestions } from "dovetail-designer/core";
import { askQuestion } from "../questions/askQuestion.ts";
import type { Terminal } from "../terminal/terminal.ts";

function unasked(question: Question, asked: ReadonlySet<string>): boolean {
  return !asked.has(question.label) && (question.kind !== "action" || question.enabled);
}

async function walk(
  terminal: Terminal,
  screen: WizardScreen,
  design: Design,
  asked: ReadonlySet<string>,
  random: () => number,
): Promise<Design> {
  const questions = screenQuestions(screen, design, suggestions(design, evaluate(design)));
  const question = questions.find((item) => unasked(item, asked));
  if (question === undefined) {
    return design;
  }
  const answered = await askQuestion(terminal, question, design, random);
  const now = answered.again ? asked : new Set([...asked, question.label]);
  return walk(terminal, screen, answered.design, now, random);
}

/**
 * Walks through one of the wizard's screens under its heading, asking its questions in the app's
 * order. Each answer makes the next design, so the questions are worked out again after every
 * answer: one that comes to apply is asked in its place, and one asked already isn't asked again.
 * An action can't be done while the app disables it, and is offered until it is turned down.
 */
export async function walkScreen(
  terminal: Terminal,
  screen: WizardScreen,
  design: Design,
  random: () => number,
): Promise<Design> {
  terminal.say("");
  terminal.say(screenHeading(screen));
  return walk(terminal, screen, design, new Set(), random);
}
