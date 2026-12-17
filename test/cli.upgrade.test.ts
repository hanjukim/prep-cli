import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

import { type RunDeps, type RunResult, run } from "../src/cli.ts";

/**
 * `prep upgrade` runs, in prep's own clone, the commands the bootstrap script's
 * prep step runs. Where prep lives and how a command is run are handed in, the
 * way `which` is, so no test here starts git or bun or reads the clone.
 */
type Ran = { command: string; cwd: string };

/**
 * A prep at `path`, whose commands exit 0 unless `exits` names them. `ran`
 * records each command as typed, with the directory it ran in.
 */
function prepAt(path: string, options: { isClone?: boolean; exits?: Record<string, number> } = {}) {
  const ran: Ran[] = [];
  let asked = 0;
  const deps: RunDeps = {
    prepDir: () => ({ path, isClone: options.isClone ?? true }),
    runCommand: async (argv, cwd) => {
      const command = argv.join(" ");
      ran.push({ command, cwd });
      return options.exits?.[command] ?? 0;
    },
    compare: async () => {
      asked += 1;
      return { status: "behind", behindBy: 3, upstream: "origin/main" };
    },
  };
  return { deps, ran, asked: () => asked };
}

const UPDATE = ["git pull --ff-only", "bun install --frozen-lockfile", "bun link"];

function refusedWithUsage(result: RunResult) {
  expect(result.exitCode).toBe(2);
  expect(result.stdout).toBe("");
  expect(result.stderr).toContain("Usage:");
}

describe("in a clone", () => {
  test("runs the update commands in order, in the clone", async () => {
    const prep = prepAt("/opt/prep-cli");
    await run(["upgrade"], prep.deps);
    expect(prep.ran).toEqual(UPDATE.map((command) => ({ command, cwd: "/opt/prep-cli" })));
  });

  test("names prep chef as the next action and exits 0", async () => {
    const result = await run(["upgrade"], prepAt("/opt/prep-cli").deps);
    expect(result.exitCode).toBe(0);
    expect(result.stderr).toBe("");
    expect(result.stdout).toMatchSnapshot();
  });

  test("asks GitHub nothing", async () => {
    const prep = prepAt("/opt/prep-cli");
    await run(["upgrade"], prep.deps);
    expect(prep.asked()).toBe(0);
  });
});

describe.each(UPDATE)("when %s fails", (failing) => {
  const after = UPDATE.slice(UPDATE.indexOf(failing) + 1);

  test("nothing after it runs", async () => {
    const prep = prepAt("/opt/prep-cli", { exits: { [failing]: 1 } });
    await run(["upgrade"], prep.deps);
    const commands = prep.ran.map((entry) => entry.command);
    expect(commands.at(-1)).toBe(failing);
    for (const command of after) expect(commands).not.toContain(command);
  });

  test("it is named on stderr, and upgrade exits 2", async () => {
    const result = await run(["upgrade"], prepAt("/opt/prep-cli", { exits: { [failing]: 128 } }).deps);
    expect(result.exitCode).toBe(2);
    expect(result.stdout).toBe("");
    expect(result.stderr).toContain(failing);
  });
});

test("a failed command is named in the wording the snapshot holds", async () => {
  const result = await run(
    ["upgrade"],
    prepAt("/opt/prep-cli", { exits: { "bun install --frozen-lockfile": 1 } }).deps,
  );
  expect(result.stderr).toMatchSnapshot();
});

describe("outside a clone", () => {
  test("runs nothing and exits 2", async () => {
    const prep = prepAt("/opt/prep-cli", { isClone: false });
    const result = await run(["upgrade"], prep.deps);
    expect(prep.ran).toEqual([]);
    expect(result.exitCode).toBe(2);
    expect(result.stdout).toBe("");
    expect(result.stderr).toMatchSnapshot();
  });

  test("points at the README's one-liner, which installs prep as a clone", async () => {
    const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
    const oneLiner = readme.match(/^curl .*bootstrap\.sh \| bash$/m)?.[0];
    expect(oneLiner).toBeDefined();
    const result = await run(["upgrade"], prepAt("/opt/prep-cli", { isClone: false }).deps);
    expect(result.stderr).toContain(oneLiner!);
  });
});

describe("arguments", () => {
  test("--json is refused with the usage text, and nothing runs", async () => {
    const prep = prepAt("/opt/prep-cli");
    refusedWithUsage(await run(["upgrade", "--json"], prep.deps));
    expect(prep.ran).toEqual([]);
  });

  test("an operand is refused with the usage text, and nothing runs", async () => {
    const prep = prepAt("/opt/prep-cli");
    const result = await run(["upgrade", "somewhere"], prep.deps);
    refusedWithUsage(result);
    expect(result.stderr).toContain("somewhere");
    expect(prep.ran).toEqual([]);
  });

  test("--help names upgrade", async () => {
    expect((await run(["--help"])).stdout).toContain("prep upgrade");
  });
});

/**
 * Every command the bootstrap script's prep step runs in `$PREP_DIR`, in script
 * order, as typed in the clone: git's with `-C "$PREP_DIR"`, and each command
 * of the subshell that changes into it. The clone, the existence check and the
 * echo run elsewhere or run nothing, so no pattern here reads them.
 */
function commandsInPrepDir(prepStep: string): string[] {
  return prepStep.split("\n").flatMap((line) => {
    const git = line.match(/^\s*git -C "\$PREP_DIR" (.+)$/);
    if (git) return [`git ${git[1]}`];
    const subshell = line.match(/^\s*\(cd "\$PREP_DIR" && (.+)\)$/);
    if (subshell) return subshell[1]!.split(" && ");
    return [];
  });
}

// The day one side gains, loses or reorders a command and the other does not,
// a person who updates with upgrade gets a different prep from one who re-runs
// the one-liner.
describe("the commands the bootstrap script's prep step runs in $PREP_DIR", () => {
  const script = readFileSync(new URL("../scripts/bootstrap.sh", import.meta.url), "utf8");
  const prepStep = script.match(/^# \d+\. prep$[\s\S]*?^# \d+\./m)?.[0] ?? "";

  test("are the ones upgrade runs in the clone, in the same order", async () => {
    const prep = prepAt("/opt/prep-cli");
    await run(["upgrade"], prep.deps);
    expect(prepStep).not.toBe("");
    expect(prep.ran.map((entry) => entry.command)).toEqual(commandsInPrepDir(prepStep));
  });
});
