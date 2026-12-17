# ADR-0009: The entry point is a bootstrap script, and it is the only thing that changes the machine's tools

**Date:** 2026-08-01

## Context

prep was designed against programmers. It assumes a person typing in a
terminal, and on a gap it prints a command and leaves running it to that person.
That person reads the command, pastes it, and fixes it when it fails.

The audience widened. Somebody who has never used a CLI starts vibe coding with
this tool, on a machine that holds none of it yet.

To reach `prep chef` they first have to cross a chain — open a terminal, get a
package manager, get git and bun, fetch prep, put it on PATH. prep installs none
of it. brew is `kind: "manual"` in the registry, so it yields an install script
URL and nothing else.

That chain cannot be closed from inside prep. Nothing can build the world that
exists before it runs.

## Decision

**The entry point is a bootstrap shell script outside prep. A person runs that
one line, and the script is the only thing that changes the machine's tools.**

1. **The script opens the chain.** It installs what has to stand before prep
   can run, then fetches prep and links it. The links and their order live in
   `scripts/bootstrap.sh`, and `GLOSSARY.md` names them.
2. **Past the chain, the script does not hold the tool list.**
   `prep chef --json` yields a gap and a command per item, and the script reads
   that with bun and runs it. **prep decides, the script executes.**
   `registry.ts` stays the single answer to "what should the machine be
   holding". The links the script carries itself are the ones a run cannot do
   without: Claude Code (ADR-0013), Node (ADR-0017), and skillshare
   (`scripts/bootstrap.sh`).
3. **The script owns the order.** Open the chain, then read `prep chef --json`
   and close the gaps. It asks for no project and clones none: what a person
   works on is theirs to choose.
4. **The script does not read what chef reads.** The run ends with `prep chef`
   as its next action. The GitHub login, the git identity and the harness
   logins are chef's **pass** items, and the script asks none of them in its own
   shell: the same question in two places is two answers free to drift.
5. **The script is not prep.** prep's execution rules govern what prep runs in a
   person's place, and they do not reach an install script the person runs
   themselves. The script running `sudo` does not trip over them either.

## Rationale

- **prep cannot install its own prerequisites.** The early links of the chain
  have to stand before prep runs. Every attempt to close this gap from inside
  prep hits the same wall.
- **`curl | bash` is a person running something, not prep running it.** brew and
  bun ship in that shape themselves. A person reading a URL and deciding to run
  it is a different act from a tool doing it on their behalf.
- **`--json` already yields commands.** The contract carries
  `{"kind": "command", "command": "..."}` per item. Decision 2 builds no new
  surface; it uses what is there.
- **The script knowing prep's commands is not a cost.** It already knows brew,
  bun, and git. A few more lines do not change what it is. prep's boundary, by
  contrast, is hard to restore once it goes.

## Considered Options

- **prep closing the gaps itself.** A chef that installed a missing harness once
  a person approved was tried. It was a second executor, it stopped short of the
  tools whose commands need `sudo`, and it offered installs on one platform and
  not the other. It was dropped for that.

## Consequences

- A beginner types one command, and is asked nothing on the way.
- **prep starts no process to change the machine's tools.** Its pass items ask
  fixed read-only questions, and its own clone is updated on request
  (ADR-0033). Changing the machine's tools collapses onto the script alone.
- Harness login stays a person's step. The first `claude` run authenticates
  through a browser, which the script cannot do for anybody. At least one
  manual step is left for a beginner, and the script names it.
- The `--json` contract becomes something the script depends on. Change the
  shape of guidance and the script breaks.
