import { describe, expect, test } from "bun:test";

import { type RunDeps, type RunResult, run as runCli } from "../src/cli.ts";
import type { CompareFn, UpstreamComparison, WhichFn } from "../src/types.ts";

/**
 * Human-mode `prep chef` asks GitHub how prep's clone stands against its
 * upstream, the branch `prep upgrade`'s `git pull` fast-forwards from, and ends
 * with the update notice, one line on stderr, when the upstream has commits the
 * clone lacks. The question arrives as a dependency, so no test here reaches
 * GitHub.
 */
const FOUND_ALL: WhichFn = (binary) => `/usr/bin/${binary}`;

/** A question that answers `answer`, and counts how often it was asked. */
function answering(answer: () => Promise<UpstreamComparison>) {
  let asked = 0;
  const compare: CompareFn = () => {
    asked += 1;
    return answer();
  };
  return { compare, asked: () => asked };
}

function run(argv: readonly string[], compare: CompareFn, deps: RunDeps = {}): Promise<RunResult> {
  return runCli(argv, { platformName: "darwin", which: FOUND_ALL, check: () => true, compare, ...deps });
}

const behind =
  (count: number, upstream = "origin/main") =>
  async (): Promise<UpstreamComparison> => ({ status: "behind", behindBy: count, upstream });
const identical = async (): Promise<UpstreamComparison> => ({ status: "identical" });

describe("when the upstream has commits the clone lacks", () => {
  test("one line on stderr names how many and says to run prep upgrade", async () => {
    const result = await run(["chef"], answering(behind(3)).compare);
    expect(result.stderr).toMatchSnapshot();
    expect(result.stderr).toContain("3 commits");
    expect(result.stderr).toContain("prep upgrade");
  });

  test("the line names the upstream as git does, remote and branch", async () => {
    const result = await run(["chef"], answering(behind(2, "mirror/release")).compare);
    expect(result.stderr).toContain("behind mirror/release.");
  });

  test("one commit is named in the singular", async () => {
    const result = await run(["chef"], answering(behind(1)).compare);
    expect(result.stderr).toMatchSnapshot();
  });

  test("the report and the exit code are what they are without it", async () => {
    // A machine with no gaps exits 0 and a bare one exits 1, told or not.
    for (const [which, exitCode] of [[FOUND_ALL, 0], [() => null, 1]] as const) {
      const plain = await run(["chef"], answering(identical).compare, { which });
      const told = await run(["chef"], answering(behind(3)).compare, { which });
      expect(told.stdout).toBe(plain.stdout);
      expect(told.exitCode).toBe(exitCode);
      expect(plain.exitCode).toBe(exitCode);
    }
  });
});

describe.each([
  ["the clone is its upstream", identical],
  ["the clone is ahead of its upstream", async (): Promise<UpstreamComparison> => ({ status: "ahead" })],
  ["the clone has diverged from its upstream", async (): Promise<UpstreamComparison> => ({ status: "diverged" })],
  ["the question fails", async (): Promise<UpstreamComparison> => Promise.reject(new Error("GitHub answered 403"))],
  [
    "the question times out",
    async (): Promise<UpstreamComparison> => Promise.reject(new DOMException("The operation timed out.", "TimeoutError")),
  ],
  [
    "the question throws before it is asked",
    (): Promise<UpstreamComparison> => {
      throw new Error("prep's clone has no upstream on GitHub");
    },
  ],
])("when %s", (_, answer) => {
  test("chef says nothing about updates", async () => {
    const result = await run(["chef"], answering(answer).compare);
    expect(result.stderr).toBe("");
    expect(result.stdout).toContain("prep chef · darwin");
  });
});

describe("where the question is never asked", () => {
  test.each([
    [["chef", "--json"]],
    [["--help"]],
    [["chef", "--help"]],
    [["chef", "/project"]],
    [["chef", "--verbose"]],
    [["upgrade", "--json"]],
  ])("%p", async (argv) => {
    const question = answering(behind(3));
    await run(argv, question.compare);
    expect(question.asked()).toBe(0);
  });
});

// The pass checks can take seconds each. Asked one after the other, the
// question's wait would be added to theirs; asked beside them, it is not. Here
// the pass check answers only once the question has been asked, so a chef that
// waited for the pass before asking would never finish.
test("the question is asked while the pass checks run", async () => {
  let asked!: () => void;
  const questionAsked = new Promise<void>((resolve) => (asked = resolve));
  const result = await run(
    ["chef"],
    () => {
      asked();
      return behind(2)();
    },
    { check: async () => (await questionAsked, true) },
  );
  expect(result.stderr).toContain("2 commits");
}, 1000);
