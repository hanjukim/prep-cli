# ADR-0033: prep upgrade updates prep's own clone, and chef only says when to run it

**Date:** 2026-12-18
**Sources:** ADR-0009; issue #55

## Context

The bootstrap script is the only thing that changes the machine's tools
(ADR-0009), and its prep step clones prep, pulls it when it is already there,
and runs `bun install --frozen-lockfile` and `bun link` in the clone.

A person who wants a newer prep had two ways to get it: know where the clone is
and what to run in it, or run the one-liner again, which walks five other links
first and asks for `sudo` on Linux. Nothing told them a newer prep existed.

## Decision

**`prep upgrade` updates prep's own clone, and only when a person types it.
Human-mode `prep chef` asks GitHub once whether the clone's upstream has
commits the clone lacks, and if so ends with one line saying to run
`prep upgrade`. chef never updates prep.**

1. **upgrade runs the prep step's commands.** In the clone and in order:
   `git pull --ff-only`, `bun install --frozen-lockfile`, `bun link`, with the
   terminal's own streams. The first non-zero exit stops the run, is named, and
   upgrade exits 2. A test holds upgrade's list equal to the commands the
   script's prep step runs in the clone.
2. **chef asks one question, and only in the human report.** The question is
   about the clone's upstream: the current branch's `branch.<name>.merge` on
   its `branch.<name>.remote`, the branch `git pull --ff-only` fast-forwards
   from, on the GitHub repository that remote's URL names. One request to
   GitHub's compare API for that branch against the clone's HEAD, all of it
   read from the clone's `.git` files without a process, held to two seconds.
   Only `behind` gives the update notice, which names the upstream as git
   does, `origin/main`. Every other status, any error and the timeout give
   nothing. A detached HEAD, a branch with no upstream and a remote not on
   GitHub ask nothing. Under `--json`, for `--help`, for a usage error and in
   upgrade, the question is not asked.
3. **Nothing is cached.** The question is asked fresh on every human-mode run,
   and chef writes no file.

## Rationale

- **The clone is prep's own code, not the machine's tools.** Updating it changes
  nothing the registry names, asks for no `sudo`, and is the same three
  commands on macOS and Linux, so none of the reasons ADR-0009 gives for one
  executor apply to it.
- **Only when a person runs it.** upgrade changes the program a person is
  using, so it happens when they ask for exactly that and at no other time.
- **The notice asks about what upgrade would pull.** A notice that says a
  newer prep exists is only worth acting on if `prep upgrade` then fetches it.
  Reading the same upstream `git pull` reads keeps the two on one branch for
  a clone from a fork or a mirror and for one checked out off main.
- **chef tells and never acts.** chef runs unattended in the bootstrap script
  and unasked at a terminal. An update it made itself would change prep under a
  person who asked only for a report, and under `--json` it would change the
  program the script is reading in the middle of the read.
- **No cache, because chef writes nothing.** A cache file or a daily throttle
  would make chef a tool that writes, for a saving of one request bounded at
  two seconds and overlapped with the pass checks.

## Considered Options

- **upgrade printing the commands for a person to paste.** This was built
  first. It kept the bootstrap script the one thing that changed anything, but
  it left the person doing by hand what prep knew how to do, in a directory
  they had to be told about, and it was dropped for running them.
- **chef updating prep on its own.** Dropped for the reasons under "chef tells
  and never acts".
- **A cache or a daily throttle on the question.** Dropped because chef writes
  nothing.
- **Comparing with the repository the bootstrap script installs from.** The
  question was first asked about main on the owner and repository written into
  the code. It was dropped because a clone installed from a fork or a mirror
  with `PREP_REPO`, or checked out to another branch, was told about a branch
  `git pull` does not fast-forward from, so the notice and upgrade disagreed.
- **`package.json`'s version as the version question.** prep has no release
  scheme and the version does not move with main, so it would say nothing a
  person could act on.
- **`git ls-remote` as the version question.** chef would start git and reach
  the network through a process, and a moved upstream would read as newer even
  when the clone is ahead of it or holds it already. The compare API answers
  how the two stand from one request with no process.

## Consequences

- **A second module starts processes.** `src/upgrade-runner.ts` runs upgrade's
  fixed list, beside `src/pass.ts`, and a test fails the day a third file
  spawns.
- **Human-mode chef sends one network request** per run, and says nothing when
  it gets no answer. `--json` never sends it, so the bootstrap script's read of
  the report keeps its timing.
- **A clone whose remote is not on GitHub gets no notice.** Upgrade still
  pulls its upstream, but chef never says when it is ahead. A detached HEAD or
  a branch with no upstream gets none either, and there `git pull` has nothing
  to fast-forward from.
- **The question reads only the clone's own config file.** It does not apply
  `url.<base>.insteadOf`, `include` or `includeIf`, `config.worktree`, or
  several `branch.<name>.merge` values, because those need git's whole
  configuration, the global files included. A clone configured that way can
  get a notice about a different branch than `git pull` uses, or none.
