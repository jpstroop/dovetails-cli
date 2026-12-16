import type { Markup } from "dovetail-designer/core";
import { decimal } from "./decimal.ts";
import type { Paint } from "./paint.ts";
import { INITIAL_PAINT } from "./paint.ts";
import { cssLength } from "./paint.ts";
import { painted } from "./paint.ts";
import { fontFor } from "./pdfDocument.ts";
import type { StyleRule } from "./printStyle.ts";
import { declared } from "./printStyle.ts";
import { CLI_CONFIG } from "../config.ts";

/** The drawing holds something the PDF can't draw, with what it is. */
export class DrawingError extends Error {
  /** An error naming what can't be drawn. */
  constructor(message: string) {
    super(message);
    this.name = "DrawingError";
  }
}

/** A drawing's size on the page, in points. */
export interface Extent {
  readonly width: number;
  readonly height: number;
}

interface Context {
  readonly document: PDFKit.PDFDocument;
  readonly rules: ReadonlyArray<StyleRule>;
  readonly ancestors: ReadonlyArray<Markup>;
  readonly paint: Paint;
}

const PAINTED: ReadonlySet<string> = new Set([
  "fill",
  "fill-opacity",
  "stroke",
  "stroke-width",
  "stroke-dasharray",
  "stroke-linecap",
  "stroke-linejoin",
  "font-size",
  "font-weight",
  "text-anchor",
]);

const NAMING: ReadonlySet<string> = new Set(["class", "role", "aria-label"]);

const PLACED: ReadonlyMap<string, ReadonlySet<string>> = new Map([
  ["svg", new Set(["width", "height", "viewBox"])],
  ["g", new Set(["transform"])],
  ["path", new Set(["d", "transform"])],
  ["line", new Set(["x1", "y1", "x2", "y2"])],
  ["rect", new Set(["x", "y", "width", "height"])],
  ["text", new Set(["x", "y", "dy", "transform"])],
]);

const UNITS: ReadonlyArray<string> = ["in", "mm", "pt", "px"];

function read(value: string, what: string): number {
  const number = decimal(value);
  if (number === undefined) {
    throw new DrawingError(`Can't read ${what}.`);
  }
  return number;
}

function numeric(element: Markup, name: string): number {
  const value = element.attributes[name] ?? 0;
  return typeof value === "number" ? value : read(value, `${name}="${value}" on <${element.tag}>`);
}

function checked(element: Markup): void {
  const placed = PLACED.get(element.tag);
  if (placed === undefined) {
    throw new DrawingError(`Can't draw <${element.tag}>.`);
  }
  const unknown = Object.keys(element.attributes).find(
    (name) => !PAINTED.has(name) && !NAMING.has(name) && !placed.has(name),
  );
  if (unknown !== undefined) {
    throw new DrawingError(`Can't draw ${unknown} on <${element.tag}>.`);
  }
}

function transformed(document: PDFKit.PDFDocument, element: Markup): void {
  const transform = String(element.attributes["transform"] ?? "").trim();
  const steps = [...transform.matchAll(/(\w+)\(([^)]*)\)\s*/g)];
  if (steps.map(([whole]) => whole).join("") !== transform) {
    throw new DrawingError(`Can't read transform="${transform}".`);
  }
  steps.forEach(([whole, kind, list]) => {
    const values = String(list)
      .trim()
      .split(/[\s,]+/)
      .map((value) => read(value, `transform="${whole}"`));
    const at = (index: number, fallback: number): number => values[index] ?? fallback;
    switch (String(kind)) {
      case "translate":
        document.translate(at(0, 0), at(1, 0));
        return;
      case "rotate":
        document.rotate(at(0, 0), { origin: [at(1, 0), at(2, 0)] });
        return;
      case "scale":
        document.scale(at(0, 1), at(1, at(0, 1)));
        return;
      default:
        throw new DrawingError(`Can't draw transform="${whole}".`);
    }
  });
}

function strokeStyle(document: PDFKit.PDFDocument, paint: Paint): void {
  document.lineWidth(paint.strokeWidth).lineCap(paint.lineCap).lineJoin(paint.lineJoin);
  if (paint.dashes.length > 0) {
    document.dash([...paint.dashes]);
  }
}

function stroked(paint: Paint): boolean {
  return paint.stroke !== "none" && paint.strokeWidth > 0;
}

function shape(document: PDFKit.PDFDocument, paint: Paint, trace: () => void): void {
  const fills = paint.fill !== "none";
  const strokes = stroked(paint);
  if (!fills && !strokes) {
    return;
  }
  trace();
  if (strokes) {
    strokeStyle(document, paint);
  }
  if (fills) {
    document.fillOpacity(paint.fillOpacity);
  }
  if (fills && strokes) {
    document.fillAndStroke(paint.fill, paint.stroke);
  } else if (fills) {
    document.fill(paint.fill);
  } else {
    document.stroke(paint.stroke);
  }
}

function words(element: Markup): string {
  return element.content
    .map((item) => {
      if (typeof item !== "string") {
        throw new DrawingError(`Can't draw <${item.tag}> inside <text>.`);
      }
      return item;
    })
    .join("");
}

