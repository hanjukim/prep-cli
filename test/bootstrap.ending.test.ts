import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

/**
 * What the bootstrap script says when it hands work back to a person.
 *
 * That is the closing message, the last thing somebody reads. So it is run here
 * rather than read: the functions are lifted out of the script by name and
 * executed, because sourcing the script installs a machine the moment it is
 * read.
 *
 * The rule they are held to is one **next action** (`GLOSSARY.md`).
 * Whatever else a run prints, exactly one thing is the thing to do next, and it
 * stands apart from the reference under it.
 */
const SCRIPT = readFileSync(new URL("../scripts/bootstrap.sh", import.meta.url), "utf8");

/** One shell function, from its header to the closing brace at column zero. */
function shellFunction(name: string): string {
  const match = SCRIPT.match(new RegExp(`^${name}\\(\\) \\{\\n[\\s\\S]*?\\n\\}$`, "m"));
  if (match === null) throw new Error(`${name} is not in scripts/bootstrap.sh`);
  return match[0];
}

/** The rule the block is drawn between, taken from the script rather than restated. */
const RULE = SCRIPT.match(/^RULE="(.*)"$/m)?.[1] ?? "";

/**
 * Runs a snippet with the named functions in scope, and hands back everything it
 * printed on both streams — a person reads one terminal, not two.
 *
 * Neither stream is a terminal under a test runner, so the script's own emphasis
 * guard leaves `$BOLD` and the rest empty and the text arrives plain, which is
 * what the assertions below read.
 *
 * The global git configuration is pointed at /dev/null. Nothing these functions
 * run reads it — the git identity is prep's to report — and the pin stays so
 * that a read added back gets a fixed answer here rather than whatever this
 * machine commits under.
 */
function run(functions: string[], snippet: string): string {
  const result = Bun.spawnSync({
    cmd: [
      "bash",
      "-c",
      [
        "set -Eeuo pipefail",
        'BOLD="" REVERSE="" RESET=""',
        `RULE="${RULE}"`,
        'PREP_SHARE="$HOME/.local/share/prep"',
        ...functions.map(shellFunction),
        snippet,
      ].join("\n"),
    ],
    env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null" },
  });
  return result.stdout.toString() + result.stderr.toString();
}

/** The closing message, for a run that reached the end. */
function closing(
  options: {
    gaps?: string;
    links?: string;
    loggedIn?: boolean;
    skillsUnnamed?: boolean;
  } = {},
): string {
  return run(
    ["login_shell", "env_line", "announce_next_action", "closing_message"],
    [
      `gh() { return ${options.loggedIn ? 0 : 1}; }`,
      `FAILED_GAPS=${JSON.stringify(options.gaps ?? "")}`,
      `FAILED_LINKS=${JSON.stringify(options.links ?? "")}`,
      `SKILLS_UNNAMED=${options.skillsUnnamed ? 1 : 0}`,
      "closing_message",
    ].join("\n"),
  );
}

/** Everything the ending prints before it turns to reference. */
const beforeReference = (ending: string): string => ending.split("==> For reference")[0] ?? "";

/** Everything from the reference heading on. */
const reference = (ending: string): string => ending.split("==> For reference")[1] ?? "";

describe("the ending", () => {
  const ending = closing();

  test("names prep chef as the one next action", () => {
    expect(beforeReference(ending)).toInclude("prep chef");
    expect(ending.match(/Next:/g)).toHaveLength(1);
  });

  test("leads the block with the line that makes that command findable", () => {
    const block = beforeReference(ending);
    expect(block.indexOf("/.local/share/prep/env.sh")).toBeLessThan(block.indexOf("prep chef"));
  });

  // The run asks for no project, so the ending has none to name and sends
  // nobody to fetch one.
  test("names no project, and asks for none", () => {
    expect(ending).not.toInclude("project");
    expect(ending).not.toInclude("git clone");
    expect(ending).not.toInclude("prep setup");
    expect(ending).not.toInclude("cd ");
  });

  test("does not send anybody back through the one-liner", () => {
    expect(ending).not.toInclude("curl");
    expect(ending).not.toInclude("bootstrap.sh");
  });

  test("keeps the logins and what chef reports as reference", () => {
    expect(reference(ending)).toInclude("paid account");
    expect(reference(ending)).toInclude("Codex");
    expect(reference(ending)).toInclude("prep chef reports what this machine still owes you");
  });

  // The GitHub login and the git identity are pass items, which prep chef
  // names. The ending says that chef reports them, and runs nothing for either.
  test("names neither the GitHub login command nor the git identity command", () => {
    expect(ending).not.toInclude("auth login");
    expect(ending).not.toInclude("github.com/login/device");
    expect(ending).not.toInclude("git config --global");
  });

  test("says the same thing whatever gh answers, because it does not ask", () => {
    expect(closing({ loggedIn: true })).toBe(closing({ loggedIn: false }));
  });

  test("says what chef reports, once", () => {
    // The pointer itself, not every mention of the command: the failed-links
    // list names `prep chef` too, for a different reason and only when it has
    // something in it.
    const pointer = /prep chef reports what this machine still owes you/g;
    expect(reference(ending).match(pointer)).toHaveLength(1);
    expect(reference(ending)).toInclude("GitHub login");
    expect(reference(ending)).toInclude("git name and email");
    expect(reference(ending)).toInclude("login for each agent CLI");
  });
});

describe("gaps that would not install", () => {
  const ending = closing({ gaps: "  brew install ripgrep\n" });

  test("are reported under reference rather than as the next action", () => {
    expect(reference(ending)).toInclude("brew install ripgrep");
    expect(beforeReference(ending)).not.toInclude("brew install ripgrep");
  });

  test("are left out entirely when everything installed", () => {
    expect(closing()).not.toInclude("would not install");
  });
});

// The other list a run leaves behind: a tool this machine installed under
// somebody else's name, which the script could not link back to its own.
// Both lists are about this run rather than about what always
// holds, so they sit together at the top of the reference block.
describe("tools this run could not give their own name", () => {
  const ending = closing({ links: "  bat (this machine has no batcat)\n" });

  test("are reported under reference rather than as the next action", () => {
    expect(reference(ending)).toInclude("bat (this machine has no batcat)");
    expect(beforeReference(ending)).not.toInclude("bat (this machine has no batcat)");
  });

  test("are left out entirely when every link landed", () => {
    expect(closing()).not.toInclude("installed under another name");
  });
});

// skillshare is installed at step 5 and initialised only from a repository the
// run was given (the step 5 comment in scripts/bootstrap.sh). A run given none
// ends with the command that does it, the repository left for the person to
// fill in.
describe("a skills repository nobody named", () => {
  const ending = closing({ skillsUnnamed: true });

  test("is handed over as the init command, under reference", () => {
    const command = 'skillshare init --remote "<skills repo url>" --git-root root';
    expect(reference(ending)).toInclude(command);
    expect(beforeReference(ending)).not.toInclude("skillshare");
  });

  test("is not mentioned when skillshare was already set up or was given one", () => {
    expect(closing()).not.toInclude("skillshare");
  });
});
