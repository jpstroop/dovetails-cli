import { mkdir } from "node:fs/promises";
import { rename } from "node:fs/promises";
import { rm } from "node:fs/promises";
import { stat } from "node:fs/promises";
import { writeFile } from "node:fs/promises";
import { basename } from "node:path";
import { dirname } from "node:path";
import { join } from "node:path";

/** A file or folder couldn't be written or found, with the path and the reason. */
export class FileError extends Error {
  /** An error with the message to show. */
  constructor(message: string, cause: unknown) {
    super(`${message} (${String(cause)})`, { cause });
    this.name = "FileError";
  }
}

function missing(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

/** Whether anything is at `path`, throwing a {@link FileError} when that can't be told. */
export async function isThere(path: string): Promise<boolean> {
  return stat(path).then(
    () => true,
    (error: unknown) => {
      if (missing(error)) {
        return false;
      }
      throw new FileError(`Can't tell whether ${path} is there.`, error);
    },
  );
}

/** Checks that `path` is a folder, throwing a {@link FileError} when it isn't or can't be read. */
export async function checkFolder(path: string): Promise<void> {
  const found = await stat(path).catch((error: unknown) => {
    throw new FileError(`Can't find the folder ${path}.`, error);
  });
  if (!found.isDirectory()) {
    throw new FileError(`${path} isn't a folder.`, "it's a file");
  }
}

/**
 * Makes the folder `path`, leaving one already there as it is. Throws a {@link FileError} when it
 * can't, as when something else is there.
 */
export async function makeFolder(path: string): Promise<void> {
  await mkdir(path, { recursive: true }).catch((error: unknown) => {
    throw new FileError(`Couldn't make the folder ${path}.`, error);
  });
}

/**
 * Writes a file whole or not at all: to a temporary file beside it first, then moved into place,
 * replacing any file there. Throws a {@link FileError} when it can't, leaving nothing behind.
 */
export async function writeWhole(path: string, contents: string | Uint8Array): Promise<void> {
  const temporary = join(dirname(path), `.${basename(path)}.${process.pid}.tmp`);
  try {
    await writeFile(temporary, contents);
    await rename(temporary, path);
  } catch (error) {
    await rm(temporary, { force: true });
    throw new FileError(`Couldn't write ${path}.`, error);
  }
}
