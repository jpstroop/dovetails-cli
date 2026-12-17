import type { Design } from "dovetail-designer/core";
import type { Question } from "dovetail-designer/core";
import type { WizardScreen } from "dovetail-designer/core";
import { evaluate } from "dovetail-designer/core";
import { screenHeading } from "dovetail-designer/core";
import { screenQuestions } from "dovetail-designer/core";
import { suggestions } from "dovetail-designer/core";
import { askQuestion } from "../questions/askQuestion.ts";
import type { Terminal } from "../terminal/terminal.ts";
import type { Answers } from "./answers.ts";
import { answersOf } from "./answers.ts";
import { isAnswered } from "./answers.ts";

/** A screen walked through: the design its answers make, and the answers to its questions. */
export interface WalkedScreen {
  readonly design: Design;
  readonly answers: Answers;
}

function questionsOf(screen: WizardScreen, design: Design): ReadonlyArray<Question> {
  return screenQuestions(screen, design, suggestions(design, evaluate(design)));
}

function isOpen(question: Question, answers: Answers): boolean {
  return !isAnswered(question, answers) && (question.kind !== "action" || question.enabled);
}

/** Whether a screen has a question to ask of the design that `answers` doesn't already answer. */
export function hasOpenQuestion(screen: WizardScreen, design: Design, answers: Answers): boolean {
  return questionsOf(screen, design).some((question) => isOpen(question, answers));
}

async function walk(
  terminal: Terminal,
  screen: WizardScreen,
  design: Design,
  answers: Answers,
  asked: ReadonlySet<string>,
  random: () => number,
): Promise<WalkedScreen> {
  const questions = questionsOf(screen, design);
  const question = questions.find((item) => !asked.has(item.label) && isOpen(item, answers));
  if (question === undefined) {
    return { design, answers: answersOf(questions) };
  }
  const answered = await askQuestion(terminal, question, design, random);
  const now = answered.again ? asked : new Set([...asked, question.label]);
  return walk(terminal, screen, answered.design, answers, now, random);
}

/**
 * Walks through one of the wizard's screens under its heading, asking its questions in the app's
 * order, except those `answers` already answers. Each answer makes the next design, so the
 * questions are worked out again after every answer: one that comes to apply, or whose earlier
 * answer is lost, is asked in its place, and one asked already isn't asked again. An action can't
 * be done while the app disables it, and is offered until it is turned down.
 */
export async function walkScreen(
  terminal: Terminal,
  screen: WizardScreen,
  design: Design,
  answers: Answers,
  random: () => number,
): Promise<WalkedScreen> {
  terminal.say("");
  terminal.say(screenHeading(screen));
  return walk(terminal, screen, design, answers, new Set(), random);
}
