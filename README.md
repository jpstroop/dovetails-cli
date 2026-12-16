# <img src="logo/mark.svg" width="48" height="48" alt=""> Dovetails-CLI

[![CI](https://github.com/jpstroop/dovetails-cli/actions/workflows/ci.yml/badge.svg)](https://github.com/jpstroop/dovetails-cli/actions/workflows/ci.yml) [![License](https://img.shields.io/github/license/jpstroop/dovetails-cli)](LICENSE)

Design a dovetail joint in a terminal window and get a layout to print at full size, without opening a browser.

It asks the same questions as the New design steps of the [Dovetail Designer](https://jopast.io/dtaw/dovetails/), in the same order and with the same suggestions, and works the joint out with the designer itself, so the two always agree. At the end it shows the size of every pin and tail and writes the layout as a PDF, printed on letter pages the way the designer prints it, or as an SVG drawing. It can also save the design as a file the designer opens.

## What you need

- **Git**, to download the tool. macOS asks to install it the first time you type `git` in Terminal; on Windows, get it from [git-scm.com](https://git-scm.com/downloads); on Linux, install it with your package manager.
- **Node.js 24 or later**, which runs the tool. Download the installer marked "LTS" from [nodejs.org](https://nodejs.org/) and run it. To check that it worked, open a new terminal window and type `node --version`; it should print a version starting with `v24` or higher.

Everything below is typed in a terminal: Terminal on macOS, PowerShell on Windows, or any terminal on Linux.

## Getting it

```bash
git clone https://github.com/jpstroop/dovetails-cli.git
cd dovetails-cli
npm install
```

This makes a folder called `dovetails-cli` in the folder you were in, and `npm install` downloads what the tool needs into it. You only do this once.

## Using it

From the `dovetails-cli` folder:

```bash
npm start
```

It asks its questions one at a time. The answer in square brackets is the suggestion: press Enter to take it, or type your own. Lengths can be typed as `0.75`, `3/4`, `1-1/2` or `19mm`. For a list of choices, type the number of the one you want, or its name. If an answer doesn't work, it says why and asks again. If the layout can't be made to fit, it says why and asks which step to change.

When the design is done, it shows the joint and a table of every pin and tail, then asks whether you want a PDF or an SVG, which marking to draw on it, from the designer's own choices (None, Dimensions, Distances from the top edge or Diagonal ruler), and whether to save the design file too.

To answer some of the last questions up front, put options after `npm start --` (the `--` is needed):

```bash
npm start -- --svg --marking ruler --save-design
```

- `--pdf`: write the layout as a PDF of letter pages.
- `--svg`: write the layout as one SVG drawing.
- `--save-design`: also save the design file. `--no-save-design` doesn't, without asking.
- `--marking <name>`: draw the layout with `none`, `dimensions`, `distances` or `ruler`.
- `--out <folder>`: write the files in that folder instead.
- `--help`: list the options.

Press Ctrl-C at any time to stop.

## The files it writes

The files go in the folder you ran `npm start` from, which is the `dovetails-cli` folder unless you give `--out`. They are named as the designer names them: the layout after the joint, and the design file after the design's name, such as:

- `half-blind-even-6in-layout.pdf`: the layout to print, on as many letter pages as it takes. Each page has a calibration bar; if the bar doesn't measure what it says, print again at 100% ("Actual size"), not "Fit to page". When a layout takes several pages, lay each page over the next so the crosses meet, then tape them together.
- `half-blind-even-6in-layout.svg`: the whole layout as one drawing at full size, measured in millimeters, for printing on a large sheet or opening in a drawing program.
- `half-blind-4-tails.json`: the design file. Open it in the [Dovetail Designer](https://jopast.io/dtaw/dovetails/) with Open, then Open file…, to see it in 3D and change anything.

If a file of the same name is already there, it asks before replacing it.

## Development

It is written in TypeScript and runs directly on Node 24. It uses the Dovetail Designer's `dovetail-designer/core` for every question, rule and drawing, [PDFKit](https://pdfkit.org/) to write the PDF and the [Inter](https://rsms.me/inter/) font in it.

- `npm test`: the tests.
- `npm run gates`: formatting, lint, type check, and the tests with coverage.
- `npm run format`: format the code.

## License

GNU Affero General Public License, `AGPL-3.0-or-later`.
