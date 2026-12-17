import { missingPrerequisites, rows as pair } from "../gaps.ts";
import type { CheckResult, Guidance, PassResult, PassSpec, Platform, Row, ToolSpec } from "../types.ts";
import { INDENT, join, pad, widest } from "./layout.ts";

export type HumanReportInput = {
  platform: Platform;
  /** The wanted state. Human-facing wording like purpose and tier lives here. */
  specs: readonly ToolSpec[];
  /** The current state. Arrives in the same order as specs. */
  results: readonly CheckResult[];
  /** The pass table, for its human wording. Absent when nothing was asked. */
  passSpecs?: readonly PassSpec[];
  /** What the pass checks answered, in table order. Gated rows never arrive. */
  pass?: readonly PassResult[];
};

/** Flattens guidance into one line. For command guidance the command is the text. */
function guidanceText(guidance: Guidance): string {
  if (guidance.kind === "command") return guidance.command;
  return guidance.url ? `${guidance.note}  ${guidance.url}` : guidance.note;
}

export function renderHuman(input: HumanReportInput): string {
  const { platform, specs, results, passSpecs = [], pass = [] } = input;

  const rows = pair(specs, results);

  // Another OS's prerequisite manager is not this machine's concern. Drop the line entirely.
  const prerequisites = rows.filter(
    (row) => row.spec.tier === "prerequisite" && row.result.status !== "unsupported",
  );
  // Everything that is not a prerequisite reports the same way, whatever its
  // tier: found or not, and what to do about it. Only the prerequisites are
  // set apart, because a missing one invalidates every command that runs
  // through it.
  const rest = rows.filter((row) => row.spec.tier !== "prerequisite");

  const missing = missingPrerequisites(rows);
  const installed = rest.filter((row) => row.result.status === "installed");
  const gaps = rest.filter((row) => row.result.status === "missing");
  const unsupported = rest.filter((row) => row.result.status === "unsupported");

  // Without the prerequisite, a command that runs through it is a lie. Keep the
  // gap list, take back those commands, and leave the ones that stand alone.
  const takenBack = ({ result }: Row): boolean =>
    missing.length > 0 && result.guidance?.kind === "command" && !result.guidance.standalone;
  const hidden = gaps.filter(takenBack);

  /** What a gap line says to do, or nothing where the advice has been taken back. */
  const advice = (row: Row): string =>
    row.result.guidance === null || takenBack(row) ? "" : guidanceText(row.result.guidance);

  const idWidth = widest([...prerequisites, ...rest].map((row) => row.spec.id));
  const summaryWidth = widest(gaps.map((row) => row.spec.summary));

  const lines: string[] = [`prep chef · ${platform}`];

  // Said only where it is true: a missing package manager that took nothing
  // back has nothing hidden to warn about.
  if (hidden.length > 0) {
    lines.push("");
    for (const row of missing) {
      lines.push(`⚠ ${row.spec.id} is missing. Commands that need it are hidden below — install it first.`);
    }
  }

  if (prerequisites.length > 0) {
    lines.push("", "Prerequisites");
    for (const { spec, result } of prerequisites) {
      const id = pad(spec.id, idWidth);
      if (result.status === "installed") {
        lines.push(INDENT + join(`✓ ${id}`, result.path ?? ""));
      } else if (result.status === "missing") {
        lines.push(INDENT + join(`✗ ${id}`, result.guidance ? guidanceText(result.guidance) : ""));
      }
    }
  }

  if (installed.length > 0) {
    lines.push("", `Installed (${installed.length})`);
    lines.push(INDENT + `✓ ${installed.map((row) => row.spec.id).join("  ")}`);
  }

  if (gaps.length > 0) {
    lines.push("", `Gaps (${gaps.length})`);
    for (const row of gaps) {
      const id = pad(row.spec.id, idWidth);
      const summary = pad(row.spec.summary, summaryWidth);
      lines.push(INDENT + join(`✗ ${id}`, summary, advice(row)));
    }
  }

  if (unsupported.length > 0) {
    lines.push("", `Not applicable (${unsupported.length})`);
    for (const { spec } of unsupported) {
      lines.push(INDENT + join(`– ${pad(spec.id, idWidth)}`, `not checked on ${platform}`));
    }
  }

  // The pass items: what only a person can close. Every asked row is shown,
  // ready ones included, so the section always answers "was this looked at" —
  // but none of it moves the exit code, and the wording keeps the closing to
  // the person. An unknown names its own check command instead of an answer.
  if (pass.length > 0) {
    const summaryOf = new Map(passSpecs.map((spec) => [spec.id, spec.summary]));
    const nameOf = (item: PassResult): string => summaryOf.get(item.id) ?? item.id;
    const nameWidth = widest(pass.map(nameOf));

    lines.push("", `Pass (${pass.length}) — closed by you, or not at all`);
    for (const item of pass) {
      const name = pad(nameOf(item), nameWidth);
      if (item.status === "ready") {
        lines.push(INDENT + join(`✓ ${name}`));
      } else if (item.status === "missing") {
        lines.push(INDENT + join(`✗ ${name}`, guidanceText(item.guidance)));
      } else {
        lines.push(INDENT + join(`? ${name}`, `unknown — ask it yourself: ${item.checks.join(" · ")}`));
      }
    }
  }

  // Only send somebody to "the commands above" when a command is actually up
  // there. A gap list of nothing but manual guidance has none, and pointing at
  // commands that are not on the screen reads as a bug. Where commands were
  // taken back the footer asks for the package manager instead.
  const showsCommands = gaps.some((row) => row.result.guidance?.kind === "command");

  // The package manager is asked for first only where something waits on it: a
  // command it took back, or an empty gap list that would otherwise read as
  // done. A gap list that stands alone is sent to its own commands.
  const askedFirst = hidden.length > 0 || gaps.length === 0 ? missing : [];

  lines.push(
    "",
    footer({
      gapCount: gaps.length,
      missingPrerequisiteIds: askedFirst.map((row) => row.spec.id),
      showsCommands,
    }),
  );

  return lines.join("\n") + "\n";
}

/**
 * The last line: what is left, and who does it.
 *
 * Always the person. prep closes no gap on any path, so the
 * sentence counts what is outstanding and hands all of it back — there is no
 * case where part of the work was already spent by the time this is read.
 */
function footer(input: {
  gapCount: number;
  missingPrerequisiteIds: readonly string[];
  showsCommands: boolean;
}): string {
  const { gapCount, missingPrerequisiteIds, showsCommands } = input;

  const count = `${gapCount} gap${gapCount === 1 ? "" : "s"}`;

  if (missingPrerequisiteIds.length > 0) {
    const names = missingPrerequisiteIds.join(", ");
    if (gapCount === 0) return `No gaps, but ${names} is missing.`;
    return `${count}. Install ${names} first.`;
  }

  if (gapCount === 0) return "No gaps.";
  if (showsCommands) return `${count}. Run the commands above yourself.`;
  return `${count}. Follow each line above yourself.`;
}
