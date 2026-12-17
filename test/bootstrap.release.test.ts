import { describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/**
 * The oldest Debian and Ubuntu releases the bootstrap script will drive apt on.
 *
 * Debian 11 and Ubuntu 20.04 are past their support windows and their apt
 * carries no gh, so a run there used to install half a chain with sudo and end
 * with gh under "These would not install" (#52). The check stops such a run at
 * step 1, before the first sudo.
 *
 * The function is lifted out of the script by name, with the stop it ends the
 * run through, because sourcing the script installs a machine the moment it is
 * read. Each case hands it an os-release file of its own.
 */
const SCRIPT = readFileSync(new URL("../scripts/bootstrap.sh", import.meta.url), "utf8");

/** One shell function, from its header to the closing brace at column zero. */
function shellFunction(name: string): string {
  const match = SCRIPT.match(new RegExp(`^${name}\\(\\) \\{\\n[\\s\\S]*?\\n\\}$`, "m"));
  if (match === null) throw new Error(`${name} is not in scripts/bootstrap.sh`);
  return match[0];
}

/**
 * Runs the check the way step 1 does, against `osRelease` as the machine's
 * os-release, or against a path that does not exist when it is null.
 */
function check(osRelease: string | null) {
  const dir = mkdtempSync(join(tmpdir(), "prep-release-test-"));
  const path = join(dir, "os-release");
  if (osRelease !== null) writeFileSync(path, osRelease);

  const result = Bun.spawnSync({
    cmd: [
      "bash",
      "-c",
      [
        "set -Eeuo pipefail",
        'STEP=""',
        ...["step", "fail", "check_release"].map(shellFunction),
        'step "1/7 package manager"',
        `check_release "${path}"`,
        "echo 'The run went on.'",
      ].join("\n"),
    ],
  });

  return { code: result.exitCode, output: result.stdout.toString() + result.stderr.toString() };
}

const DEBIAN_11 = [
  'PRETTY_NAME="Debian GNU/Linux 11 (bullseye)"',
  'NAME="Debian GNU/Linux"',
  'VERSION_ID="11"',
  'VERSION="11 (bullseye)"',
  "VERSION_CODENAME=bullseye",
  "ID=debian",
].join("\n");

const UBUNTU_20_04 = [
  'NAME="Ubuntu"',
  'VERSION="20.04.6 LTS (Focal Fossa)"',
  "ID=ubuntu",
  "ID_LIKE=debian",
  'PRETTY_NAME="Ubuntu 20.04.6 LTS"',
  'VERSION_ID="20.04"',
].join("\n");

describe("check_release", () => {
  test.each([
    ["Debian 11", DEBIAN_11],
    ["Ubuntu 20.04", UBUNTU_20_04],
  ])("stops %s before anything is installed, naming the release and the oldest it runs on", (name, osRelease) => {
    const run = check(osRelease);

    expect(run.code).toBe(1);
    expect(run.output).toInclude("Stopped during: 1/7 package manager");
    expect(run.output).toInclude(name);
    expect(run.output).toInclude("Debian 12");
    expect(run.output).toInclude("Ubuntu 22.04");
    expect(run.output).not.toInclude("The run went on.");
  });

  test.each([
    ["Debian 12", 'ID=debian\nVERSION_ID="12"'],
    ["Debian 13", 'ID=debian\nVERSION_ID="13"'],
    ["Ubuntu 22.04", 'ID=ubuntu\nID_LIKE=debian\nVERSION_ID="22.04"'],
    // An interim release: the floor is a version number, not an LTS label.
    ["Ubuntu 25.10", 'ID=ubuntu\nID_LIKE=debian\nVERSION_ID="25.10"'],
    // A derivative is not mapped onto its base, whatever its own number is.
    ["Linux Mint 20", 'ID=linuxmint\nID_LIKE="ubuntu debian"\nVERSION_ID="20"\nUBUNTU_CODENAME=focal'],
    // testing and sid carry no VERSION_ID.
    ["Debian sid", 'PRETTY_NAME="Debian GNU/Linux trixie/sid"\nID=debian'],
  ])("lets %s through", (_name, osRelease) => {
    const run = check(osRelease);

    expect(run.code).toBe(0);
    expect(run.output).toInclude("The run went on.");
  });

  test("lets a machine with no os-release through", () => {
    const run = check(null);

    expect(run.code).toBe(0);
    expect(run.output).toInclude("The run went on.");
  });

  test("runs on the Linux branch before the first sudo", () => {
    const checked = SCRIPT.search(/^\s*check_release \/etc\/os-release$/m);
    const firstSudo = SCRIPT.search(/^\s*sudo apt-get update$/m);

    expect(checked).toBeGreaterThan(SCRIPT.search(/^\s*have apt-get \|\|$/m));
    expect(checked).toBeLessThan(firstSudo);
  });
});
