import { readHead, readPrepDir } from "./prep-dir.ts";
import type { Latest, LatestFn } from "./types.ts";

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

const LATEST_TIMEOUT_MS = 2000;

const STATUSES: readonly Latest["status"][] = ["identical", "ahead", "behind", "diverged"];

export const askLatest: LatestFn = async () => {
  const head = readHead(readPrepDir().path);
  if (head === null) throw new Error("prep's clone names no commit");

  const response = await fetch(COMPARE_URL + head, {
    headers: { accept: "application/vnd.github+json" },
    signal: AbortSignal.timeout(LATEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`GitHub answered ${response.status}`);

  const body = (await response.json()) as { status?: unknown; behind_by?: unknown };
  const status = STATUSES.find((known) => known === body.status);
  if (status === undefined || typeof body.behind_by !== "number") {
    throw new Error("GitHub's compare answer has no status or behind_by");
  }
  return { status, behindBy: body.behind_by };
};
