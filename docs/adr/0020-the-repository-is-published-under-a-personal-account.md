# ADR-0020: The repository is published under a personal account

**Date:** 2026-08-05
**Sources:** ADR-0009, ADR-0017, ADR-0019; the tree scan of 2026-08-05

## Context

The first thing a person runs is a `curl` of a file served from the GitHub
repository. `raw.githubusercontent.com` carries no browser session and no `gh`
token, so if the repository is private the one-liner comes back 404 for every
reader — including the invited ones it is written for.

The chain cannot open that door from the inside. The script is what installs
`gh` and stops in front of the GitHub login (ADR-0017); the fetch that delivers
the script happens before either. Link zero has to sit outside authentication or
there is no chain.

Every way of keeping the repository private buys that one file an anonymous
host somewhere else — a gist, a second public repository, a domain. Each of them
splits the script from the contract it reads, and each needs a copy kept honest
by something, which is the failure ADR-0019 removes. They also all expire:
whatever holds the script has to be anonymously readable, so "private" was never
going to mean unreadable — only unindexed.

What kept this repository unpublished was about the history, not the tree. A
scan of the self-hosted history found nothing in any file at any commit; what it
returned sat in commit metadata, and the `git archive` this repository starts
from carries none of it (ADR-0019). The tree that would become public is the
tree that was already clean.

## Decision

**The repository is public, and its home is `github.com/hanjukim/prep-cli`.**

1. **It is published.** The one-liner is a line anybody can be handed, with
   nothing in front of it and nothing after it, which is what ADR-0009 asked of
   an entry point in the first place.

2. **The home is a personal account.** `LICENSE` names one copyright holder,
   `package.json` names one author, and every commit has one. The organisation
   that held the first GitHub copy was never a statement about who owns the
   work. Its repository is deleted rather than kept as a fork or an archive: a
   second copy under a dead address is something for a later reader to mistake
   for the home. If an organisation becomes the right owner, the move is a
   transfer, which leaves a redirect behind — a fork would not.

3. **Two published strings name the home**, and they are the only ones:
   `SCRIPT_URL` and `PREP_REPO` in `scripts/bootstrap.sh`, quoted in `README.md`
   and in the script's own header.

## Rationale

- **The alternative was to buy the one file an anonymous home somewhere else,
  and every version of that costs more than publishing.** The script sits in
  this repository beside the `--json` contract it consumes, so a change to the
  contract and the change to its consumer are one commit; a gist or a second
  repository splits them. Keeping the copy honest then needs a step, and a step
  performed by a person is the failure ADR-0019 removed — a fix that landed and
  never travelled, discovered later as a machine built from a file nobody would
  recognise as stale.
- **"Private" here never meant unreadable.** The URL is meant to be pasted into
  a terminal by somebody who was handed it. Any host that serves it to that
  person serves it to anybody who has the line. What was actually being kept was
  non-discoverability, and that is not what a 404 for invited accounts buys.
- **The gate was a pattern scan of the tree, recorded with its limits.** Every
  tracked file and every commit trailer was read for addresses, hostnames,
  credential prefixes and absolute paths, and only two placeholders came back;
  no dedicated scanner was run, so it finds what it has a pattern for and is a
  judgement written down, not a sign-off.
- **A fork under the organisation would have been the wrong shape twice.** The
  name is taken there, so it could not carry it; and a fork announces itself as
  a copy of somewhere else, which is either false or an argument for the
  organisation being the home instead.

## Consequences

- **This cannot be undone.** A public repository can be cloned, forked and
  indexed, and making it private again takes none of that back.
- **`#N` in these records resolves for no reader of this repository.** Every one
  of them is an issue on the self-hosted instance, as
  `docs/agents/issue-tracker.md` says. Publication widens the audience for
  records that carry unresolvable numbers; the numbers are still worth more than
  deleting the citations.
- **npm is out of scope.** The chain installs prep from a clone, so publishing
  the repository publishes the tool. Whether the package is ever pushed to a
  registry is a separate question and this record does not open it.
