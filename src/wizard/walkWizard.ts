import type { Design } from "dovetail-designer/core";
import type { Fitted } from "dovetail-designer/core";
import type { SummaryLine } from "dovetail-designer/core";
import type { WizardScreen } from "dovetail-designer/core";
import type { WizardState } from "dovetail-designer/core";
import { NAME_LABEL } from "dovetail-designer/core";
import { SCREEN_TITLES } from "dovetail-designer/core";
import { WIZARD_SCREENS } from "dovetail-designer/core";
import { WIZARD_TITLE } from "dovetail-designer/core";
import { evaluate } from "dovetail-designer/core";
import { layoutProblem } from "dovetail-designer/core";
import { screenHeading } from "dovetail-designer/core";
import { startWizard } from "dovetail-designer/core";
import { wizardName } from "dovetail-designer/core";
import { wizardReducer } from "dovetail-designer/core";
import { wizardSummary } from "dovetail-designer/core";
import { askChoice } from "../questions/askChoice.ts";
import type { Terminal } from "../terminal/terminal.ts";
import { otherQuestions } from "./otherQuestions.ts";
import type { Asked } from "./walkScreen.ts";
import { NONE_ASKED } from "./walkScreen.ts";
import { hasOpenQuestion } from "./walkScreen.ts";
import { walkScreen } from "./walkScreen.ts";

/** The wizard's outcome: the design made, its name, and the joint it makes, which works. */
export interface Created {
  readonly design: Design;
  readonly name: string;
  readonly fitted: Fitted;
}

/** A screen that asks questions of the design: every screen but the name. */
type AskedScreen = Exclude<WizardScreen, "name">;

/** Where the wizard is, with the questions asked on every screen so far. */
interface Progress {
  readonly state: WizardState;
  readonly asked: Asked;
}

/** A line of the summary set on a screen that asks questions. */
type AskedLine = SummaryLine & { readonly screen: AskedScreen };

interface Step {
  readonly label: string;
  readonly detail: string | undefined;
  /** The choice to change, or undefined to create the design. */
  readonly line: AskedLine | undefined;
}

function isAsked(screen: WizardScreen): screen is AskedScreen {
  return screen !== "name";
}

const ASKED: ReadonlyArray<AskedScreen> = WIZARD_SCREENS.filter(isAsked);

function go(state: WizardState, screen: WizardScreen): WizardState {
  return wizardReducer(state, { type: "go", screen });
}

async function changeStep(terminal: Terminal, problem: string | undefined): Promise<AskedScreen> {
  const steps = ASKED.map((screen) => ({
    label: SCREEN_TITLES[screen],
    detail: undefined,
    screen,
  }));
  const heading = [problem, "Change which step?"].filter((line) => line !== undefined).join("\n");
  const step = await askChoice(terminal, heading, steps, ({ screen }) => screen === "layout");
  return step.screen;
}

async function named(terminal: Terminal, state: WizardState): Promise<WizardState> {
  const offered = wizardName(state);
  const typed = (await terminal.ask(`${NAME_LABEL} [${offered}]: `)).trim();
  return typed === "" ? state : wizardReducer(state, { type: "name", name: typed });
}

async function finish(
  terminal: Terminal,
  { state, asked }: Progress,
  fitted: Fitted,
  random: () => number,
): Promise<Created> {
  terminal.say("");
  terminal.say(screenHeading("name"));
  const current = await named(terminal, go(state, "name"));
  const changes = wizardSummary(current.design)
    .filter((line): line is AskedLine => isAsked(line.screen))
    .map((line) => ({
      label: `Change ${line.label.toLowerCase()}`,
      detail: line.text,
      line,
    }));
  const steps: ReadonlyArray<Step> = [
    { label: "Create design", detail: undefined, line: undefined },
    ...changes,
  ];
  const { line } = await askChoice(terminal, undefined, steps, (step) => step.line === undefined);
  if (line === undefined) {
    return { design: current.design, name: wizardName(current), fitted };
  }
  const skipped = otherQuestions(line, current.design);
  return walk(terminal, { state: current, asked }, line.screen, skipped, random);
}

async function walk(
  terminal: Terminal,
  { state, asked }: Progress,
  screen: AskedScreen,
  skipped: Asked,
  random: () => number,
): Promise<Created> {
  const shown = go(state, screen);
  const walked = await walkScreen(terminal, screen, shown.design, skipped, random);
  const { design } = walked;
  const progress: Progress = {
    state: wizardReducer(shown, { type: "design", design }),
    asked: new Set([...asked, ...walked.asked]),
  };
  const open = ASKED.find((item) => hasOpenQuestion(item, design, progress.asked));
  if (open !== undefined) {
    return walk(terminal, progress, open, progress.asked, random);
  }
  const evaluation = evaluate(design);
  if (evaluation.kind === "fitted") {
    return finish(terminal, progress, evaluation, random);
  }
  const back = await changeStep(terminal, layoutProblem(evaluation));
  return walk(terminal, progress, back, NONE_ASKED, random);
}

/**
 * Walks through the New design wizard in a terminal, from its first screen: each screen's
 * questions in turn, as the app asks them. The last screen comes only once the design works,
 * saying why not in the app's words and offering a step to change until it does. It asks for the
 * name and offers to change each of the wizard's choices before creating the design. Changing one
 * asks its own questions, the size and the boards each only theirs, then only those that haven't
 * been asked: an answer the change clears goes back to its suggestion.
 */
export async function walkWizard(
  terminal: Terminal,
  design: Design,
  random: () => number,
): Promise<Created> {
  terminal.say(WIZARD_TITLE);
  const start: Progress = { state: startWizard(design), asked: NONE_ASKED };
  return walk(terminal, start, "joint", NONE_ASKED, random);
}
