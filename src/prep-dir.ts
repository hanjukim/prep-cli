import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

import type { PrepDirFn, Upstream } from "./types.ts";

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
 * Where git keeps the clone at `dir`: its own directory, which holds HEAD, and
 * the common one, which holds the branches and the config. In a worktree `.git`
 * is a file naming the worktree's own git directory, and its `commondir` names
 * the common one.
 */
function gitDirs(dir: string, read: ReadFn): { gitDir: string; commonDir: string } {
  const pointer = read(join(dir, ".git"))?.match(/^gitdir: (.+)$/m)?.[1];
  const gitDir = pointer ? resolve(dir, pointer.trim()) : join(dir, ".git");
  const common = read(join(gitDir, "commondir"))?.trim();
  return { gitDir, commonDir: common ? resolve(gitDir, common) : gitDir };
}

/**
 * The commit the clone at `dir` has checked out, read from git's own files
 * rather than by asking git, so chef starts no process for it. null where no
 * commit can be named: no HEAD, a branch with no commit yet, or files this
 * reader does not understand.
 */
export function readHead(dir: string, read: ReadFn = readOrNull): string | null {
  const { gitDir, commonDir } = gitDirs(dir, read);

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

/**
 * The owner and repository in a GitHub remote URL: https or ssh://, either with
 * a user or token and a port, or scp-style. Only the owner and repository are
 * captured, so a token in the URL goes no further than this pattern.
 */
const GITHUB_URL =
  /^(?:(?:https|ssh):\/\/(?:[^@/]*@)?github\.com(?::\d+)?\/|git@github\.com:)([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/i;

/**
 * The branch `git pull` fast-forwards the clone at `dir` from, read like its
 * HEAD from git's own files: the current branch's `branch.<name>.remote` and
 * `branch.<name>.merge` in the config, and that remote's URL. The URL is the
 * remote's first `url`, the one git fetches from, where an empty `url` clears
 * those before it as in git; every other key takes its last value, as with
 * `git config --get`. null where there is no such branch on GitHub to ask
 * about: a detached HEAD, a branch with no upstream or no commit, a remote
 * whose URL names no GitHub repository, or files this reader does not
 * understand.
 */
export function readUpstream(dir: string, read: ReadFn = readOrNull): Upstream | null {
  const { gitDir, commonDir } = gitDirs(dir, read);
  const name = read(join(gitDir, "HEAD"))?.trim().match(/^ref: refs\/heads\/(.+)$/)?.[1];
  const configText = read(join(commonDir, "config"));
  if (name === undefined || configText === null) return null;

  const config = readConfig(configText);
  const remote = config("branch", name, "remote").at(-1);
  const branch = config("branch", name, "merge").at(-1)?.match(/^refs\/heads\/(.+)$/)?.[1];
  if (remote === undefined || branch === undefined) return null;

  const urls = config("remote", remote, "url");
  const repository = urls[urls.lastIndexOf("") + 1]?.match(GITHUB_URL);
  const head = readHead(dir, read);
  if (!repository?.[1] || !repository[2] || head === null) return null;
  return { remote, owner: repository[1], repo: repository[2], branch, head };
}

const SECTION = /^\[([\w.-]+)(?:\s+"((?:[^"\\]|\\.)*)")?\s*\]/;
const ENTRY = /^([a-z][\w-]*)\s*=(.*)$/i;

/**
 * The values a git config file sets, looked up by section, subsection and key,
 * every one in the order the file sets them. Section and key names ignore
 * case and a quoted subsection name keeps it, as in git. A value is the rest of
 * its line, trimmed. Quotes, escapes and comments in a value and includes are
 * not read: a value written with them is taken as it stands, so at worst it
 * names a remote, branch or repository that matches nothing, and chef says
 * nothing.
 */
function readConfig(text: string): (section: string, subsection: string, key: string) => readonly string[] {
  const at = (section: string, subsection: string, key: string) =>
    JSON.stringify([section.toLowerCase(), subsection, key.toLowerCase()]);
  const values = new Map<string, string[]>();
  let section = "";
  let subsection = "";
  for (const line of text.split("\n")) {
    const header = line.trim().match(SECTION);
    if (header) {
      section = header[1] ?? "";
      subsection = (header[2] ?? "").replace(/\\(.)/g, "$1");
      continue;
    }
    const entry = line.trim().match(ENTRY);
    if (entry?.[1] === undefined) continue;
    const key = at(section, subsection, entry[1]);
    values.set(key, [...(values.get(key) ?? []), (entry[2] ?? "").trim()]);
  }
  return (section, subsection, key) => values.get(at(section, subsection, key)) ?? [];
}
