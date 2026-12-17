# ADR-0009: The entry point is a bootstrap script, and it is the only thing that changes the machine

**Date:** 2026-08-01

## Context

prep was designed against programmers. Both commands assume a person typing in a
terminal, and on a gap they print a command and leave running it to that person.
That person reads the command, pastes it, and fixes it when it fails.

The audience widened. Somebody who has never used a CLI starts vibe coding with
this tool. They set out from one prepared project.

To reach `prep setup` they first have to cross a chain — open a terminal, get a
package manager, get git and bun, fetch prep, put it on PATH. prep installs none
of it. brew is `kind: "manual"` in the registry, so it yields an install script
URL and nothing else.

That chain cannot be closed from inside prep. Nothing can build the world that
exists before it runs.

## Decision

**The entry point is a bootstrap shell script outside prep. A person runs that
one line, and the script is the only thing that changes the machine.**

1. **The script opens the chain.** It installs what has to stand before prep
   can run, then fetches prep and links it. The links and their order live in
   `scripts/bootstrap.sh`, and `scripts/CONTEXT.md` names them.
2. **Past the chain, the script does not hold the tool list.**
   `prep chef --json` yields a gap and a command per item, and the script reads
   that with bun and runs it. **prep decides, the script executes.**
   `registry.ts` stays the single answer to "what should the machine be
   holding". The links the script carries itself are the ones a run cannot do
   without: Claude Code (ADR-0013), Node and gh (ADR-0017), and skillshare
   (`scripts/CONTEXT.md`).
3. **The script owns the order.** Open the chain, read `prep chef --json` and
   close the gaps, then clone the project and run `prep setup` in it, only if a
   repository is named.
4. **The script does not move the boundary between prep's commands.** chef
   reads and setup writes (ADR-0027). The script calls the two in order and
   decides nothing either of them decides.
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

- **Having setup take care of the machine.** That plan makes a project command
  change the machine. The first screen of a project command becomes an approval
  prompt for a package manager install, and for somebody whose machine is
  already set up, a machine check gets bolted onto the front of every run. It
  was dropped for that.

## Consequences

- A beginner types one command, and answers what the script asks.
- **prep has no reason to start a process.** Changing the machine collapses onto
  the script alone.
- Harness login stays a person's step. The first `claude` run authenticates
  through a browser, which the script cannot do for anybody. At least one
  manual step is left for a beginner, and the script names it.
- The `--json` contract becomes something the script depends on. Change the
  shape of guidance and the script breaks.
