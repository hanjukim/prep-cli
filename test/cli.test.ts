import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

import { type RunDeps, type RunResult, run as runCli } from "../src/cli.ts";
import type { CompareFn, WhichFn } from "../src/types.ts";

/** prep's clone is main's own commit. */
const CURRENT: CompareFn = async () => ({ status: "identical" });

function run(argv: readonly string[], deps: RunDeps = {}): Promise<RunResult> {
  // The check fake answers yes to everything, so chef's pass half is a
  // constant here and no test starts a real process. The clone is its
  // upstream's own commit, so no update notice is asked of GitHub or added to
  // stderr.
  return runCli(argv, { which: () => null, check: () => true, compare: CURRENT, ...deps });
}

function fakeWhich(found: Record<string, string>): WhichFn {
  return (binary) => found[binary] ?? null;
}


/** A Mac with every standard tool. fd and bat keep their macOS names. */
const STANDARD_DARWIN = {
  git: "/usr/bin/git",
  rg: "/opt/homebrew/bin/rg",
  fd: "/opt/homebrew/bin/fd",
  zoxide: "/opt/homebrew/bin/zoxide",
  gh: "/opt/homebrew/bin/gh",
  bat: "/opt/homebrew/bin/bat",
  eza: "/opt/homebrew/bin/eza",
  fzf: "/opt/homebrew/bin/fzf",
  jq: "/opt/homebrew/bin/jq",
  make: "/usr/bin/make",
};

/** Linux with the same set installed. fd is found as fdfind, bat as batcat. */
const STANDARD_LINUX = {
  git: "/usr/bin/git",
  rg: "/usr/bin/rg",
  fdfind: "/usr/bin/fdfind",
  zoxide: "/usr/bin/zoxide",
  gh: "/usr/bin/gh",
  batcat: "/usr/bin/batcat",
  eza: "/usr/bin/eza",
  fzf: "/usr/bin/fzf",
  jq: "/usr/bin/jq",
  make: "/usr/bin/make",
};

/** Both supported harnesses. Neither one's name differs by platform. */
const HARNESSES = { claude: "/usr/local/bin/claude", codex: "/usr/local/bin/codex" };

const ALL_PRESENT_DARWIN = { brew: "/opt/homebrew/bin/brew", ...STANDARD_DARWIN, ...HARNESSES };
const ALL_PRESENT_LINUX = { apt: "/usr/bin/apt", ...STANDARD_LINUX, ...HARNESSES };

describe("exit codes", () => {
  test("no gaps is 0", async () => {
    const result = await run(["chef"], {
      platformName: "darwin",
      which: fakeWhich(ALL_PRESENT_DARWIN),
    });
    expect(result.exitCode).toBe(0);
    expect(result.stderr).toBe("");
  });

  test("gaps found is 1", async () => {
    const result = await run(["chef"], {
      platformName: "darwin",
      which: fakeWhich({ brew: "/opt/homebrew/bin/brew" }),
    });
    expect(result.exitCode).toBe(1);
  });

  test("a missing prerequisite alone is 1", async () => {
    const result = await run(["chef"], {
      platformName: "darwin",
      which: fakeWhich({ ...STANDARD_DARWIN, ...HARNESSES }),
    });
    expect(result.exitCode).toBe(1);
  });

  test("an unsupported OS is 2", async () => {
    const result = await run(["chef"], { platformName: "win32", which: fakeWhich({}) });
    expect(result.exitCode).toBe(2);
    expect(result.stdout).toBe("");
    expect(result.stderr).toContain("WSL");
  });

  test("an unknown subcommand is 2", async () => {
    const result = await run(["install"], { platformName: "darwin", which: fakeWhich({}) });
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain("install");
  });

  test("no subcommand gives 2 and the usage text", async () => {
    const result = await run([], { platformName: "darwin", which: fakeWhich({}) });
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain("prep chef");
  });

  test("--help is 0", async () => {
    const result = await run(["--help"], { platformName: "darwin", which: fakeWhich({}) });
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("prep chef");
  });
});

