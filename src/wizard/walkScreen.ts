import type { Design } from "dovetail-designer/core";
import type { Question } from "dovetail-designer/core";
import type { WizardScreen } from "dovetail-designer/core";
import { evaluate } from "dovetail-designer/core";
import { screenHeading } from "dovetail-designer/core";
import { screenQuestions } from "dovetail-designer/core";
import { suggestions } from "dovetail-designer/core";
import { askQuestion } from "../questions/askQuestion.ts";
import type { Terminal } from "../terminal/terminal.ts";

/** The labels of the questions asked so far. */
export type Asked = ReadonlySet<string>;

/** No questions asked yet. */
export const NONE_ASKED: Asked = new Set();

/** A screen walked through: the design its answers make, and every question asked so far. */
export interface WalkedScreen {
  readonly design: Design;
  readonly asked: Asked;
}

/** A screen's questions of the design as it stands, with their suggestions worked out. */
export function questionsOf(screen: WizardScreen, design: Design): ReadonlyArray<Question> {
  return screenQuestions(screen, design, suggestions(design, evaluate(design)));
}

function isOpen(question: Question, asked: Asked): boolean {
  return !asked.has(question.label) && (question.kind !== "action" || question.enabled);
}

/**
 * Whether a screen has a question to ask of the design that hasn't been asked. One asked before
 * stays asked when its answer is cleared: it goes back to its suggestion.
 */
export function hasOpenQuestion(screen: WizardScreen, design: Design, asked: Asked): boolean {
  return questionsOf(screen, design).some((question) => isOpen(question, asked));
}

async function walk(
  terminal: Terminal,
  screen: WizardScreen,
  design: Design,
  asked: Asked,
  random: () => number,
): Promise<WalkedScreen> {
  const question = questionsOf(screen, design).find((item) => isOpen(item, asked));
  if (question === undefined) {
    return { design, asked };
  }
  const answered = await askQuestion(terminal, question, design, random);
  const now = answered.again ? asked : new Set([...asked, question.label]);
  return walk(terminal, screen, answered.design, now, random);
}

/**
 * Walks through one of the wizard's screens under its heading, asking its questions in the app's
 * order, except those already in `asked`. Each answer makes the next design, so the questions are
 * worked out again after every answer: one that comes to apply is asked in its place, and one
 * asked already isn't asked again, even when its answer is cleared. An action can't be done while
 * the app disables it, and is offered until it is turned down.
 */
export async function walkScreen(
  terminal: Terminal,
  screen: WizardScreen,
  design: Design,
  asked: Asked,
  random: () => number,
): Promise<WalkedScreen> {
  terminal.say("");
  terminal.say(screenHeading(screen));
  return walk(terminal, screen, design, asked, random);
}
