const DECIMAL = /^-?(?:\d+(?:\.\d*)?|\.\d+)(?:e-?\d+)?$/;

/**
 * The number `text` writes, with an optional sign, decimal point and exponent, as SVG attributes
 * and CSS properties write one, or `undefined` when it writes anything else.
 */
export function decimal(text: string): number | undefined {
  return DECIMAL.test(text) ? Number(text) : undefined;
}
