import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

/**
 * What the bootstrap script asks of a person on the way: nothing.
 *
 * The run builds the machine and ends at one that is ready. It asks for no
 * project, makes no GitHub login and sets no git identity — the login and the
 * identity are pass items, which `prep chef` names and a person closes. That is
 * a property of the script's shape rather than of any one function, so it is
 * read off the text.
 *
 * The acceptance test for the whole run is a real run on a fresh machine, which
 * this cannot stand in for. What it can do is stop a question or a login
 * drifting back into the chain unnoticed.
 */
const SCRIPT = readFileSync(new URL("../scripts/bootstrap.sh", import.meta.url), "utf8");

/** The script's statements, with comment-only lines taken out. */
const CODE = SCRIPT.split("\n")
  .filter((line) => !line.trimStart().startsWith("#"))
  .join("\n");

describe("the run asks a person nothing", () => {
  // The one-liner pipes the script into bash, so stdin is the script's own
  // text. A question has to be read from the terminal itself, and nothing is.
  test("nothing is read from the terminal", () => {
    expect(CODE).not.toInclude("/dev/tty");
  });

  test("no project is cloned or set up: the one clone is prep's own", () => {
    expect(CODE.match(/git clone /g)).toEqual(["git clone "]);
    expect(CODE).toInclude('git clone "$PREP_REPO" "$PREP_DIR"');
    expect(CODE).not.toInclude("prep setup");
  });
});

describe("the machine is built without an account", () => {
  test.each(["gh auth status", "gh auth login", "gh auth setup-git", "gh api", "gh repo view"])(
    "no %s anywhere in the run",
    (call) => {
      expect(CODE).not.toInclude(call);
    },
  );

  test("no git identity is read or written", () => {
    expect(CODE).not.toInclude("git config --get");
    expect(CODE).not.toInclude("git config --global");
  });

  test("prep's own clone is probed with git rather than gh", () => {
    expect(CODE).toInclude('require_repo_exists "$PREP_REPO" "prep"');
    expect(CODE).toInclude("GIT_TERMINAL_PROMPT=0 git ls-remote");
  });
});

// gh is a gap like ripgrep: the registry carries its command, and the gap step
// runs it when chef names it. test/bootstrap.gaps.test.ts holds the other half,
// that the gap reader hands that command over.
describe("gh is not a link in the chain", () => {
  test("the script installs no gh of its own", () => {
    expect(CODE).not.toInclude("install gh");
    expect(CODE).not.toInclude("cli/cli/releases");
  });
});
