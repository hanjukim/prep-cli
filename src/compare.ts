import { readPrepDir, readUpstream } from "./prep-dir.ts";
import type { CompareFn, UpstreamComparison } from "./types.ts";

/**
 * Asks GitHub how prep's clone stands against its upstream, the branch
 * `prep upgrade`'s `git pull --ff-only` fast-forwards from, so the notice and
 * upgrade look at the same branch. The one network request prep sends itself,
 * and only human-mode chef sends it.
 *
 * The compare is upstream...HEAD on the repository the remote's URL names, so
 * `behind` means the upstream has commits the clone lacks, and `behind_by`
 * counts them. One request, held to two seconds: the answer is a courtesy, and
 * the report waits for it no longer than that. A clone with no upstream on
 * GitHub, and anything other than an answer GitHub gave and this module
 * understood, is thrown, and chef reads a throw as nothing to say.
 */

const COMPARE_TIMEOUT_MS = 2000;

const NOT_BEHIND: readonly Exclude<UpstreamComparison["status"], "behind">[] = ["identical", "ahead", "diverged"];

export const compareWithUpstream: CompareFn = async () => {
  const upstream = readUpstream(readPrepDir().path);
  if (upstream === null) throw new Error("prep's clone has no upstream on GitHub");
  const { remote, owner, repo, branch, head } = upstream;

  const [o, r, b] = [owner, repo, branch].map(encodeURIComponent);
  const response = await fetch(`https://api.github.com/repos/${o}/${r}/compare/${b}...${head}`, {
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
    return { status: "behind", behindBy: body.behind_by, upstream: `${remote}/${branch}` };
  }
  const status = NOT_BEHIND.find((known) => known === body.status);
  if (status === undefined) throw new Error("GitHub's compare answer has no known status, or behind without behind_by");
  return { status };
};
