/**
 * Domain data structures. A pure type module with no runtime code, so importing
 * it from anywhere creates no dependency direction.
 */

export type Platform = "darwin" | "linux";

/**
 * How far prep intervenes.
 * - Level 1 manual: it only tells you what to do.
 * - Level 2 command: it shows a verified command, but a human runs it.
 *
 * There is no third level. prep runs no guidance on any path, so the union
 * describes everything prep does about a gap: it prints a command or it prints
 * a note, and something else acts on it.
 */
export type Guidance =
  | { kind: "manual"; note: string; url?: string }
  | {
      kind: "command";
      command: string;
      /**
       * Set on a command that does not run through the platform's package
       * manager, so a missing prerequisite leaves it on screen. Unset means it
       * does, which is every brew and apt line. Kept out of `--json`.
       */
      standalone?: true;
    };

export type PlatformSpec = {
  /**
   * The name this platform's package ships the executable under, when that is
   * not the tool's own name. Debian ships bat as batcat and fd-find as fdfind,
   * because both names were taken by packages that were there first.
   *
   * It does not change what is looked up. The canonical name is what counts —
   * it is what anybody types and what every alias and script names — so a
   * machine holding batcat and no bat is a gap like any other, and the guidance
   * beside this installs the package and says nothing about a name.
   *
   * What turns the two names into a name that answers is one step of the
   * bootstrap script, over every renamed tool at once. This is
   * the fact that step reads, which is why it is carried out to `--json` rather
   * than spent inside a command.
   */
  renamed?: string;
  guidance: Guidance;
};

export type ToolSpec = {
  /** The name people call it by. "ripgrep" */
  id: string;
  /**
   * The name the tool is called by, and the name looked up on every platform.
   * "rg"
   *
   * A distribution that ships the executable under another one says so in that
   * platform's `renamed`, and that changes what closes the gap rather than what
   * is asked for.
   */
  binary: string;
  /** One-line purpose. */
  summary: string;
  /**
   * What the entry is for.
   * - prerequisite: the package manager everything else installs through.
   * - standard: the CLI tools daily work runs on.
   * - harness: the agent CLIs. Held apart from the standard tools because the
   *   bootstrap script does not close them as gaps: it installs Claude Code as
   *   a link in its chain and leaves Codex to a person.
   *
   * The report does not read the tier for a gap line. A gap with a command
   * prints its command and a gap with manual guidance prints its note,
   * whichever tier it sits in.
   */
  tier: "prerequisite" | "standard" | "harness";
  /** A platform with no key here is reported as unsupported. */
  platforms: Partial<Record<Platform, PlatformSpec>>;
};

/**
 * The supported harnesses.
 *
 * A union rather than a bare string, because the registry and the pass table
 * both name these ids — one to list the harnesses, the other to gate a login
 * row on its harness. A typo in either would drop a row with nothing to catch
 * it.
 */
export type HarnessId = "claude-code" | "codex";

/** A harness entry, narrowed to its id and tier. */
export type HarnessSpec = ToolSpec & { id: HarnessId; tier: "harness" };

/**
 * The four things prep can read as absent but must not close: a GitHub login,
 * a git identity, and a login per installed harness. What separates a pass item
 * from a gap is who may close it — the bootstrap script closes a gap, and a
 * pass item is closed by the person or not at all, because a browser login
 * needs a person's hands.
 *
 * Every id names the thing that is absent, never the command that closes it —
 * `github-login` and not `gh-auth-login`. The command is the item's guidance,
 * and an id naming one would read as a step to take rather than a state to be
 * in.
 */
export type PassItemId = "github-login" | "git-identity" | "claude-login" | "codex-login";

/**
 * How one pass item stands.
 * - ready: every check answered yes.
 * - missing: a check answered no. A legitimate state, not a failure — an
 *   account nobody has opened can stay unopened for years, so this never moves
 *   the exit code.
 * - unknown: a check could not be asked — it timed out, or its binary is not
 *   here. The report names the check command so a person can ask it themselves.
 */
export type PassStatus = "ready" | "missing" | "unknown";

