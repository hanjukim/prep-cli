# ADR-0019: The GitHub repository is the home, and the self-hosted one is the record

**Date:** 2026-08-05
**Sources:** ADR-0017; the seed of 2026-08-05

## Context

This project was built on a self-hosted instance that is reachable inside one
network only. The people this tool is handed to are not on that network.
Whatever is decided here, the repository they can reach is the GitHub one.

The `curl` one-liner and `PREP_REPO` both name the GitHub repository's `main`.
So if the work happened anywhere else, **a change that lands there would reach
nobody running the script** until somebody copied it across. A step that has to
be remembered fails quietly, and it fails in the worst place: the history says
the fix landed, while the machine being set up still receives the old file.

The GitHub repository starts from one `git archive` of the tree (see
Considered Options). It shares no commit with the self-hosted one, and carries
none of its history.

## Decision

**The GitHub repository is where the work happens. The self-hosted repository
takes no commits and stays as the record.**

1. **The GitHub repository is not a copy of anywhere else.** Branches, pull
   requests and issues are opened on GitHub, with `gh`.

2. **The self-hosted repository keeps what the archive deliberately did not
   carry** — the history, and the issues every `#N` in these records points at.
   It is read, not written. Nothing there is deleted and nothing is renamed.

3. **New work is filed as GitHub issues.** `docs/agents/issue-tracker.md` and
   `AGENTS.md` name `gh`.

## Rationale

- **A publication step that a person performs is a step that gets skipped.**
  Everything else in this project is arranged so the answer is read off one
  place: the registry decides what a machine holds, the preset decides what a
  harness allows, `--json` is the contract the bootstrap script reads. Keeping
  the tool's source in one repository and its published copy in another puts a
  human act between the decision and the effect, on the one file whose whole
  purpose is that other people run it.
- **The reach argument runs one way only.** Work done on the self-hosted
  instance reaches GitHub by hand; work done on GitHub reaches everybody who
  runs the one-liner by being pushed. Only one of the two homes is where the
  audience already is.
- **Nothing that kept the history off GitHub applies to what comes next.** The
  archive was a fence around commits that already existed. New commits are
  written on the other side of it.
- **Deleting the self-hosted repository was the alternative, and it costs the
  numbers.** Every `#N` in `docs/adr/` and in `CONTEXT.md` is an issue on the
  self-hosted instance. Dropping it makes those citations unresolvable for
  everybody, including us. Keeping it read-only costs nothing and keeps every
  record whole.

## Considered Options

- **Publishing the history.** The plan was to publish the repository with its
  history, rename `main` to `alpha`, and start an orphan `beta` beside it. It
  was dropped because commit metadata the self-hosted forge wrote could be
  removed only by rewriting every commit. So the GitHub repository starts from
  one `git archive` of the tree, which has nothing in its format for a commit to
  hide in.
- **GitHub as a mirror, refilled by extract-and-commit.** Work would have stayed
  on the self-hosted instance, and each change would reach GitHub as another
  archive extracted over the tree and committed there. It was dropped because a
  hand step lets a fix land without reaching the one-liner, and writing the step
  down does not help: the failure leaves no trace at the moment it happens, and
  turns up later as a machine set up from a file nobody would recognise as
  stale.

## Consequences

- **An open issue on the self-hosted instance does not move.** The backlog there
  closed rather than migrated. Anything still wanted is opened again on GitHub
  as new work, and it takes a new number.
- **`#N` resolves on the self-hosted instance and nowhere else.**
  `docs/agents/issue-tracker.md` says so.
