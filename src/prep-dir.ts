import { existsSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";

import type { PrepDirFn } from "./types.ts";

/**
 * Reads where this prep runs from: the directory that holds the real `src/`,
 * two levels above this file once the symlinks `bun link` leaves are resolved.
 * Whether `.git` is there is the whole of what is asked about it, so a worktree,
 * whose `.git` is a file, is a clone too.
 */
export const readPrepDir: PrepDirFn = () => {
  const path = dirname(dirname(realpathSync(import.meta.path)));
  return { path, isClone: existsSync(join(path, ".git")) };
};
