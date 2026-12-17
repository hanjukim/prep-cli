import { describe, expect, test } from "bun:test";

import { readHead, readUpstream } from "../src/prep-dir.ts";

/**
 * The commit prep's clone has checked out, and the upstream `git pull` would
 * fast-forward it from, read from the files git keeps under `.git` and nothing
 * else. The files arrive as a table of path to contents, so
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

/** A clone on `main` tracking `origin`, with `url` as origin's URL, or as its `url` lines in order. */
function tracking(url: string | readonly string[], config = ""): Record<string, string> {
  return {
    "/p/.git/HEAD": "ref: refs/heads/main\n",
    "/p/.git/refs/heads/main": `${SHA}\n`,
    "/p/.git/config": [
      "[core]",
      "\tbare = false",
      `[remote "origin"]`,
      ...[url].flat().map((line) => `\turl = ${line}`),
      "\tfetch = +refs/heads/*:refs/remotes/origin/*",
      `[branch "main"]`,
      "\tremote = origin",
      "\tmerge = refs/heads/main",
      config,
    ].join("\n"),
  };
}

describe("the upstream git pull fast-forwards from", () => {
  test("a clone on main tracking origin names origin's repository, main and HEAD", () => {
    const read = files(tracking("https://github.com/hanjukim/prep-cli.git"));
    expect(readUpstream("/p", read)).toEqual({
      remote: "origin",
      owner: "hanjukim",
      repo: "prep-cli",
      branch: "main",
      head: SHA,
    });
  });

  test("a worktree's branch and config are read from the common directory", () => {
    const read = files({
      "/w/.git": "gitdir: /r/.git/worktrees/w\n",
      "/r/.git/worktrees/w/HEAD": "ref: refs/heads/topic\n",
      "/r/.git/worktrees/w/commondir": "../..\n",
      "/r/.git/refs/heads/topic": `${SHA}\n`,
      "/r/.git/config": [
        `[remote "origin"]`,
        "\turl = git@github.com:hanjukim/prep-cli.git",
        `[branch "topic"]`,
        "\tremote = origin",
        "\tmerge = refs/heads/topic",
      ].join("\n"),
    });
    expect(readUpstream("/w", read)).toEqual({
      remote: "origin",
      owner: "hanjukim",
      repo: "prep-cli",
      branch: "topic",
      head: SHA,
    });
  });

  test("a fork's owner and repository come from its URL", () => {
    const upstream = readUpstream("/p", files(tracking("https://github.com/someone/prep-fork.git")));
    expect(upstream).toMatchObject({ owner: "someone", repo: "prep-fork" });
  });

  test.each([
    "https://github.com/o/r.git",
    "https://github.com/o/r",
    "https://github.com/o/r/",
    "git@github.com:o/r.git",
    "git@github.com:o/r",
    "ssh://git@github.com/o/r.git",
    "ssh://git@github.com/o/r/",
    "ssh://git@github.com:22/o/r.git",
    "https://user@github.com/o/r.git",
    "https://x-access-token:TOKEN@github.com/o/r",
  ])("%s names o/r", (url) => {
    expect(readUpstream("/p", files(tracking(url)))).toMatchObject({ owner: "o", repo: "r" });
  });

  test("a URL's user and token stay out of what the reader gives", () => {
    const upstream = readUpstream("/p", files(tracking("https://x-access-token:TOKEN@github.com/o/r.git")));
    expect(upstream).toEqual({ remote: "origin", owner: "o", repo: "r", branch: "main", head: SHA });
  });

  test("a branch tracking another remote's branch names that remote and that branch", () => {
    const read = files({
      "/p/.git/HEAD": "ref: refs/heads/stable\n",
      "/p/.git/refs/heads/stable": `${SHA}\n`,
      "/p/.git/config": [
        `[remote "origin"]`,
        "\turl = https://github.com/hanjukim/prep-cli.git",
        `[remote "mirror"]`,
        "\turl = https://github.com/someone/prep-mirror.git",
        `[branch "stable"]`,
        "\tremote = mirror",
        "\tmerge = refs/heads/release",
      ].join("\n"),
    });
    expect(readUpstream("/p", read)).toEqual({
      remote: "mirror",
      owner: "someone",
      repo: "prep-mirror",
      branch: "release",
      head: SHA,
    });
  });

  test("section and key names ignore case and spacing, and a subsection name keeps its own", () => {
    const read = files({
      "/p/.git/HEAD": "ref: refs/heads/Topic\n",
      "/p/.git/refs/heads/Topic": `${SHA}\n`,
      "/p/.git/config": [
        "# a comment",
        `[Remote "origin"]`,
        "URL=https://github.com/o/r.git",
        `[branch "topic"]`,
        "\tremote = elsewhere",
        `  [BRANCH  "Topic"]  `,
        "  Remote  =  origin  ",
        "\tMerge\t=\trefs/heads/Topic",
      ].join("\n"),
    });
    expect(readUpstream("/p", read)).toEqual({ remote: "origin", owner: "o", repo: "r", branch: "Topic", head: SHA });
  });

  test.each([
    ["the first of two URLs, which git fetches from", tracking(["https://github.com/first/r", "https://github.com/second/r"])],
    ["the first even where the second is not on GitHub", tracking(["https://github.com/first/r", "https://gitlab.com/o/r"])],
    [
      "the first even where a later section names the remote again",
      tracking("https://github.com/first/r", `[remote "origin"]\n\turl = https://github.com/later/r`),
    ],
    [
      "the first after an empty url, which clears the URLs before it",
      tracking(["https://github.com/cleared/r", "", "https://github.com/first/r", "https://github.com/second/r"]),
    ],
  ])("a remote with several URLs names %s", (_, table: Record<string, string>) => {
    expect(readUpstream("/p", files(table))).toMatchObject({ owner: "first", repo: "r" });
  });
});

