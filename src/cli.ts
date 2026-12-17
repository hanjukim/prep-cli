#!/usr/bin/env bun

import { runPass, spawnCheck, withProgress } from "./pass.ts";
import { UnsupportedPlatformError, detectPlatform } from "./platform.ts";
import { readPrepDir } from "./prep-dir.ts";
import { bunWhich, checkAll } from "./probe.ts";
import { all, passItems } from "./registry.ts";
import { renderHuman } from "./report/human.ts";
import { renderJson } from "./report/json.ts";
import { INDENT } from "./report/layout.ts";
import type { CheckFn, PrepDir, PrepDirFn, WhichFn } from "./types.ts";

export type RunDeps = {
  /** A platform string used instead of detection. Lets tests cover macOS and Linux without either machine. */
  platformName?: string;
  /** How the machine is read. chef checks every tool through it. */
  which?: WhichFn;
  /**
   * How chef asks the fixed read-only pass checks. Tests
   * replace it the way they replace `which`, so no test starts a real process.
   */
  check?: CheckFn;
  /**
   * Where a slow pass check names itself. Handed in only when a stream is a
   * terminal, so `run` itself never reads process state.
   */
  progress?: (text: string) => void;
  /**
   * How upgrade finds the directory prep runs from, the one that holds the real
   * `src/`. Tests replace it the way they replace `which`, so no test reads the
   * file system.
   */
  prepDir?: PrepDirFn;
};

export type RunResult = { stdout: string; stderr: string; exitCode: number };

/**
 * Exit codes. 1 is the ordinary observation chef reports — gaps — and stays
 * apart from a tool failure.
 */
const EXIT_OK = 0;
const EXIT_OBSERVED = 1;
const EXIT_ERROR = 2;

const USAGE = [
  "Usage: prep chef [--json]",
  "       prep upgrade",
  "",
  "  chef      Check this machine for the prerequisite package manager, the standard tools, and",
  "            the agent CLIs. Every gap is reported with what closes it; prep installs nothing.",
  "            It also asks a few fixed read-only questions — GitHub login, git identity, and a",
  "            login per installed agent CLI — and reports what only you can close.",
  "",
  "  upgrade   Print the lines that update prep's own clone. prep runs none of them.",
  "",
  "  --json    Print chef's report as is, instead of the human wording.",
  "",
  "Exit codes: 0  chef found no gaps · upgrade printed its lines",
  "            1  chef found gaps",
  "            2  tool error · upgrade found no clone",
].join("\n");

function usage(): RunResult {
  return { stdout: USAGE + "\n", stderr: "", exitCode: EXIT_OK };
}

function fail(reason: string): RunResult {
  return { stdout: "", stderr: `${reason}\n\n${USAGE}\n`, exitCode: EXIT_ERROR };
}

/** Parses arguments and decides the exit code. Touches no process state, so it tests as is. */
export async function run(argv: readonly string[], deps: RunDeps = {}): Promise<RunResult> {
  const commands: string[] = [];
  let json = false;
  let help = false;

  // Separate flags from subcommands. No order is enforced, so --json may sit anywhere.
  for (const arg of argv) {
    if (arg === "--json") {
      json = true;
    } else if (arg === "--help" || arg === "-h") {
      help = true;
    } else if (arg.startsWith("-")) {
      // Silently ignoring an unknown flag makes a typo look like success.
      return fail(`Unknown flag: ${arg}`);
    } else {
      commands.push(arg);
    }
  }

  const [command, ...operands] = commands;

  if (help || command === "help") return usage();

  if (command === undefined) return fail("A subcommand is required.");

  if (command === "upgrade") {
    if (operands.length > 0) return fail(`upgrade takes no operand: ${operands.join(" ")}`);
    if (json) return fail("upgrade takes no --json.");
    return upgrade((deps.prepDir ?? readPrepDir)());
  }

  if (command !== "chef") return fail(`Unknown subcommand: ${command}`);

  // chef reads the machine alone. Accepting a path would read as a project
  // having been looked at.
  if (operands.length > 0) return fail(`chef takes no path: ${operands.join(" ")}`);

  return chef(deps, json);
}