function text(document: PDFKit.PDFDocument, element: Markup, paint: Paint): void {
  const line = words(element);
  const fills = paint.fill !== "none";
  const strokes = stroked(paint);
  document.font(fontFor(paint.fontWeight)).fontSize(paint.fontSize);
  const width = document.widthOfString(line);
  const shift = { start: 0, middle: width / 2, end: width }[paint.textAnchor];
  const x = numeric(element, "x") - shift;
  const dy = cssLength("dy", String(element.attributes["dy"] ?? 0), paint.fontSize);
  const y = numeric(element, "y") + dy;
  const options = { lineBreak: false, baseline: "alphabetic" } as const;
  if (fills) {
    document.fillColor(paint.fill, paint.fillOpacity);
  }
  if (strokes) {
    strokeStyle(document, paint);
    document.strokeColor(paint.stroke);
  }
  if (strokes && paint.strokeFirst) {
    document.text(line, x, y, { ...options, fill: false, stroke: true });
  }
  const strokedOver = strokes && !paint.strokeFirst;
  if (fills || strokedOver) {
    document.text(line, x, y, { ...options, fill: fills, stroke: strokedOver });
  }
}

function painting(context: Context, element: Markup): Paint {
  const { rules, ancestors } = context;
  const properties = Object.entries(element.attributes)
    .filter(([name]) => PAINTED.has(name))
    .map(([name, value]) => [name, String(value)] as const);
  return painted(context.paint, [...properties, ...declared(rules, element, ancestors)]);
}

function held(context: Context, element: Markup, paint: Paint): void {
  const inner: Context = { ...context, ancestors: [...context.ancestors, element], paint };
  element.content.forEach((item) => {
    if (typeof item === "string") {
      throw new DrawingError(`Can't draw text inside <${element.tag}>.`);
    }
    drawn(inner, item);
  });
}

function drawn(context: Context, element: Markup): void {
  checked(element);
  const { document } = context;
  const paint = painting(context, element);
  const at = (name: string): number => numeric(element, name);
  document.save();
  transformed(document, element);
  switch (element.tag) {
    case "path": {
      const path = element.attributes["d"];
      if (path === undefined) {
        throw new DrawingError("Can't draw <path> without d.");
      }
      shape(document, paint, () => document.path(String(path)));
      break;
    }
    case "line":
      shape(document, { ...paint, fill: "none" }, () =>
        document.moveTo(at("x1"), at("y1")).lineTo(at("x2"), at("y2")),
      );
      break;
    case "rect":
      shape(document, paint, () => document.rect(at("x"), at("y"), at("width"), at("height")));
      break;
    case "text":
      text(document, element, paint);
      break;
    default:
      held(context, element, paint);
  }
  document.restore();
}

function points(unit: string | undefined): number {
  switch (unit) {
    case "in":
      return CLI_CONFIG.pointsPerInch;
    case "mm":
      return CLI_CONFIG.pointsPerMillimeter;
    case "pt":
      return 1;
    case undefined:
    default:
      return CLI_CONFIG.pointsPerPixel;
  }
}

function size(svg: Markup, name: "width" | "height"): number {
  const value = String(svg.attributes[name]);
  const unit = UNITS.find((item) => value.endsWith(item));
  const number = unit === undefined ? value : value.slice(0, -unit.length);
  return read(number, `${name}="${value}" on <svg>`) * points(unit);
}

/** The size an `<svg>` is drawn at, in points, from its width and height. */
export function extentOf(svg: Markup): Extent {
  return { width: size(svg, "width"), height: size(svg, "height") };
}

function viewBox(
  svg: Markup,
  { width, height }: Extent,
): readonly [number, number, number, number] {
  const box = svg.attributes["viewBox"];
  if (box === undefined) {
    return [0, 0, width, height];
  }
  const values = String(box)
    .trim()
    .split(/[\s,]+/)
    .map((value) => read(value, `viewBox="${box}"`));
  const [left, top, wide, high, ...extra] = values;
  if (left === undefined || top === undefined || wide === undefined || high === undefined) {
    throw new DrawingError(`Can't read viewBox="${box}".`);
  }
  if (extra.length > 0 || wide <= 0 || high <= 0) {
    throw new DrawingError(`Can't read viewBox="${box}".`);
  }
  return [left, top, wide, high];
}

/**
 * Draws an `<svg>` element at `x`, `y` on the page, in points, at the size its width and height
 * give, its view box fitted inside as a browser fits it and anything outside it cut off, painted
 * as the stylesheet's `rules` say. Throws a {@link DrawingError} for an element or attribute it
 * can't draw.
 */
export function drawSvg(
  document: PDFKit.PDFDocument,
  rules: ReadonlyArray<StyleRule>,
  svg: Markup,
  x: number,
  y: number,
): void {
  if (svg.tag !== "svg") {
    throw new DrawingError(`Can't draw <${svg.tag}> as a drawing.`);
  }
  checked(svg);
  const extent = extentOf(svg);
  const [left, top, wide, high] = viewBox(svg, extent);
  const scale = Math.min(extent.width / wide, extent.height / high);
  document.save();
  document.rect(x, y, extent.width, extent.height).clip();
  document.translate(
    x + (extent.width - wide * scale) / 2 - left * scale,
    y + (extent.height - high * scale) / 2 - top * scale,
  );
  document.scale(scale);
  const context: Context = { document, rules, ancestors: [], paint: INITIAL_PAINT };
  held(context, svg, painting(context, svg));
  document.restore();
}
