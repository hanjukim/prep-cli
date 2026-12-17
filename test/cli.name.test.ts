import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

import { type RunDeps, type RunResult, run as runCli } from "../src/cli.ts";
import type { WhichFn } from "../src/types.ts";

/**
 * The reading subcommand is `chef`, and it is the only one.
 *
 * `doctor` was renamed outright rather than aliased, and `setup` was removed
 * when prep stopped working on a project. Both are refused like any other word,
 * so somebody whose notes hold either learns at once that it is gone.
 *
 * The glossary's `_Avoid_` line is what an alias would have broken, and it can
 * only be kept by the old name failing. So `prep doctor` exiting 2 is a decision
 * under test, not an accident of the sweep that renamed everything else.
 */
const FOUND: WhichFn = (binary) => `/usr/bin/${binary}`;

function run(argv: readonly string[], deps: RunDeps = {}): Promise<RunResult> {
  return runCli(argv, { which: FOUND, check: () => true, ...deps });
}

/** A machine with nothing on it, so a run is decided by its arguments rather than its tools. */
const BARE: RunDeps = { platformName: "darwin", which: () => null };

describe("the subcommand that reads is chef", () => {
  test("chef runs, and reports the machine", async () => {
    const result = await run(["chef"], BARE);
    expect(result.stdout).toContain("prep chef");
    expect(result.exitCode).not.toBe(2);
  });

  test("chef --json prints the report", async () => {
    const result = await run(["chef", "--json"], BARE);
    expect(() => JSON.parse(result.stdout)).not.toThrow();
  });
});

describe.each(["doctor", "setup"])("%s is a word this CLI does not know", (word) => {
  test("it is refused, and named in the refusal", async () => {
    const result = await run([word], BARE);
    expect(result.exitCode).toBe(2);
    expect(result.stdout).toBe("");
    expect(result.stderr).toContain(word);
  });

  test("it is refused the same way any other unknown subcommand is", async () => {
    const refused = await run([word], BARE);
    const other = await run(["install"], BARE);
    expect(refused.stderr.replace(word, "install")).toBe(other.stderr);
  });

  test("a path or a flag after it does not change the refusal", async () => {
    const result = await run([word, "/project", "--json"], BARE);
    expect(result.exitCode).toBe(2);
    expect(result.stdout).toBe("");
    expect(result.stderr).toContain("Usage: prep chef");
  });

  test("the usage text offers no such subcommand", async () => {
    const result = await run(["--help"], BARE);
    expect(result.stdout).toContain("prep chef");
    expect(result.stdout).not.toContain(word);
  });
});

/** The rename is only finished if the old word is gone from what runs. */
describe("nothing that runs still says doctor", () => {
  const sources = ["src", "scripts"].flatMap((directory) =>
    [...new Bun.Glob("**/*.{ts,sh}").scanSync(directory)].map((entry) => `${directory}/${entry}`),
  );

  test("there is something to sweep, so an empty list cannot pass this", () => {
    expect(sources.length).toBeGreaterThan(10);
  });

  // Case-insensitive, because the identifiers are the half most easily missed:
  // a surviving `DoctorReport` is the old word all the same, and a
  // case-sensitive sweep would pass on it.
  test.each(sources)("%s", (path) => {
    expect(readFileSync(path, "utf8")).not.toMatch(/doctor/i);
  });
});

/**
 * The prose the old word is still allowed in, and nowhere else.
 *
 * Two documents name `doctor` on purpose: the glossary entry that says the two
 * words are one thing, and the line in `README.md` that tells somebody whose
 * notes hold the old command why it stopped working. Every other published
 * document either never had the word or has finished with it — the script's own
 * glossary included, which is the one most likely to drift, since it borrows
 * prep's vocabulary rather than defining it (`CONTEXT-MAP.md`).
 */
describe("the old word survives in prose only where it is explained", () => {
  const prose = [...new Bun.Glob("*.md").scanSync(".")].concat("scripts/CONTEXT.md");

  const holding = prose.filter((path) => /doctor/i.test(readFileSync(path, "utf8")));

  test("only the glossary entry and the README line keep it", () => {
    expect(holding.toSorted()).toEqual(["CONTEXT.md", "README.md"]);
  });

  test("and each keeps it while naming the word that replaced it", () => {
    for (const path of holding) {
      expect(readFileSync(path, "utf8")).toInclude("chef");
    }
  });
});

/**
 * A record states what holds today, so it says chef. It may name `doctor` under
 * its Considered Options heading, as the name that was dropped, and nowhere
 * else — its file name included.
 */
describe("a record names doctor only as the name it dropped", () => {
  const records = [...new Bun.Glob("*.md").scanSync("docs/adr")].map(
    (entry) => `docs/adr/${entry}`,
  );

  test("there is something to sweep, so an empty list cannot pass this", () => {
    expect(records.length).toBeGreaterThan(0);
  });

  test.each(records)("%s", (path) => {
    expect(path).not.toMatch(/doctor/i);
    const said = readFileSync(path, "utf8")
      .split(/^(?=## )/m)
      .filter((section) => !section.startsWith("## Considered Options"))
      .flatMap((section) => section.split("\n"))
      .filter((line) => /doctor/i.test(line));
    expect(said).toEqual([]);
  });
});