describe("per-platform guidance", () => {
  test("macOS shows brew commands", async () => {
    const result = await run(["chef"], {
      platformName: "darwin",
      which: fakeWhich({ brew: "/opt/homebrew/bin/brew", git: "/usr/bin/git" }),
    });
    expect(result.stdout).toContain("brew install ripgrep");
    expect(result.stdout).not.toContain("apt install");
  });

  test("Linux shows apt commands", async () => {
    const result = await run(["chef"], {
      platformName: "linux",
      which: fakeWhich({ apt: "/usr/bin/apt", git: "/usr/bin/git" }),
    });
    expect(result.stdout).toContain("sudo apt install -y ripgrep");
    expect(result.stdout).not.toContain("brew install");
  });

  test("on Linux, fdfind alone does not count fd as installed", async () => {
    const result = await run(["chef"], {
      platformName: "linux",
      which: fakeWhich({ apt: "/usr/bin/apt", fdfind: "/usr/bin/fdfind" }),
    });
    expect(result.stdout).not.toContain("✓ fd");
    expect(result.stdout).toContain("sudo apt install -y fd-find");
  });

  test("on Linux, fd on PATH is the whole of what fd needs", async () => {
    const result = await run(["chef"], {
      platformName: "linux",
      which: fakeWhich({ apt: "/usr/bin/apt", fd: "/home/me/.local/bin/fd" }),
    });
    expect(result.stdout).toContain("✓ fd");
    expect(result.stdout).not.toContain("fd-find");
  });

  test("on macOS, fdfind does not fill fd", async () => {
    const result = await run(["chef"], {
      platformName: "darwin",
      which: fakeWhich({ brew: "/opt/homebrew/bin/brew", fdfind: "/usr/bin/fdfind" }),
    });
    expect(result.stdout).toContain("brew install fd");
  });
});

describe("idempotence", () => {
  test("same input gives same output and same exit code", async () => {
    const deps = { platformName: "linux", which: fakeWhich(ALL_PRESENT_LINUX) };
    const first = await run(["chef"], deps);
    const second = await run(["chef"], deps);
    expect(second).toEqual(first);
  });
});

describe("chef changes nothing", () => {
  const HALF_DARWIN = { brew: "/opt/homebrew/bin/brew", ...STANDARD_DARWIN };

  test("the report never claims to have closed a gap", async () => {
    const result = await run(["chef"], {
      platformName: "darwin",
      which: fakeWhich(HALF_DARWIN),
    });
    expect(result.stdout).not.toContain("Installed claude-code");
    expect(result.stdout).not.toContain("(declined)");
    expect(result.stdout).toContain("Run the commands above yourself");
  });

  test("a missing harness stays a gap, so the run ends at 1", async () => {
    const result = await run(["chef"], {
      platformName: "darwin",
      which: fakeWhich(HALF_DARWIN),
    });
    expect(result.stdout).toContain("claude-code");
    expect(result.exitCode).toBe(1);
  });

  test("Linux reports the same way", async () => {
    const result = await run(["chef"], {
      platformName: "linux",
      which: fakeWhich({ apt: "/usr/bin/apt", ...STANDARD_LINUX }),
    });
    expect(result.exitCode).toBe(1);
  });
});

