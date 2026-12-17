import { readHead, readPrepDir } from "./prep-dir.ts";
import type { CompareFn, MainComparison } from "./types.ts";

/**
 * Asks GitHub how prep's clone stands against main. The one network request
 * prep sends itself, and only human-mode chef sends it.
 *
 * The compare is main...HEAD, so `behind` means main has commits the clone
 * lacks, and `behind_by` counts them. One request, held to two seconds: the
 * answer is a courtesy, and the report waits for it no longer than that.
 * Anything other than an answer GitHub gave and this module understood is
 * thrown, and chef reads a throw as nothing to say.
 */

/** The repository the bootstrap script clones prep from. */
const COMPARE_URL = "https://api.github.com/repos/hanjukim/prep-cli/compare/main...";

const COMPARE_TIMEOUT_MS = 2000;

const NOT_BEHIND: readonly Exclude<MainComparison["status"], "behind">[] = ["identical", "ahead", "diverged"];

export const compareWithMain: CompareFn = async () => {
  const head = readHead(readPrepDir().path);
  if (head === null) throw new Error("prep's clone names no commit");

  const response = await fetch(COMPARE_URL + head, {
    headers: { accept: "application/vnd.github+json" },
    signal: AbortSignal.timeout(COMPARE_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`GitHub answered ${response.status}`);

  // GitHub's answer is unknown until each field this module reads is checked.
  const body: unknown = await response.json();
  if (typeof body !== "object" || body === null || !("status" in body)) {
    throw new Error("GitHub's compare answer has no status");
  }
  if (body.status === "behind" && "behind_by" in body && typeof body.behind_by === "number") {
    return { status: "behind", behindBy: body.behind_by };
  }
  const status = NOT_BEHIND.find((known) => known === body.status);
  if (status === undefined) throw new Error("GitHub's compare answer has no known status, or behind without behind_by");
  return { status };
};