describe("no upstream on GitHub to ask about", () => {
  test.each([
    ["a detached HEAD", { ...tracking("https://github.com/o/r.git"), "/p/.git/HEAD": `${SHA}\n` }],
    [
      "a branch with no upstream",
      { ...tracking("https://github.com/o/r.git"), "/p/.git/HEAD": "ref: refs/heads/topic\n" },
    ],
    ["a branch with no commit yet", { ...tracking("https://github.com/o/r.git"), "/p/.git/refs/heads/main": "" }],
    ["no config", { "/p/.git/HEAD": "ref: refs/heads/main\n", "/p/.git/refs/heads/main": `${SHA}\n` }],
    ["a remote not on GitHub", tracking("https://gitlab.com/o/r.git")],
    ["a first URL not on GitHub, before one that is", tracking(["https://gitlab.com/o/r", "https://github.com/o/r"])],
    ["an empty url after the last URL, which clears them all", tracking(["https://github.com/o/r", ""])],
    ["a GitHub Enterprise host", tracking("https://github.example.com/o/r.git")],
    ["a user on another host", tracking("https://user@gitlab.com/o/r.git")],
    ["a user named like GitHub on another host", tracking("https://github.com@example.com/o/r.git")],
    ["a remote that is a local path", tracking("/srv/git/prep-cli.git")],
    ["a URL with more path than owner and repository", tracking("https://github.com/o/r/tree/main")],
    ["a remote with no URL", tracking("https://github.com/o/r.git", `[branch "main"]\n\tremote = gone`)],
    ["an upstream that is a local branch", tracking("https://github.com/o/r.git", `[branch "main"]\n\tremote = .`)],
    ["a merge that is not a branch", tracking("https://github.com/o/r.git", `[branch "main"]\n\tmerge = v1.0`)],
  ])("%s", (_, table: Record<string, string>) => {
    expect(readUpstream("/p", files(table))).toBeNull();
  });
});
