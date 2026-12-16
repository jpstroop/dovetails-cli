# <img src="logo/mark.svg" width="48" height="48" alt=""> Dovetails-CLI

[![CI](https://github.com/jpstroop/dovetails-cli/actions/workflows/ci.yml/badge.svg)](https://github.com/jpstroop/dovetails-cli/actions/workflows/ci.yml) [![License](https://img.shields.io/github/license/jpstroop/dovetails-cli)](LICENSE)

Design a dovetail joint in a terminal window and get a layout to print at full size, without opening a browser.

The tool asks the same questions as the New design wizard in the [Dovetail Designer](https://jopast.io/dtaw/dovetails/), in the same order and with the same suggestions. At the end it shows the size of every pin and tail and writes the layout as a PDF, printed on letter pages the way the designer prints it, or as an SVG drawing. It can also save the design as a JSON file to refine in the designer web interface.

## Dependencies

- Git
- Node.js 24 or later

## Installation

```bash
git clone https://github.com/jpstroop/dovetails-cli.git
cd dovetails-cli
npm install
```

## Use

From the `dovetails-cli` folder:

```bash
npm start
```

Lengths can be typed as `0.75`, `3/4`, `1-1/2` or `19mm`.

To answer some of the last questions up front, put options after `npm start --` (the `--` is needed):

```bash
npm start -- --svg --marking ruler --save-design
```

- `--pdf`: write the layout as a PDF of letter pages.
- `--svg`: write the layout as one SVG drawing.
- `--save-design`: also save the design file. `--no-save-design` doesn't, without asking.
- `--marking <name>`: draw the layout with `none`, `dimensions`, `distances` or `ruler`.
- `--out <folder>`: write the files in that folder instead of `out/`.
- `--help`: list the options.

## Outputs

The files go in `out/` in the `dovetails-cli` folder, unless you give `--out`. The layout and the design file are both named after the design, in lowercase letters, digits and hyphens. For a design named "Half-blind, 4 tails":

- `half-blind-4-tails.pdf`: the layout to print, on as many letter pages as it takes. Each page has a calibration bar; if the bar doesn't measure what it says, print again at 100% ("Actual size"), not "Fit to page". When a layout takes several pages, lay each page over the next so the crosses meet, then tape them together.
- `half-blind-4-tails.svg`: the whole layout as one drawing at full size, measured in millimeters, for printing on a large sheet or opening in a drawing program.
- `half-blind-4-tails.json`: the design file. Open it in the [Dovetail Designer](https://jopast.io/dtaw/dovetails/) with Open, then Open file…, to see it in 3D and change anything.

If a file of the same name is already there, it asks before replacing it.

## Development

It is written in TypeScript and runs directly on Node 24. It uses the Dovetail Designer's `dovetail-designer/core` for every question, rule and drawing, [PDFKit](https://pdfkit.org/) to write the PDF and the [Inter](https://rsms.me/inter/) font.

- `npm test`: the tests.
- `npm run gates`: formatting, lint, type check, and the tests with coverage.
- `npm run format`: format the code.

## License

GNU Affero General Public License, `AGPL-3.0-or-later`.
