import { readlineTerminal } from "./terminal/readlineTerminal.ts";
import { run } from "./run.ts";

const terminal = readlineTerminal(process.stdin, process.stdout);
try {
  process.exitCode = await run({
    args: process.argv.slice(2),
    terminal,
    folder: process.env["INIT_CWD"] ?? process.cwd(),
    random: Math.random,
  });
} finally {
  terminal.close();
}
