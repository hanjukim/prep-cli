import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

import { type RunDeps, run } from "../src/cli.ts";

/**
 * `prep upgrade` prints the lines that update prep's own clone and runs none of
 * them. Where prep runs from is handed in, the way `which` is, so these tests
 * read nothing but the two published files they hold the output to.
 */
function at(path: string, isClone = true): RunDeps {
  return { prepDir: () => ({ path, isClone }) };
}

/** The printed lines that update prep, as a person would paste them. */
function updateLines(stdout: string): string[] {
  return stdout
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("git ") || line.startsWith("(cd "));
}

describe("in a clone", () => {
  test("prints the update lines and exits 0", async () => {
    const result = await run(["upgrade"], at("/opt/prep-cli"));
    expect(result.exitCode).toBe(0);
    expect(result.stderr).toBe("");
    expect(result.stdout).toMatchSnapshot();
  });

  test("a plain path is printed bare", async () => {
    const result = await run(["upgrade"], at("/home/me/.prep-cli"));
    expect(updateLines(result.stdout)).toEqual([
      "git -C /home/me/.prep-cli pull --ff-only",
      "(cd /home/me/.prep-cli && bun install --frozen-lockfile && bun link)",
    ]);
  });

  // A space would split the word, `$` would expand, and `'` would end a quote
  // that is not escaped, so each must reach the shell as the path's own text.
  test("a path a shell would read differently is single-quoted", async () => {
    const result = await run(["upgrade"], at("/x/it's a $clone"));
    expect(updateLines(result.stdout)).toEqual([
      "git -C '/x/it'\\''s a $clone' pull --ff-only",
      "(cd '/x/it'\\''s a $clone' && bun install --frozen-lockfile && bun link)",
    ]);
  });
});

describe("outside a clone", () => {
  test("hands over no lines and exits 2", async () => {
    const result = await run(["upgrade"], at("/opt/prep-cli", false));
    expect(result.exitCode).toBe(2);
    expect(result.stdout).toBe("");
    expect(result.stderr).toMatchSnapshot();
  });

  test("points at the README's one-liner, which installs prep as a clone", async () => {
    const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
    const oneLiner = readme.match(/^curl .*bootstrap\.sh \| bash$/m)?.[0];
    expect(oneLiner).toBeDefined();
    const result = await run(["upgrade"], at("/opt/prep-cli", false));
    expect(result.stderr).toContain(oneLiner!);
  });
});

describe("arguments", () => {
  test("--json is refused with the usage text", async () => {
    const result = await run(["upgrade", "--json"], at("/opt/prep-cli"));
    expect(result.exitCode).toBe(2);
    expect(result.stdout).toBe("");
    expect(result.stderr).toContain("Usage:");
  });

  test("an operand is refused with the usage text", async () => {
    const result = await run(["upgrade", "somewhere"], at("/opt/prep-cli"));
    expect(result.exitCode).toBe(2);
    expect(result.stdout).toBe("");
    expect(result.stderr).toContain("somewhere");
    expect(result.stderr).toContain("Usage:");
  });

  test("--help names upgrade", async () => {
    expect((await run(["--help"])).stdout).toContain("prep upgrade");
  });
});

// The bootstrap script's prep step runs these same two lines. The day one of
// them changes and the other does not, a person who updates with upgrade gets a
// different prep from one who re-runs the one-liner.
describe("the lines the bootstrap script's prep step runs", () => {
  const script = readFileSync(new URL("../scripts/bootstrap.sh", import.meta.url), "utf8");
  const prepStep = script.match(/^# \d+\. prep$[\s\S]*?^# \d+\./m)?.[0] ?? "";

  test("are the ones upgrade prints, with the clone as $PREP_DIR", async () => {
    const lines = updateLines((await run(["upgrade"], at("/opt/prep-cli"))).stdout);
    expect(lines).toHaveLength(2);
    expect(prepStep).not.toBe("");
    for (const line of lines) {
      expect(prepStep).toContain(line.replaceAll("/opt/prep-cli", '"$PREP_DIR"'));
    }
  });
});
