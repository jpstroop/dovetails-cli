import { mkdtemp } from "node:fs/promises";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";

/** A new empty folder for each test, removed after it; `path` gives the current test's. */
export function tempFolder(): { readonly path: () => string } {
  const state = { path: "" };
  beforeEach(async () => {
    state.path = await mkdtemp(join(tmpdir(), "dovetails-cli-"));
  });
  afterEach(async () => {
    await rm(state.path, { recursive: true, force: true });
  });
  return { path: () => state.path };
}
