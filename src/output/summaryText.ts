import type { Fitted } from "dovetail-designer/core";
import { SUMMARY_COLUMNS } from "dovetail-designer/core";
import { formatLength } from "dovetail-designer/core";
import { partName } from "dovetail-designer/core";

type Column = "part" | "from" | "baseline" | "end";

type Row = Readonly<Record<Column, string>>;

const COLUMNS: ReadonlyArray<Column> = ["part", "from", "baseline", "end"];

const COLUMN_GAP = "  ";

function table(rows: ReadonlyArray<Row>): ReadonlyArray<string> {
  const widths = COLUMNS.map((column) => ({
    column,
    width: Math.max(...rows.map((row) => row[column].length)),
  }));
  return rows.map((row) =>
    widths
      .map(({ column, width }) => row[column].padEnd(width))
      .join(COLUMN_GAP)
      .trimEnd(),
  );
}

/**
 * A fitted joint's summary as lines of text, under the design's name: the lines describing the
 * joint, then the pin and tail table with the app's headings, its lengths in the design's units.
 */
export function summaryText(name: string, { summary, design }: Fitted): ReadonlyArray<string> {
  const { units } = design;
  const [part, from, baseline, end] = SUMMARY_COLUMNS;
  const rows = summary.rows.map((row): Row => ({
    part: partName(row),
    from: formatLength(row.from, units),
    baseline: formatLength(row.baseline, units),
    end: formatLength(row.end, units),
  }));
  return [name, ...summary.lines, "", ...table([{ part, from, baseline, end }, ...rows])];
}
