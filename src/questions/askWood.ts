import type { Design } from "dovetail-designer/core";
import type { WoodQuestion } from "dovetail-designer/core";
import { SPECIES_KEYS } from "dovetail-designer/core";
import { capitalize } from "dovetail-designer/core";
import { isSpecies } from "dovetail-designer/core";
import { speciesName } from "dovetail-designer/core";
import { unknownSpecies } from "dovetail-designer/core";
import type { Terminal } from "../terminal/terminal.ts";

const WOODS = `${SPECIES_KEYS.map(speciesName).join(", ")}, or a #rrggbb color`;

function wood(typed: string): string | undefined {
  const lower = typed.toLowerCase();
  const named = SPECIES_KEYS.find((key) => speciesName(key).toLowerCase() === lower);
  if (named !== undefined) {
    return named;
  }
  return isSpecies(typed) ? lower : undefined;
}

/**
 * Asks for a board's wood in `design`, by its name or its key in a design file, such as
 * `mahogany`, or as a `#rrggbb` color, Enter leaving the design as it is. A wood the app doesn't
 * know is refused with the app's message and asked again.
 */
export async function askWood(
  terminal: Terminal,
  question: WoodQuestion,
  design: Design,
): Promise<Design> {
  terminal.say(`Woods: ${WOODS}.`);
  const shown = question.value ?? question.suggestion;
  const typed = (await terminal.ask(`${question.label} [${speciesName(shown)}]: `)).trim();
  if (typed === "") {
    return design;
  }
  const given = wood(typed);
  if (given !== undefined) {
    return question.answer(given);
  }
  terminal.say(`${capitalize(unknownSpecies(typed))}.`);
  return askWood(terminal, question, design);
}
