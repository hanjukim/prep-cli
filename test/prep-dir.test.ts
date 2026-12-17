import { describe, expect, test } from "bun:test";

import { readHead } from "../src/prep-dir.ts";

/**
 * The commit prep's clone has checked out, read from the files git keeps under
 * `.git` and nothing else. The files arrive as a table of path to contents, so
 * no test here reads the disk; a path the table lacks reads as no file, which
 * is also what a directory reads as.
 */
function files(table: Record<string, string>) {
  return (path: string) => table[path] ?? null;
}

const SHA = "0a4cca7e5f1c2b3d4e5f60718293a4b5c6d7e8f9";
const OTHER = "1111111111111111111111111111111111111111";

describe("a clone whose .git is a directory", () => {
  test("a branch with a loose ref reads the ref's commit", () => {
    const read = files({
      "/p/.git/HEAD": "ref: refs/heads/main\n",
      "/p/.git/refs/heads/main": `${SHA}\n`,
    });
    expect(readHead("/p", read)).toBe(SHA);
  });

  test("a branch packed into packed-refs reads its line there", () => {
    const read = files({
      "/p/.git/HEAD": "ref: refs/heads/main\n",
      "/p/.git/packed-refs": [
        "# pack-refs with: peeled fully-peeled sorted",
        `${OTHER} refs/heads/old`,
        `${SHA} refs/heads/main`,
        `^${OTHER}`,
        "",
      ].join("\n"),
    });
    expect(readHead("/p", read)).toBe(SHA);
  });

  test("a loose ref wins over a stale packed one", () => {
    const read = files({
      "/p/.git/HEAD": "ref: refs/heads/main\n",
      "/p/.git/refs/heads/main": `${SHA}\n`,
      "/p/.git/packed-refs": `${OTHER} refs/heads/main\n`,
    });
    expect(readHead("/p", read)).toBe(SHA);
  });

  test("a detached HEAD is the commit itself", () => {
    expect(readHead("/p", files({ "/p/.git/HEAD": `${SHA}\n` }))).toBe(SHA);
  });
});

describe("a worktree, whose .git is a file", () => {
  test("HEAD is the worktree's, and the branch is read from the common directory", () => {
    const read = files({
      "/w/.git": "gitdir: /r/.git/worktrees/w\n",
      "/r/.git/worktrees/w/HEAD": "ref: refs/heads/topic\n",
      "/r/.git/worktrees/w/commondir": "../..\n",
      "/r/.git/refs/heads/topic": `${SHA}\n`,
    });
    expect(readHead("/w", read)).toBe(SHA);
  });

  test("a relative gitdir is read from the worktree", () => {
    const read = files({
      "/r/sub/.git": "gitdir: ../.git/modules/sub\n",
      "/r/.git/modules/sub/HEAD": `${SHA}\n`,
    });
    expect(readHead("/r/sub", read)).toBe(SHA);
  });
});

describe("no commit to name", () => {
  test.each([
    ["no HEAD", {}],
    ["a branch with no commit yet", { "/p/.git/HEAD": "ref: refs/heads/main\n" }],
    ["a HEAD that is neither a ref nor a commit", { "/p/.git/HEAD": "garbage\n" }],
    [
      "a ref file that holds no commit",
      { "/p/.git/HEAD": "ref: refs/heads/main\n", "/p/.git/refs/heads/main": "nope\n" },
    ],
  ])("%s", (_, table: Record<string, string>) => {
    expect(readHead("/p", files(table))).toBeNull();
  });
});