/**
 * One fixed read-only question, as the argv it is asked with.
 *
 * An array rather than a string on purpose: no shell ever sees it, so nothing
 * in it can expand, split, or chain.
 */
export type PassCheck = readonly string[];

/** A pass item, answered through the fixed read-only checks. */
export type PassSpec = {
  id: PassItemId;
  /** One-line purpose. Human-facing wording, kept out of `--json` the way `ToolSpec.summary` is. */
  summary: string;
  /**
   * What closes the item. Always taken by a person — the bootstrap script reads
   * gaps, not pass items, so nothing here is ever run unattended.
   */
  guidance: Guidance;
  /** The fixed questions, all of which must answer yes for ready. */
  checks: readonly PassCheck[];
  /**
   * The harness whose absence takes this row off the table. A login question
   * for a harness nobody installed has no useful answer. Absent means the row
   * is always asked.
   */
  harness?: HarnessId;
};

export type PassResult = {
  id: PassItemId;
  status: PassStatus;
  /** The checks as typed commands, so an `unknown` can name what to ask. */
  checks: string[];
  guidance: Guidance;
};

/**
 * How one fixed check is asked. Tests replace it, so no test starts a real
 * process (the same seam `which` opens for the PATH reads).
 *
 * true means the command exited 0, false any other exit, and null that it could
 * not be asked at all — a timeout, or a binary that is not here.
 */
export type CheckFn = (argv: PassCheck) => Promise<boolean | null> | boolean | null;

export type CheckStatus = "installed" | "missing" | "unsupported";

export type CheckResult = {
  id: string;
  status: CheckStatus;
  /** The name actually looked up. null when unsupported. */
  binary: string | null;
  /** Where it was found. null when it was not. */
  path: string | null;
  /**
   * The name this platform's package ships the executable under, when that is
   * not `binary`. null everywhere else, which is almost everywhere.
   *
   * Carried through so a reader outside prep can pair the name a machine owes
   * with the one it actually holds, without a table of the two names of its
   * own.
   * It says nothing about `status`: the canonical name is what
   * was asked for, and what was asked for is what the status answers.
   */
  renamed: string | null;
  guidance: Guidance | null;
};

/** How executables are found. Tests replace it with a fake. */
export type WhichFn = (binary: string) => string | null;

/**
 * The directory prep runs from: the one that holds its `src/`. A clone when a
 * `.git` is there, as a directory or, in a worktree, as a file.
 */
export type PrepDir = { path: string; isClone: boolean };

/** How prep finds its own directory. Tests replace it with a fake. */
export type PrepDirFn = () => PrepDir;

/**
 * How upgrade runs one command in prep's directory, with the terminal's own
 * streams. Resolves to the exit code. Tests replace it, so no test starts git
 * or bun. The argv names a program, so an empty one cannot be written.
 */
export type CommandFn = (argv: readonly [string, ...string[]], cwd: string) => Promise<number>;

/**
 * The branch `git pull` fast-forwards prep's clone from, where it is on GitHub:
 * the current branch's upstream `branch` on its configured `remote`, the GitHub
 * repository that remote's URL names, and the commit the clone has checked out.
 */
export type Upstream = { remote: string; owner: string; repo: string; branch: string; head: string };

/**
 * How prep's clone stands against its upstream on GitHub. `behind` means the
 * upstream has commits the clone lacks, `behindBy` of them, and names the
 * upstream as git does, `<remote>/<branch>`; `ahead` and `diverged` mean the
 * clone holds commits the upstream does not. Only `behind` carries a count and
 * a name, because only there does chef say anything.
 */
export type UpstreamComparison =
  | { status: "behind"; behindBy: number; upstream: string }
  | { status: "identical" | "ahead" | "diverged" };

/**
 * How chef asks GitHub how prep's clone stands against its upstream. It rejects
 * whenever no answer came, the clone having no upstream on GitHub included.
 * Tests replace it, so no test reaches GitHub.
 */
export type CompareFn = () => Promise<UpstreamComparison>;

/** One entry's wanted state paired with what the machine actually holds. */
export type Row = { spec: ToolSpec; result: CheckResult };
