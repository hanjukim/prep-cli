import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

/**
 * The two vendor installers the chain runs, bun's and Claude Code's.
 *
 * Piped into bash, an installer hands its own text to every command it runs, and
 * one that reads its stdin takes the rest of the installer with it. In Claude
 * Code's, the rest is the failure handling, so a failed install would end with
 * exit 0 and nothing said. These run `run_installer` against a stand-in
 * installer served from a file URL, through the real curl and the real bash.
 *
 * The function is lifted out of the script by name, with the error trap it stops
 * the run through, because sourcing the script installs a machine the moment it
 * is read.
 */
const SCRIPT = readFileSync(new URL("../scripts/bootstrap.sh", import.meta.url), "utf8");

/** One shell function, from its header to the closing brace at column zero. */
function shellFunction(name: string): string {
  const match = SCRIPT.match(new RegExp(`^${name}\\(\\) \\{\\n[\\s\\S]*?\\n\\}$`, "m"));
  if (match === null) throw new Error(`${name} is not in scripts/bootstrap.sh`);
  return match[0];
}

/** What the rest of the bootstrap script is, to the shell reading it from a pipe. */
const REST_OF_BOOTSTRAP = "the rest of the bootstrap script\n";

/**
 * Runs one installer the way step 6 runs Claude Code's, inside a shell whose
 * stdin carries more script, as the one-liner's does. After the install the
 * shell reads that stdin, so an installer that took it shows up as a line the
 * shell did not get.
 *
 * `installer` is the stand-in's text, or null for a URL that serves nothing.
 * `leftovers` is what the run left in its temporary directory.
 */
function install(installer: string | null) {
  const dir = mkdtempSync(join(tmpdir(), "prep-installer-test-"));
  const scratch = join(dir, "tmp");
  mkdirSync(scratch);
  const url = pathToFileURL(join(dir, "install.sh")).href;
  if (installer !== null) writeFileSync(join(dir, "install.sh"), installer);

  const result = Bun.spawnSync({
    cmd: [
      "bash",
      "-c",
      [
        "set -Eeuo pipefail",
        'STEP=""',
        ...["step", "on_error", "run_installer"].map(shellFunction),
        "trap on_error ERR",
        'step "6/10 Claude Code and skillshare"',
        `run_installer "${url}"`,
        "echo 'The run went on.'",
        'IFS= read -r line || line=""',
        'echo "The bootstrap script read: $line"',
      ].join("\n"),
    ],
    stdin: new TextEncoder().encode(REST_OF_BOOTSTRAP),
    env: { ...process.env, TMPDIR: scratch },
  });

  return {
    code: result.exitCode,
    output: result.stdout.toString() + result.stderr.toString(),
    leftovers: readdirSync(scratch),
  };
}

describe("run_installer", () => {
  test("runs the lines after a command that reads its stdin to the end", () => {
    const run = install(
      ["echo 'Installing.'", "cat >/dev/null", "echo 'The installer reached its last line.'"].join("\n"),
    );

    expect(run.output).toInclude("The installer reached its last line.");
    expect(run.code).toBe(0);
  });

  // The installer's stdin is closed rather than inherited, so a command in it
  // that reads stdin cannot take the bootstrap script's own text either.
  test("leaves the bootstrap script's stdin to the bootstrap script", () => {
    const run = install(["cat >/dev/null", "echo 'Installed.'"].join("\n"));

    expect(run.output).toInclude(`The bootstrap script read: ${REST_OF_BOOTSTRAP.trim()}`);
  });

  test("leaves no file behind after an install that succeeds", () => {
    const run = install("echo 'Installed.'");

    expect(run.output).toInclude("Installed.");
    expect(run.code).toBe(0);
    expect(run.leftovers).toEqual([]);
  });

  test("stops the run with the installer's own code when it fails, and leaves no file behind", () => {
    const run = install(["echo 'Installing.'", "exit 42"].join("\n"));

    expect(run.output).toInclude("Installing.");
    expect(run.code).toBe(42);
    expect(run.output).toInclude("Stopped during: 6/10 Claude Code and skillshare");
    expect(run.output).not.toInclude("The run went on.");
    expect(run.leftovers).toEqual([]);
  });

  test("stops the run when the installer will not download, and leaves no file behind", () => {
    const run = install(null);

    expect(run.code).not.toBe(0);
    expect(run.output).toInclude("Stopped during: 6/10 Claude Code and skillshare");
    expect(run.output).not.toInclude("The run went on.");
    expect(run.leftovers).toEqual([]);
  });

  // The one `curl … | bash` left is the one-liner, quoted back to a person who
  // has to run this script again.
  test("runs both vendor installers, and pipes neither into a shell", () => {
    expect(SCRIPT.match(/^\s*curl\b.*\|\s*bash$/gm)).toEqual(["  curl -fsSL $SCRIPT_URL | bash"]);
    expect(SCRIPT).toMatch(/^\s*run_installer https:\/\/bun\.sh\/install$/m);
    expect(SCRIPT).toMatch(/^\s*run_installer "\$CLAUDE_INSTALL_URL"$/m);
  });
});