async function chef(deps: RunDeps, json: boolean): Promise<RunResult> {
  let platform;
  try {
    platform = detectPlatform(deps.platformName ?? process.platform);
  } catch (error) {
    if (error instanceof UnsupportedPlatformError) {
      // Even under --json, errors go to stderr as plain text. Keeping the shape on
      // stdout to the single { platform, results, pass } spares consumers from branching.
      // The failure already shows up as exit code 2.
      return { stdout: "", stderr: `${error.message}\n`, exitCode: EXIT_ERROR };
    }
    throw error;
  }

  const specs = all();
  const which = deps.which ?? bunWhich;
  // A read on every path, and beyond the PATH reads only the fixed pass checks
  // below. chef asks no question, so there is no interactive branch: a run
  // reading from a pipe and a run at a terminal do the same work.
  const results = checkAll(specs, platform, which);

  // The pass rows for a harness are asked only where the harness is, read off
  // the check that just ran rather than a second walk over PATH.
  const installedHarnesses = new Set(
    results.filter((result) => result.status === "installed").map((result) => result.id),
  );

  // Progress only where somebody is watching — `progress` arrives only then —
  // and never under --json, which the bootstrap script reads through a pipe.
  const check = deps.check ?? spawnCheck;
  const ask = !json && deps.progress ? withProgress(check, deps.progress) : check;
  const pass = await runPass(passItems(), installedHarnesses, ask);

  const stdout = json
    ? renderJson({ platform, results, pass })
    : renderHuman({ platform, specs, results, passSpecs: passItems(), pass });

  // Gaps alone decide the code. A pass item is a legitimate state that can last
  // for years — an account nobody opened is not a broken machine.
  const hasGaps = results.some((result) => result.status === "missing");

  return { stdout, stderr: "", exitCode: hasGaps ? EXIT_OBSERVED : EXIT_OK };
}

/**
 * The lines the bootstrap script's prep step runs, for this prep's clone.
 * Changing the machine is the bootstrap script's alone, so they are printed and
 * a person runs them.
 */
function upgrade(prepDir: PrepDir): RunResult {
  if (!prepDir.isClone) {
    return {
      stdout: "",
      stderr: [
        `The prep at ${prepDir.path} is not a git clone, so no line can update it. Install prep with the one-liner:`,
        "",
        INDENT + "curl -fsSL https://raw.githubusercontent.com/hanjukim/prep-cli/main/scripts/bootstrap.sh | bash",
        "",
      ].join("\n"),
      exitCode: EXIT_ERROR,
    };
  }

  const quoted = shellWord(prepDir.path);
  const stdout = [
    "prep runs nothing. These lines update it:",
    "",
    INDENT + `git -C ${quoted} pull --ff-only`,
    INDENT + `(cd ${quoted} && bun install --frozen-lockfile && bun link)`,
    "",
    "Next: prep chef — a newer prep may name new gaps.",
    "",
  ].join("\n");
  return { stdout, stderr: "", exitCode: EXIT_OK };
}

/** One shell word: bare where nothing in it is special to a shell, single-quoted otherwise. */
function shellWord(text: string): string {
  return /^[\w@%+=:,./-]+$/.test(text) ? text : `'${text.replaceAll("'", "'\\''")}'`;
}

export async function main(argv: readonly string[] = Bun.argv.slice(2)): Promise<never> {
  let result: RunResult;
  try {
    // Progress shows whenever either stream is a terminal, and goes to stderr,
    // since stdout is the report.
    const terminal = process.stdout.isTTY === true || process.stderr.isTTY === true;
    result = await run(argv, {
      progress: terminal ? (text) => process.stderr.write(text) : undefined,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`prep: unexpected error — ${message}\n`);
    process.exit(EXIT_ERROR);
  }

  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  process.exit(result.exitCode);
}

if (import.meta.main) await main();
