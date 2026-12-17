import { describe, expect, test } from "bun:test";

import { type RunDeps, type RunResult, run as runCli } from "../src/cli.ts";
import type { CompareFn, WhichFn } from "../src/types.ts";

/** prep's clone is main's own commit. */
const CURRENT: CompareFn = async () => ({ status: "identical" });

/** Only the two extremes, all found and none found, so a growing registry cannot shake these. */
const FOUND_ALL: WhichFn = (binary) => `/usr/bin/${binary}`;
const FOUND_NONE: WhichFn = () => null;

function run(argv: readonly string[], deps: RunDeps = {}): Promise<RunResult> {
  // The check fake answers yes to everything, so chef's pass half is a
  // constant here and no test starts a real process. The clone is its
  // upstream's own commit, so no update notice is asked of GitHub or added to
  // stderr.
  return runCli(argv, { which: FOUND_ALL, check: () => true, compare: CURRENT, ...deps });
}

type Payload = {
  platform: string;
  results: { id: string; status: string; binary: string | null; path: string | null }[];
  pass: { id: string; status: string; checks: string[]; guidance: unknown }[];
};

async function json(argv: readonly string[], platformName: string, which: WhichFn) {
  const result = await run(argv, { platformName, which });
  return { result, payload: result.stdout ? (JSON.parse(result.stdout) as Payload) : null };
}

describe("--json exit codes", () => {
  test("no gaps is 0", async () => {
    const { result } = await json(["chef", "--json"], "darwin", FOUND_ALL);
    expect(result.exitCode).toBe(0);
    expect(result.stderr).toBe("");
  });

  test("gaps found is 1", async () => {
    const { result } = await json(["chef", "--json"], "darwin", FOUND_NONE);
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toBe("");
  });

  test("an unsupported OS is 2 with empty stdout", async () => {
    const result = await run(["chef", "--json"], { platformName: "win32", which: FOUND_NONE });
    expect(result.exitCode).toBe(2);
    expect(result.stdout).toBe("");
    expect(result.stderr).toContain("WSL");
  });

  test("exit codes match the human output", async () => {
    for (const [platformName, which] of [
      ["darwin", FOUND_ALL],
      ["darwin", FOUND_NONE],
      ["linux", FOUND_ALL],
      ["linux", FOUND_NONE],
      ["win32", FOUND_NONE],
    ] as const) {
      const human = await run(["chef"], { platformName, which });
      const machine = await run(["chef", "--json"], { platformName, which });
      expect(machine.exitCode).toBe(human.exitCode);
    }
  });
});

describe("--json output", () => {
  test("stdout parses whole as JSON", async () => {
    const { payload } = await json(["chef", "--json"], "linux", FOUND_ALL);
    expect(payload?.platform).toBe("linux");
    expect(payload?.results.length).toBeGreaterThan(0);
  });

  test("the harnesses are reported alongside the standard tools", async () => {
    const { payload } = await json(["chef", "--json"], "linux", FOUND_ALL);
    const ids = payload?.results.map((result) => result.id);
    expect(ids).toContain("claude-code");
    expect(ids).toContain("codex");
  });

  test("the detected platform is carried through", async () => {
    expect((await json(["chef", "--json"], "darwin", FOUND_NONE)).payload?.platform).toBe("darwin");
    expect((await json(["chef", "--json"], "linux", FOUND_NONE)).payload?.platform).toBe("linux");
  });

  test("no human symbols or summary wording leak in", async () => {
    const { result } = await json(["chef", "--json"], "darwin", FOUND_NONE);
    for (const noise of ["✓", "✗", "⚠", "prep chef ·", "Installed", "prep does not install"]) {
      expect(result.stdout).not.toContain(noise);
    }
  });

  test("flag order does not matter", async () => {
    const after = await run(["chef", "--json"], { platformName: "darwin", which: FOUND_ALL });
    const before = await run(["--json", "chef"], { platformName: "darwin", which: FOUND_ALL });
    expect(before).toEqual(after);
  });

  test("same input gives same output and same exit code", async () => {
    const deps = { platformName: "linux", which: FOUND_ALL };
    expect(await run(["chef", "--json"], deps)).toEqual(await run(["chef", "--json"], deps));
  });
});

describe("--json carries the machine alone", () => {
  test("the top level is platform, results and pass — no root, no handoff", async () => {
    for (const which of [FOUND_ALL, FOUND_NONE]) {
      const { payload } = await json(["chef", "--json"], "darwin", which);
      expect(Object.keys(payload!)).toEqual(["platform", "results", "pass"]);
    }
  });
});

describe("--json pass", () => {
  test("carries the pass items for the harnesses this machine holds", async () => {
    const { payload } = await json(["chef", "--json"], "darwin", FOUND_ALL);
    expect(payload?.pass.map((item) => item.id)).toEqual([
      "github-login",
      "git-identity",
      "claude-login",
      "codex-login",
    ]);
    expect(payload?.pass.every((item) => item.status === "ready")).toBe(true);
  });

  test("with no harness, only the two ungated rows arrive", async () => {
    const { payload } = await json(["chef", "--json"], "darwin", FOUND_NONE);
    expect(payload?.pass.map((item) => item.id)).toEqual(["github-login", "git-identity"]);
  });

  test("an unanswered check comes through as unknown, with its command", async () => {
    const result = await run(["chef", "--json"], {
      platformName: "darwin",
      which: FOUND_ALL,
      check: () => null,
    });
    const payload = JSON.parse(result.stdout) as Payload;
    expect(payload.pass.every((item) => item.status === "unknown")).toBe(true);
    expect(payload.pass[0]?.checks).toEqual(["gh auth status"]);
  });

  test("pass items never move the exit code, in either direction", async () => {
    const missing = await run(["chef", "--json"], {
      platformName: "darwin",
      which: FOUND_ALL,
      check: () => false,
    });
    expect(missing.exitCode).toBe(0);
  });

  test("no account identifier can appear — the entry is status and commands only", async () => {
    const { payload } = await json(["chef", "--json"], "darwin", FOUND_ALL);
    for (const item of payload!.pass) {
      expect(Object.keys(item)).toEqual(["id", "status", "checks", "guidance"]);
    }
  });
});

describe("the human path is untouched", () => {
  test("without --json the human output appears", async () => {
    const result = await run(["chef"], { platformName: "darwin", which: FOUND_NONE });
    expect(result.stdout).toContain("prep chef · darwin");
    expect(() => JSON.parse(result.stdout)).toThrow();
  });
});

describe("unknown flags", () => {
  test("gives exit code 2 and the usage text", async () => {
    const result = await run(["chef", "--verbose"], { platformName: "darwin", which: FOUND_ALL });
    expect(result.exitCode).toBe(2);
    expect(result.stdout).toBe("");
    expect(result.stderr).toContain("--verbose");
    expect(result.stderr).toContain("prep chef");
  });

  test("short flags are blocked too", async () => {
    const result = await run(["chef", "-j"], { platformName: "darwin", which: FOUND_ALL });
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain("-j");
  });

  test("--help wins over --json", async () => {
    const result = await run(["chef", "--json", "--help"], { platformName: "darwin", which: FOUND_ALL });
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("prep chef");
  });
});