describe("the pass items", () => {
  /** Everything installed, so the pass section is the only variable. */
  const EQUIPPED = { platformName: "darwin", which: fakeWhich(ALL_PRESENT_DARWIN) };

  test("all four are reported when both harnesses are here", async () => {
    const result = await run(["chef"], EQUIPPED);
    for (const name of ["GitHub login", "git identity", "Claude Code login", "Codex login"]) {
      expect(result.stdout).toContain(name);
    }
  });

  test("a harness that is not installed is not asked about", async () => {
    const { codex, ...withoutCodex } = ALL_PRESENT_DARWIN;
    const asked: string[] = [];
    const result = await run(["chef"], {
      platformName: "darwin",
      which: fakeWhich(withoutCodex),
      check: (argv) => {
        asked.push(argv.join(" "));
        return true;
      },
    });
    expect(result.stdout).not.toContain("Codex login");
    expect(asked.some((command) => command.startsWith("codex"))).toBe(false);
  });

  test("a missing pass item shows the command that closes it", async () => {
    const result = await run(["chef"], { ...EQUIPPED, check: () => false });
    expect(result.stdout).toContain("gh auth login");
    expect(result.stdout).toContain("git config --global user.name");
  });

  test("a check that gives no answer reads unknown and names its own command", async () => {
    const result = await run(["chef"], { ...EQUIPPED, check: () => null });
    expect(result.stdout).toContain("unknown");
    expect(result.stdout).toContain("gh auth status");
    expect(result.stdout).toContain("git config --get user.name");
  });

  test("under --json, a slow check shows no progress even with a terminal watching", async () => {
    const writes: string[] = [];
    const result = await run(["chef", "--json"], {
      ...EQUIPPED,
      check: () => new Promise((resolve) => setTimeout(() => resolve(true), 450)),
      progress: (text) => writes.push(text),
    });
    expect(writes).toEqual([]);
    expect(result.exitCode).toBe(0);
  });

  test("with a terminal watching, a slow check names itself and clears the line", async () => {
    const writes: string[] = [];
    await run(["chef"], {
      ...EQUIPPED,
      check: () => new Promise((resolve) => setTimeout(() => resolve(true), 450)),
      progress: (text) => writes.push(text),
    });
    expect(writes.some((text) => text.includes("gh auth status"))).toBe(true);
  });

  test("pass items never change the exit code", async () => {
    // Every account missing on a fully equipped machine is still 0: an account
    // nobody has opened is a legitimate state, not a broken machine.
    expect((await run(["chef"], { ...EQUIPPED, check: () => false })).exitCode).toBe(0);
    expect((await run(["chef"], { ...EQUIPPED, check: () => null })).exitCode).toBe(0);
    // And a ready pass buys nothing back: gaps still make it 1.
    const gappy = { platformName: "darwin", which: fakeWhich({ brew: "/opt/homebrew/bin/brew" }) };
    expect((await run(["chef"], { ...gappy, check: () => true })).exitCode).toBe(1);
  });
});

describe("chef reads the machine alone", () => {
  const EQUIPPED = { platformName: "darwin", which: fakeWhich(ALL_PRESENT_DARWIN) };

  test("a path is refused with the usage text, the way an unknown subcommand is", async () => {
    for (const argv of [["chef", "."], ["chef", "/project"], ["chef", "--json", "/project"]]) {
      const result = await run(argv, EQUIPPED);
      expect(result.exitCode).toBe(2);
      expect(result.stdout).toBe("");
      expect(result.stderr).toContain(argv.at(-1)!);
      expect(result.stderr).toContain("Usage: prep chef");
    }
  });

  test("the report names no directory and carries no project row", async () => {
    const result = await run(["chef"], EQUIPPED);
    expect(result.stdout.split("\n")[0]).toBe("prep chef · darwin");
    expect(result.stdout).not.toContain("git repository");
    expect(result.stdout).not.toContain("Handoff");
    expect(result.stdout).toContain("Pass (4)");
  });

  test("the pass checks and upgrade's commands are the only processes any source file starts", () => {
    // pass.ts asks the fixed read-only questions that answer the **pass** items,
    // and upgrade-runner.ts runs the commands that update prep's own clone. A
    // third file spawning is a boundary broken, not a feature added.
    const started: string[] = [];
    for (const relative of new Bun.Glob("**/*.ts").scanSync("src")) {
      const source = readFileSync(`src/${relative}`, "utf8");
      if (/Bun\.spawn|child_process|execSync/.test(source)) started.push(relative);
    }
    expect(started.toSorted()).toEqual(["pass.ts", "upgrade-runner.ts"]);
  });
});

describe("argument parsing", () => {
  test("--dry-run is refused like any other unknown flag", async () => {
    const result = await run(["chef", "--dry-run"], { platformName: "darwin" });
    expect(result.exitCode).toBe(2);
    expect(result.stderr).toContain("Unknown flag: --dry-run");
  });

  test("--help names no path", async () => {
    const usage = (await run(["--help"])).stdout;
    expect(usage).toContain("prep chef");
    expect(usage).not.toContain("[path]");
  });
});
