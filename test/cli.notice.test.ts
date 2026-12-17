import { describe, expect, test } from "bun:test";

import { type RunDeps, type RunResult, run as runCli } from "../src/cli.ts";
import type { Latest, LatestFn, WhichFn } from "../src/types.ts";

/**
 * Human-mode `prep chef` asks GitHub how prep's clone stands against main, and
 * ends with one line on stderr when main has commits the clone lacks. The
 * question arrives as a dependency, so no test here reaches GitHub.
 */
const FOUND_ALL: WhichFn = (binary) => `/usr/bin/${binary}`;

/** A question that answers `answer`, and counts how often it was asked. */
function answering(answer: () => Promise<Latest>) {
  let asked = 0;
  const latest: LatestFn = () => {
    asked += 1;
    return answer();
  };
  return { latest, asked: () => asked };
}

function run(argv: readonly string[], latest: LatestFn, deps: RunDeps = {}): Promise<RunResult> {
  return runCli(argv, { platformName: "darwin", which: FOUND_ALL, check: () => true, latest, ...deps });
}

const behind = (count: number) => async (): Promise<Latest> => ({ status: "behind", behindBy: count });
const identical = async (): Promise<Latest> => ({ status: "identical", behindBy: 0 });

describe("when main has commits the clone lacks", () => {
  test("one line on stderr names how many and says to run prep upgrade", async () => {
    const result = await run(["chef"], answering(behind(3)).latest);
    expect(result.stderr).toMatchSnapshot();
    expect(result.stderr).toContain("3 commits");
    expect(result.stderr).toContain("prep upgrade");
  });

  test("one commit is named in the singular", async () => {
    const result = await run(["chef"], answering(behind(1)).latest);
    expect(result.stderr).toMatchSnapshot();
  });

  test("the report and the exit code are what they are without it", async () => {
    // A machine with no gaps exits 0 and a bare one exits 1, told or not.
    for (const [which, exitCode] of [[FOUND_ALL, 0], [() => null, 1]] as const) {
      const plain = await run(["chef"], answering(identical).latest, { which });
      const told = await run(["chef"], answering(behind(3)).latest, { which });
      expect(told.stdout).toBe(plain.stdout);
      expect(told.exitCode).toBe(exitCode);
      expect(plain.exitCode).toBe(exitCode);
    }
  });
});

describe.each([
  ["the clone is main", identical],
  ["the clone is ahead of main", async (): Promise<Latest> => ({ status: "ahead", behindBy: 0 })],
  ["the clone has diverged from main", async (): Promise<Latest> => ({ status: "diverged", behindBy: 2 })],
  ["the question fails", async (): Promise<Latest> => Promise.reject(new Error("GitHub answered 403"))],
  [
    "the question times out",
    async (): Promise<Latest> => Promise.reject(new DOMException("The operation timed out.", "TimeoutError")),
  ],
  [
    "the question throws before it is asked",
    (): Promise<Latest> => {
      throw new Error("no local commit");
    },
  ],
])("when %s", (_, answer) => {
  test("chef says nothing about updates", async () => {
    const result = await run(["chef"], answering(answer).latest);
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
    await run(argv, question.latest);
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
