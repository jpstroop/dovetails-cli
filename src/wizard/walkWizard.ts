import type { Design } from "dovetail-designer/core";
import type { Fitted } from "dovetail-designer/core";
import type { SummaryLine } from "dovetail-designer/core";
import type { WizardScreen } from "dovetail-designer/core";
import type { WizardState } from "dovetail-designer/core";
import { NAME_LABEL } from "dovetail-designer/core";
import { SCREEN_TITLES } from "dovetail-designer/core";
import { WIZARD_SCREENS } from "dovetail-designer/core";
import { WIZARD_TITLE } from "dovetail-designer/core";
import { canGoOn } from "dovetail-designer/core";
import { evaluate } from "dovetail-designer/core";
import { layoutProblem } from "dovetail-designer/core";
import { screenHeading } from "dovetail-designer/core";
import { startWizard } from "dovetail-designer/core";
import { wizardName } from "dovetail-designer/core";
import { wizardReducer } from "dovetail-designer/core";
import { wizardSummary } from "dovetail-designer/core";
import { askChoice } from "../questions/askChoice.ts";
import type { Terminal } from "../terminal/terminal.ts";
import { walkScreen } from "./walkScreen.ts";

/** The wizard's outcome: the design made, its name, and the joint it makes, which works. */
export interface Created {
  readonly design: Design;
  readonly name: string;
  readonly fitted: Fitted;
}

/** A screen that asks questions of the design: every screen but the name. */
type AskedScreen = Exclude<WizardScreen, "name">;

interface Step {
  readonly label: string;
  readonly detail: string | undefined;
  readonly screen: AskedScreen | undefined;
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
  state: WizardState,
  fitted: Fitted,
  random: () => number,
): Promise<Created> {
  terminal.say("");
  terminal.say(screenHeading("name"));
  const current = await named(terminal, state);
  const changes = wizardSummary(current.design)
    .filter((line): line is SummaryLine & { readonly screen: AskedScreen } => isAsked(line.screen))
    .map(({ screen, label, text }) => ({
      label: `Change ${label.toLowerCase()}`,
      detail: text,
      screen,
    }));
  const steps: ReadonlyArray<Step> = [
    { label: "Create design", detail: undefined, screen: undefined },
    ...changes,
  ];
  const step = await askChoice(terminal, undefined, steps, ({ screen }) => screen === undefined);
  if (step.screen === undefined) {
    return { design: current.design, name: wizardName(current), fitted };
  }
  return walk(terminal, go(current, step.screen), step.screen, random);
}

async function walk(
  terminal: Terminal,
  state: WizardState,
  screen: AskedScreen,
  random: () => number,
): Promise<Created> {
  const design = await walkScreen(terminal, screen, state.design, random);
  const walked = wizardReducer(state, { type: "design", design });
  const evaluation = evaluate(design);
  const next = ASKED[ASKED.indexOf(screen) + 1];
  if (next === undefined && evaluation.kind === "fitted") {
    return finish(terminal, go(walked, "name"), evaluation, random);
  }
  if (next !== undefined && canGoOn(screen, evaluation, wizardName(walked))) {
    return walk(terminal, go(walked, next), next, random);
  }
  const back = await changeStep(terminal, layoutProblem(evaluation));
  return walk(terminal, go(walked, back), back, random);
}

/**
 * Walks through the New design wizard in a terminal, from its first screen: each screen's
 * questions in turn, as the app asks them. The layout goes on only once the design works, saying
 * why not in the app's words and offering a step to change until it does. The last screen asks
 * for the name and offers to go back to the step behind each of the wizard's choices before
 * creating the design.
 */
export async function walkWizard(
  terminal: Terminal,
  design: Design,
  random: () => number,
): Promise<Created> {
  terminal.say(WIZARD_TITLE);
  return walk(terminal, startWizard(design), "joint", random);
}
