import type { Markup } from "dovetail-designer/core";

/** One part of a selector: an element of a tag, if given, with every one of the classes. */
interface Compound {
  readonly tag: string | undefined;
  readonly classes: ReadonlyArray<string>;
}

/** A rule for one selector, its parts from the outermost element to the one it styles. */
export interface StyleRule {
  readonly parts: ReadonlyArray<Compound>;
  readonly specificity: number;
  readonly order: number;
  readonly declarations: ReadonlyArray<readonly [string, string]>;
}

/** The stylesheet holds something the reader doesn't take, with what it is. */
export class StyleError extends Error {
  /** An error naming what can't be read. */
  constructor(message: string) {
    super(message);
    this.name = "StyleError";
  }
}

const COMPOUND = /^([a-z]+)?((?:\.[a-z][\w-]*)*)$/;

function compound(text: string): Compound {
  if (!COMPOUND.test(text)) {
    throw new StyleError(`Can't read the selector ${JSON.stringify(text)}.`);
  }
  const [tag, ...classes] = text.split(".");
  return { tag: tag === "" ? undefined : tag, classes };
}

function declarations(body: string): ReadonlyArray<readonly [string, string]> {
  return body
    .split(";")
    .filter((item) => item.trim() !== "")
    .map((item) => {
      const colon = item.indexOf(":");
      if (colon === -1) {
        throw new StyleError(`Can't read the declaration ${JSON.stringify(item)}.`);
      }
      return [item.slice(0, colon).trim(), item.slice(colon + 1).trim()] as const;
    });
}

/**
 * Reads a stylesheet of plain rules, such as the designer's print stylesheet, into one rule for
 * each selector. A selector is a tag, classes, or both, with descendants separated by spaces.
 * Throws a {@link StyleError} for anything else.
 */
export function readStyle(css: string): ReadonlyArray<StyleRule> {
  const blocks = css.split("}").filter((block) => block.trim() !== "");
  return blocks.flatMap((block, index) => {
    const [selectors, body, ...extra] = block.split("{");
    if (selectors === undefined || body === undefined || extra.length > 0) {
      throw new StyleError(`Can't read the rule ${JSON.stringify(block)}.`);
    }
    const given = declarations(body);
    return selectors.split(",").map((selector): StyleRule => {
      const parts = selector.trim().split(/\s+/).map(compound);
      return {
        parts,
        specificity: parts.reduce(
          (sum, { tag, classes }) => sum + classes.length * 10 + (tag === undefined ? 0 : 1),
          0,
        ),
        order: index,
        declarations: given,
      };
    });
  });
}

function matches({ tag, classes }: Compound, element: Markup): boolean {
  const own = String(element.attributes["class"] ?? "").split(/\s+/);
  return (tag === undefined || tag === element.tag) && classes.every((name) => own.includes(name));
}

function matchesWithin(parts: ReadonlyArray<Compound>, ancestors: ReadonlyArray<Markup>): boolean {
  const last = parts.at(-1);
  if (last === undefined) {
    return true;
  }
  const at = ancestors.findLastIndex((element) => matches(last, element));
  return at !== -1 && matchesWithin(parts.slice(0, -1), ancestors.slice(0, at));
}

/**
 * The declarations the rules give an element, inside `ancestors` from the outermost, in the order
 * they apply: the least specific first, and of equal specificity, the earliest first.
 */
export function declared(
  rules: ReadonlyArray<StyleRule>,
  element: Markup,
  ancestors: ReadonlyArray<Markup>,
): ReadonlyArray<readonly [string, string]> {
  return rules
    .filter(({ parts }) => {
      const last = parts.at(-1);
      return (
        last !== undefined && matches(last, element) && matchesWithin(parts.slice(0, -1), ancestors)
      );
    })
    .toSorted((one, other) => one.specificity - other.specificity || one.order - other.order)
    .flatMap((rule) => rule.declarations);
}
