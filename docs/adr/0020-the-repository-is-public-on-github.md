# ADR-0020: The repository is public on GitHub, under a personal account

**Date:** 2026-08-05
**Sources:** ADR-0009, ADR-0017

## Context

The first thing a person runs is a `curl` of a file served from this
repository. `raw.githubusercontent.com` carries no browser session and no `gh`
token, so if the repository is private the one-liner comes back 404 for every
reader — including the invited ones it is written for.

The chain cannot open that door from the inside. The script is what installs
`gh` and stops in front of the GitHub login (ADR-0017); the fetch that delivers
the script happens before either. Link zero has to sit outside authentication or
there is no chain.

The script also reads a contract: `prep chef --json`, built from the same tree.
A change to the contract and the change to its consumer belong in one commit,
and the commit only reaches people once it is where the one-liner points.

## Decision

**The repository is public, its home is `github.com/hanjukim/prep-cli`, and the
work happens there.**

1. **It is published.** The one-liner is a line anybody can be handed, with
   nothing in front of it and nothing after it, which is what ADR-0009 asked of
   an entry point in the first place.
2. **It is the home, not a copy of anywhere else.** Branches, pull requests and
   issues are opened on GitHub, with `gh`, so a change reaches everybody who
   runs the one-liner by being pushed.
3. **The home is a personal account.** `LICENSE` names one copyright holder,
   `package.json` names one author, and every commit has one. If an
   organisation becomes the right owner, the move is a transfer, which leaves a
   redirect behind.
4. **Two published strings name the home**, and they are the only ones:
   `SCRIPT_URL` and `PREP_REPO` in `scripts/bootstrap.sh`, quoted in `README.md`
   and in the script's own header.

## Rationale

- **A publication step that a person performs is a step that gets skipped.** A
  copy kept somewhere else puts a human act between a fix and the machines it is
  for, on the one file whose whole purpose is that other people run it. The
  failure leaves no trace when it happens and turns up later as a machine built
  from a file nobody would recognise as stale.
- **"Private" here never meant unreadable.** Whatever serves the script to the
  person handed the line serves it to anybody who has the line. What a private
  repository would actually keep is non-discoverability, and it pays for that
  with a 404 for invited accounts.
- **A second address is something for a later reader to mistake for the home.**
  A fork or archive under another owner announces itself as a copy, which is
  either false or an argument for that owner being the home instead.

## Considered Options

- **A private repository, with the script served anonymously from somewhere
  else** — a gist, a second public repository, a domain. Each splits the script
  from the contract it reads and needs a copy kept honest by a step, which is
  the failure in the first rationale point.
- **A mirror, refilled from another repository by extract-and-commit.** Dropped
  for the same reason: a fix could land without reaching the one-liner.
- **Publishing with the earlier history.** Dropped because commit metadata the
  earlier forge wrote could be removed only by rewriting every commit, so the
  repository starts from one `git archive` of the tree, a format with nowhere
  for such metadata to hide.
- **An organisation as the home.** It held the first GitHub copy, which was
  deleted rather than kept as a fork, by the third rationale point.

## Consequences

- **This cannot be undone.** A public repository can be cloned, forked and
  indexed, and making it private again takes none of that back.
- **History starts at the first commit here.** What came before it, and the
  issues that drove it, are not in this repository, and its tracker started
  empty.
- **npm is out of scope.** The chain installs prep from a clone, so publishing
  the repository publishes the tool. Whether the package is ever pushed to a
  registry is a separate question and this record does not open it.
