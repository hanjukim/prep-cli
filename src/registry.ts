import type { HarnessId, HarnessSpec, PassSpec, PlatformSpec, ToolSpec } from "./types.ts";

/**
 * The catalog of what gets checked. Data, with nothing that decides anything.
 *
 * The 10 standard tools come first, then the two supported harnesses. The design
 * document opened with 11: lazygit was dropped, because a git TUI is one way of
 * working with git rather than something a project needs on the machine, and
 * this table is the answer to what a machine should hold. What differs per
 * platform is the install command, and on one platform the name the package
 * ships the executable under — so instead of splitting into lanes, each entry
 * carries platform overrides. The array order is the report order.
 *
 * Every apt command carries -y. apt asks "Do you want to continue?" as soon as
 * it pulls a dependency along, and these commands are read by two audiences: a
 * person pasting one, and the bootstrap script running them with no terminal to
 * answer on (docs/adr/0009). A command that stops on a question installs
 * nothing for the second one, so the answer is written into the command rather
 * than left to whoever runs it. brew asks nothing, so its commands stay plain.
 */
const STANDARD: readonly ToolSpec[] = [
  {
    id: "homebrew",
    binary: "brew",
    summary: "macOS package manager",
    tier: "prerequisite",
    platforms: {
      darwin: {
        guidance: {
          kind: "manual",
          note: "Install it yourself with the official install script",
          url: "https://brew.sh",
        },
      },
    },
  },
  {
    id: "apt",
    binary: "apt",
    summary: "Debian-family package manager",
    tier: "prerequisite",
    platforms: {
      linux: {
        guidance: {
          kind: "manual",
          note: "No apt means this is not Debian family. Check your distro's package manager yourself",
        },
      },
    },
  },
  {
    id: "git",
    binary: "git",
    summary: "version control",
    tier: "standard",
    platforms: {
      darwin: { guidance: { kind: "command", command: "brew install git" } },
      linux: { guidance: { kind: "command", command: "sudo apt install -y git" } },
    },
  },
  {
    id: "ripgrep",
    binary: "rg",
    summary: "fast text search",
    tier: "standard",
    platforms: {
      darwin: { guidance: { kind: "command", command: "brew install ripgrep" } },
      linux: { guidance: { kind: "command", command: "sudo apt install -y ripgrep" } },
    },
  },
  {
    id: "fd",
    binary: "fd",
    summary: "fast file search",
    tier: "standard",
    platforms: {
      darwin: { guidance: { kind: "command", command: "brew install fd" } },
      // The package is fd-find here, and the executable it lays down is fdfind.
      linux: {
        renamed: "fdfind",
        guidance: { kind: "command", command: "sudo apt install -y fd-find" },
      },
    },
  },
  {
    id: "zoxide",
    binary: "zoxide",
    summary: "directory jump",
    tier: "standard",
    platforms: {
      darwin: { guidance: { kind: "command", command: "brew install zoxide" } },
      linux: { guidance: { kind: "command", command: "sudo apt install -y zoxide" } },
    },
  },
  {
    id: "gh",
    binary: "gh",
    summary: "GitHub CLI",
    tier: "standard",
    platforms: {
      darwin: { guidance: { kind: "command", command: "brew install gh" } },
      // apt carries gh from Debian 12 and Ubuntu 22.04, which is also the oldest the
      // bootstrap script runs on (#52). Older releases would need GitHub's own apt
      // repository set up first, and the script stops on them before installing
      // anything, so the command stays plain.
      linux: { guidance: { kind: "command", command: "sudo apt install -y gh" } },
    },
  },
  {
    id: "bat",
    binary: "bat",
    summary: "syntax-highlighting cat",
    tier: "standard",
    platforms: {
      darwin: { guidance: { kind: "command", command: "brew install bat" } },
      // The package stays bat, but the executable is batcat (it clashes with the existing bat command).
      linux: {
        renamed: "batcat",
        guidance: { kind: "command", command: "sudo apt install -y bat" },
      },
    },
  },
  {
    id: "eza",
    binary: "eza",
    summary: "ls replacement",
    tier: "standard",
    platforms: {
      darwin: { guidance: { kind: "command", command: "brew install eza" } },
      // apt carries eza from Debian 13 and Ubuntu 24.04, so on Debian 12 and Ubuntu
      // 22.04 this command fails and the bootstrap script reports eza as a gap that
      // would not install. That is the whole of what happens there (#52).
      linux: { guidance: { kind: "command", command: "sudo apt install -y eza" } },
    },
  },
  {
    id: "fzf",
    binary: "fzf",
    summary: "fuzzy finder",
    tier: "standard",
    platforms: {
      darwin: { guidance: { kind: "command", command: "brew install fzf" } },
      linux: { guidance: { kind: "command", command: "sudo apt install -y fzf" } },
    },
  },
  {
    id: "jq",
    binary: "jq",
    summary: "JSON processor",
    tier: "standard",
    platforms: {
      darwin: { guidance: { kind: "command", command: "brew install jq" } },
      linux: { guidance: { kind: "command", command: "sudo apt install -y jq" } },
    },
  },
  {
    id: "make",
    binary: "make",
    summary: "build runner",
    tier: "standard",
    platforms: {
      // brew's make installs as gmake, so it never fills the name make. What fills
      // make on macOS is the Xcode command line tools.
      darwin: { guidance: { kind: "command", command: "xcode-select --install", standalone: true } },
      linux: { guidance: { kind: "command", command: "sudo apt install -y make" } },
    },
  },
];

