import type { Design } from "dovetail-designer/core";
import type { Fitted } from "dovetail-designer/core";
import type { Question } from "dovetail-designer/core";
import type { WizardScreen } from "dovetail-designer/core";
import { CONFIG } from "dovetail-designer/core";
import { evaluate } from "dovetail-designer/core";
import { newDesign } from "dovetail-designer/core";
import { screenQuestions } from "dovetail-designer/core";
import { suggestions } from "dovetail-designer/core";

/** The design the wizard starts from: the app's first design, 6″ wide in inches. */
export const START: Design = newDesign(CONFIG.startWidth, CONFIG.units);

/** A design's fitted joint, failing the test when the design doesn't work. */
export function fittedOf(design: Design): Fitted {
  const fitted = evaluate(design);
  if (fitted.kind !== "fitted") {
    throw new Error(fitted.message);
  }
  return fitted;
}

/** A screen's question of a design by its label, failing the test when there is none. */
export function questionOf<K extends Question["kind"]>(
  screen: WizardScreen,
  design: Design,
  label: string,
  kind: K,
): Extract<Question, { readonly kind: K }> {
  const found = screenQuestions(screen, design, suggestions(design, evaluate(design))).find(
    (question): question is Extract<Question, { readonly kind: K }> =>
      question.label === label && question.kind === kind,
  );
  if (found === undefined) {
    throw new Error(`No ${kind} question ${label} on the ${screen} screen.`);
  }
  return found;
}

/** The labels of a screen's questions of a design, in order. */
export function labelsOf(screen: WizardScreen, design: Design): ReadonlyArray<string> {
  return screenQuestions(screen, design, suggestions(design, evaluate(design))).map(
    ({ label }) => label,
  );
}
