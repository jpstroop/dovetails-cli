import { readlineTerminal } from "./terminal/readlineTerminal.ts";
import { projectOut } from "./output/outputFolder.ts";
import { run } from "./run.ts";

const terminal = readlineTerminal(process.stdin, process.stdout);
try {
  process.exitCode = await run({
    args: process.argv.slice(2),
    terminal,
    folder: process.env["INIT_CWD"] ?? process.cwd(),
    projectOut: projectOut(import.meta.url),
    random: Math.random,
  });
} finally {
  terminal.close();
}