/**
 * The two supported harnesses.
 *
 * Each prints the install command its vendor's install page lists first for
 * macOS and Linux, and the same line on both platforms. Those pages are the
 * ones to check again if either route moves:
 *   https://code.claude.com/docs/en/setup
 *   https://developers.openai.com/codex/cli
 *
 * Only a person reads these lines: the gap reader drops every harness id, so the
 * bootstrap script never takes one from the report (docs/adr/0013). That is why
 * the Codex line is printed as published, though its installer asks a question
 * on the terminal. The script runs the Claude Code installer from the same URL
 * as a link in the chain, though not by this line (docs/adr/0013), so a move on
 * the vendor's side needs both edited.
 */
const HARNESSES: readonly HarnessSpec[] = [
  harness("claude-code", "claude", "Claude Code agent CLI", "curl -fsSL https://claude.ai/install.sh | bash"),
  harness("codex", "codex", "Codex agent CLI", "curl -fsSL https://chatgpt.com/codex/install.sh | sh"),
];

/** Every entry, in report order: the tools first, then the harnesses. */
const TOOLS: readonly ToolSpec[] = [...STANDARD, ...HARNESSES];

/**
 * One harness entry. `install` is the vendor's command, given to both platforms.
 */
function harness(id: HarnessId, binary: string, summary: string, install: string): HarnessSpec {
  const everywhere: PlatformSpec = { guidance: { kind: "command", command: install, standalone: true } };

  return {
    id,
    binary,
    summary,
    tier: "harness",
    platforms: { darwin: everywhere, linux: everywhere },
  };
}

/**
 * The pass items: what prep reads as absent but must not close.
 *
 * Every row is answered by a fixed argv, never a string a shell reads. The rows
 * are the whole whitelist of what chef may start: no entry, no process.
 * The checks read no secret and change nothing — `gh auth status` validates the
 * token without printing it usably, and `git config --get` reads configuration.
 * What either prints is discarded whole, so no account identifier can reach a
 * report.
 *
 * The guidance is the plated command a person takes. The git identity carries
 * placeholders because a name and email are somebody's to choose — the
 * bootstrap script never reads pass guidance, so nothing here runs unattended.
 * The Claude Code line is a note rather than a command string to paste blindly:
 * the vendor's login is the first `claude` run itself, which opens a browser.
 *
 * The harness rows are gated on the harness being installed, read off the same
 * registry table chef already checks. A third harness added to `HARNESSES`
 * gets its login row by adding one entry here, gated the same way.
 */
const PASS: readonly PassSpec[] = [
  {
    id: "github-login",
    summary: "GitHub login",
    checks: [["gh", "auth", "status"]],
    guidance: { kind: "command", command: "gh auth login" },
  },
  {
    id: "git-identity",
    summary: "git identity",
    checks: [
      ["git", "config", "--get", "user.name"],
      ["git", "config", "--get", "user.email"],
    ],
    guidance: {
      kind: "command",
      command: "git config --global user.name '<name>' && git config --global user.email '<email>'",
    },
  },
  {
    id: "claude-login",
    summary: "Claude Code login",
    checks: [["claude", "auth", "status"]],
    guidance: { kind: "manual", note: "Run claude — its first run opens a browser and asks for the login" },
    harness: "claude-code",
  },
  {
    id: "codex-login",
    summary: "Codex login",
    checks: [["codex", "login", "status"]],
    guidance: { kind: "command", command: "codex login" },
    harness: "codex",
  },
];

/** The pass items, in table order. The order is the report order. */
export function passItems(): PassSpec[] {
  return [...PASS];
}

/**
 * The harness entries, in table order.
 *
 * Which tools are harnesses is settled by this table, so the bootstrap script's
 * gap reader does not carry a list of agent CLIs of its own — one place to add
 * the third one.
 */
export function harnesses(): HarnessSpec[] {
  return [...HARNESSES];
}

/** Every entry to check. Returns a shallow copy so callers cannot disturb the registry. */
export function all(): ToolSpec[] {
  return [...TOOLS];
}
