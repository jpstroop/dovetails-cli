import { decimal } from "./decimal.ts";
import { StyleError } from "./printStyle.ts";

/** How an element and what it holds are painted, worked out from the parent's paint. */
export interface Paint {
  /** A color, or `none`. */
  readonly fill: string;
  readonly fillOpacity: number;
  /** A color, or `none`. */
  readonly stroke: string;
  readonly strokeWidth: number;
  readonly lineCap: LineCap;
  readonly lineJoin: LineJoin;
  /** Dash and gap lengths in turn; none for a solid line. */
  readonly dashes: ReadonlyArray<number>;
  readonly fontSize: number;
  readonly fontWeight: number;
  readonly textAnchor: TextAnchor;
  /** Whether text is stroked under its fill, as for a halo, and not over it. */
  readonly strokeFirst: boolean;
}

/** How the ends of a line are drawn. */
export type LineCap = "butt" | "round" | "square";

/** How the corners of a line are drawn. */
export type LineJoin = "miter" | "round" | "bevel";

/** Which end of a line of text sits at its position. */
export type TextAnchor = "start" | "middle" | "end";

/** The paint an SVG drawing starts from, as SVG gives it. */
export const INITIAL_PAINT: Paint = {
  fill: "#000000",
  fillOpacity: 1,
  stroke: "none",
  strokeWidth: 1,
  lineCap: "butt",
  lineJoin: "miter",
  dashes: [],
  fontSize: 16,
  fontWeight: 400,
  textAnchor: "start",
  strokeFirst: false,
};

const LINE_CAPS: ReadonlyArray<LineCap> = ["butt", "round", "square"];
const LINE_JOINS: ReadonlyArray<LineJoin> = ["miter", "round", "bevel"];
const TEXT_ANCHORS: ReadonlyArray<TextAnchor> = ["start", "middle", "end"];
const WEIGHTS: ReadonlyMap<string, number> = new Map([
  ["normal", 400],
  ["bold", 700],
]);
function number(name: string, value: string): number {
  const read = decimal(value);
  if (read === undefined) {
    throw new StyleError(`Can't read ${name}: ${value}.`);
  }
  return read;
}

/**
 * Reads a length, a plain number or one in `em` of `fontSize`, named `name` for the error. Throws
 * a {@link StyleError} for anything else.
 */
export function cssLength(name: string, value: string, fontSize: number): number {
  return value.endsWith("em") ? number(name, value.slice(0, -2)) * fontSize : number(name, value);
}

function oneOf<T extends string>(name: string, value: string, values: ReadonlyArray<T>): T {
  const found = values.find((item) => item === value);
  if (found === undefined) {
    throw new StyleError(`Can't read ${name}: ${value}.`);
  }
  return found;
}

function dashes(value: string): ReadonlyArray<number> {
  return value === "none"
    ? []
    : value.split(/[\s,]+/).map((item) => number("stroke-dasharray", item));
}

function weight(value: string): number {
  return WEIGHTS.get(value) ?? number("font-weight", value);
}

function apply(paint: Paint, name: string, value: string): Paint {
  switch (name) {
    case "fill":
      return { ...paint, fill: value };
    case "fill-opacity":
      return { ...paint, fillOpacity: number(name, value) };
    case "stroke":
      return { ...paint, stroke: value };
    case "stroke-width":
      return { ...paint, strokeWidth: cssLength(name, value, paint.fontSize) };
    case "stroke-linecap":
      return { ...paint, lineCap: oneOf(name, value, LINE_CAPS) };
    case "stroke-linejoin":
      return { ...paint, lineJoin: oneOf(name, value, LINE_JOINS) };
    case "stroke-dasharray":
      return { ...paint, dashes: dashes(value) };
    case "font-size":
      return paint;
    case "font-weight":
      return { ...paint, fontWeight: weight(value) };
    case "font-family":
      return paint;
    case "text-anchor":
      return { ...paint, textAnchor: oneOf(name, value, TEXT_ANCHORS) };
    case "paint-order":
      return { ...paint, strokeFirst: value.startsWith("stroke") };
    default:
      throw new StyleError(`Can't paint with ${name}.`);
  }
}

/**
 * The paint of an element inside one painted with `parent`, given its properties in the order
 * they apply: its presentation attributes, then the stylesheet's declarations. Every property
 * passes down to what the element holds, and a length in `em` is of the element's font size. The
 * font family is left to the PDF's font. Throws a {@link StyleError} for a property it can't paint.
 */
export function painted(
  parent: Paint,
  properties: ReadonlyArray<readonly [string, string]>,
): Paint {
  const fontSize = properties.reduce(
    (size, [name, value]) =>
      name === "font-size" ? cssLength(name, value, parent.fontSize) : size,
    parent.fontSize,
  );
  return properties.reduce((paint, [name, value]) => apply(paint, name, value), {
    ...parent,
    fontSize,
  });
}
