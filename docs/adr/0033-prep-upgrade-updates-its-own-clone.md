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
Human-mode `prep chef` asks GitHub once whether main has commits the clone
lacks, and if so ends with one line saying to run `prep upgrade`. chef never
updates prep.**

1. **upgrade runs the prep step's commands.** In the clone and in order:
   `git pull --ff-only`, `bun install --frozen-lockfile`, `bun link`, with the
   terminal's own streams. The first non-zero exit stops the run, is named, and
   upgrade exits 2. A test holds upgrade's list equal to the commands the
   script's prep step runs in the clone.
2. **chef asks one question, and only in the human report.** One request to
   GitHub's compare API for main against the clone's HEAD, read from the
   clone's `.git` files without a process, held to two seconds. Only `behind`
   gives the update notice. Every other status, any error and the timeout give
   nothing. Under `--json`, for `--help`, for a usage error and in upgrade, the
   question is not asked.
3. **Nothing is cached.** The question is asked fresh on every human-mode run,
   and chef writes no file.

## Rationale

- **The clone is prep's own code, not the machine's tools.** Updating it changes
  nothing the registry names, asks for no `sudo`, and is the same three
  commands on macOS and Linux, so none of the reasons ADR-0009 gives for one
  executor apply to it.
- **Only when a person runs it.** upgrade changes the program a person is
  using, so it happens when they ask for exactly that and at no other time.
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
- **`package.json`'s version as the version question.** prep has no release
  scheme and the version does not move with main, so it would say nothing a
  person could act on.
- **`git ls-remote` as the version question.** chef would start git and reach
  the network through a process, and a changed main would read as newer even
  when the clone is ahead of it or holds it already. The compare API answers
  how the two stand from one request with no process.

## Consequences

- **A second module starts processes.** `src/upgrade-runner.ts` runs upgrade's
  fixed list, beside `src/pass.ts`, and a test fails the day a third file
  spawns.
- **Human-mode chef sends one network request** per run, and says nothing when
  it gets no answer. `--json` never sends it, so the bootstrap script's read of
  the report keeps its timing.
- **The notice and upgrade can disagree off main.** The notice compares the
  clone's HEAD with main, while `git pull --ff-only` pulls the current branch's
  upstream. On a clone checked out to another branch, upgrade can succeed and
  chef can still say main is ahead.
