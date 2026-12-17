import type { CheckFn, PassResult, PassSpec, PassStatus } from "./types.ts";

/**
 * The pass runner: asks the registry's fixed read-only questions and reports
 * who has to act on each answer — always the person, never a script.
 *
 * With `upgrade-runner.ts`, this is one of two modules in prep that start a
 * process, and a test holds prep to those two. It asks rather than reads because the owning tool is the only honest
 * oracle: answering from files would reimplement git's configuration rules, or
 * gh's and each harness's credential storage, and drift the day they move —
 * and the token files that would come close are secrets prep has no business
 * opening. The exit code is the interface those tools maintain, and it is the
 * whole answer.
 *
 * The registry's table of fixed argv is the whole surface: no entry, no
 * process. Every spawn runs without a shell and has its output discarded at the
 * spawn — an account name printed by `gh auth status` never exists in this
 * process as data.
 */

/**
 * The ceiling on one check. `gh auth status` asks GitHub to validate the token,
 * so offline it waits — this is what turns that wait into an `unknown` instead
 * of a hung report.
 */
export const CHECK_TIMEOUT_MS = 5000;

/**
 * How long a check runs before the terminal is told about it. Under the delay
 * nothing is shown at all, so the warm-machine run never flickers.
 */
export const PROGRESS_DELAY_MS = 400;

/**
 * A checker that really spawns, with the timeout applied.
 *
 * The timeout is a parameter so the timeout path is testable with a short one;
 * `spawnCheck` below is this at the real ceiling. Output streams are ignored at
 * the spawn itself — not read and discarded, never opened — which is what keeps
 * the "no identity is reported" promise structural.
 */
export function spawnChecker(timeoutMs: number = CHECK_TIMEOUT_MS): CheckFn {
  return async (argv) => {
    let child: ReturnType<typeof Bun.spawn>;
    try {
      child = Bun.spawn([...argv], { stdin: "ignore", stdout: "ignore", stderr: "ignore" });
    } catch {
      // The binary is not here to ask. That is not a "no" — it is no answer.
      return null;
    }

    // SIGKILL, not SIGTERM: a status check owes no cleanup, and a check that
    // catches SIGTERM mid-network-call would hold the report past the ceiling
    // the timeout exists to guarantee.
    const timer = setTimeout(() => child.kill("SIGKILL"), timeoutMs);
    await child.exited;
    clearTimeout(timer);

    // A killed check answered nothing. Reading its exit code as "no" would
    // report a slow network as a missing login.
    if (child.signalCode !== null) return null;
    return child.exitCode === 0;
  };
}

/** The default checker, at the real ceiling. chef uses it when tests inject nothing. */
export const spawnCheck: CheckFn = spawnChecker();

/**
 * Wraps a checker so a slow check names itself on the terminal.
 *
 * The caller decides whether a terminal is there at all — this only decides
 * when: past the delay the check's own command is written, and cleared once the
 * answer is in, so a fast check never appears.
 */
export function withProgress(
  check: CheckFn,
  write: (text: string) => void,
  delayMs: number = PROGRESS_DELAY_MS,
): CheckFn {
  return async (argv) => {
    let shown = false;
    const timer = setTimeout(() => {
      shown = true;
      write(`… asking ${argv.join(" ")}`);
    }, delayMs);

    try {
      return await check(argv);
    } finally {
      clearTimeout(timer);
      if (shown) write("\r\u001b[2K");
    }
  };
}

/** Answers one row by asking every check it carries. */
async function askItem(spec: PassSpec, check: CheckFn): Promise<PassResult> {
  const answers: (boolean | null)[] = [];
  for (const argv of spec.checks) answers.push(await check(argv));

  // Evidence order: any "no" is a missing item even when another check gave no
  // answer, because one unset half already refuses every commit; only unanswered
  // checks alone make an item unknown.
  const status: PassStatus = answers.includes(false)
    ? "missing"
    : answers.includes(null)
      ? "unknown"
      : "ready";

  return {
    id: spec.id,
    status,
    checks: spec.checks.map((argv) => argv.join(" ")),
    guidance: spec.guidance,
  };
}

/**
 * Asks every pass item this run should be asked about, in table order.
 *
 * A row gated on a harness is skipped when the machine does not hold that
 * harness — a login question for a tool nobody installed has no useful answer.
 *
 * Which harnesses are here comes from the caller, off the same check chef
 * already ran, so this module never reads PATH itself.
 */
export async function runPass(
  specs: readonly PassSpec[],
  installedHarnesses: ReadonlySet<string>,
  check: CheckFn,
): Promise<PassResult[]> {
  const results: PassResult[] = [];

  for (const spec of specs) {
    if (spec.harness !== undefined && !installedHarnesses.has(spec.harness)) continue;
    results.push(await askItem(spec, check));
  }

  return results;
}
