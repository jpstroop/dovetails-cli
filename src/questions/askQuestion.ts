import type { Design } from "dovetail-designer/core";
import type { Question } from "dovetail-designer/core";
import type { Terminal } from "../terminal/terminal.ts";
import { askChoice } from "./askChoice.ts";
import { askNumber } from "./askNumber.ts";
import { askWood } from "./askWood.ts";
import { askYesNo } from "./askYesNo.ts";

/** A question answered: the design it makes, and whether to offer it again, as after an action. */
export interface Answered {
  readonly design: Design;
  readonly again: boolean;
}

/**
 * Asks one of a screen's questions of `design`: a number, a choice, a check box as yes or no, a
 * board's wood, or an action offered as yes or no, done with a number from `random`. An answer
 * that leaves things as they were keeps the design as it is, as the app does; an action done is
 * offered again.
 */
export async function askQuestion(
  terminal: Terminal,
  question: Question,
  design: Design,
  random: () => number,
): Promise<Answered> {
  switch (question.kind) {
    case "number":
      return { design: await askNumber(terminal, question, design), again: false };
    case "choice": {
      const { choices, chosen } = question;
      const choice = await askChoice(
        terminal,
        question.label,
        choices,
        ({ value }) => value === chosen,
      );
      return { design: choice.value === chosen ? design : choice.choose(), again: false };
    }
    case "check": {
      const checked = await askYesNo(terminal, question.label, question.checked);
      return {
        design: checked === question.checked ? design : question.answer(checked),
        again: false,
      };
    }
    case "wood":
      return { design: await askWood(terminal, question, design), again: false };
    case "action": {
      const act = await askYesNo(terminal, question.label, false);
      return { design: act ? question.act(random()) : design, again: act };
    }
  }
}
