import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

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

/** A file's text, or null where there is no file to read: missing, or a directory. */
type ReadFn = (path: string) => string | null;

const readOrNull: ReadFn = (path) => {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return null;
  }
};

const COMMIT = /^[0-9a-f]{40}([0-9a-f]{24})?$/;

/**
 * The commit the clone at `dir` has checked out, read from git's own files
 * rather than by asking git, so chef starts no process for it. null where no
 * commit can be named: no HEAD, a branch with no commit yet, or files this
 * reader does not understand.
 *
 * In a worktree `.git` is a file naming the worktree's own git directory, which
 * holds HEAD, and its `commondir` names the directory the branches live in.
 */
export function readHead(dir: string, read: ReadFn = readOrNull): string | null {
  const pointer = read(join(dir, ".git"))?.match(/^gitdir: (.+)$/m)?.[1];
  const gitDir = pointer ? resolve(dir, pointer.trim()) : join(dir, ".git");
  const common = read(join(gitDir, "commondir"))?.trim();
  const commonDir = common ? resolve(gitDir, common) : gitDir;

  const head = read(join(gitDir, "HEAD"))?.trim();
  if (head === undefined) return null;
  if (COMMIT.test(head)) return head;

  const ref = head.match(/^ref: (\S+)$/)?.[1];
  if (ref === undefined) return null;

  const loose = read(join(commonDir, ref))?.trim();
  if (loose !== undefined) return COMMIT.test(loose) ? loose : null;

  for (const line of (read(join(commonDir, "packed-refs")) ?? "").split("\n")) {
    const [sha, name] = line.split(" ");
    if (name === ref && sha !== undefined && COMMIT.test(sha)) return sha;
  }
  return null;
}
