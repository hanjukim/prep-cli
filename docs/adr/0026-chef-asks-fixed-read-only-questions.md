# ADR-0026: chef asks fixed read-only questions

**Date:** 2026-08-06
**Sources:** ADR-0009, ADR-0010

## Context

Whether this machine has a GitHub login, a git identity, or a harness login is
a question somebody needs answered, and "prep decides and the script executes"
(ADR-0009) puts the answer with prep. Left out of prep, the bootstrap script
would ask `gh auth status` itself and name the login on its own endings, and the
one actor that is supposed to decide would not hold the decision.

These are things prep can read as absent but must not close: a browser login, a
name and email somebody has to choose. The glossary names them **pass** items,
against **gap** — the two divide on who may close them, the script for a gap
and the person for a pass item, or nobody.

ADR-0010 keeps prep from starting processes. Answering these questions without
a process means reading files, and no file answers them honestly:

- `~/.config/gh/hosts.yml` holds a plaintext token on a machine without a
  keyring. Reading it would be prep opening a secret it has no business with.
- `~/.gitconfig` alone is wrong. XDG paths, `include` directives, system config
  and repo-local settings all move the answer, and reimplementing git's
  resolution is a second implementation that drifts.
- A harness keeps its credentials wherever its vendor decided, and the location
  is not a contract.

`gh auth status` and `git config --get` read no secret, change nothing, and
answer correctly, because each is the owning tool answering for itself.

## Decision

**chef may start the fixed read-only checks the registry lists, and nothing
else.**

1. **A whitelist in the registry, beside the items.** Each check is a fixed
   argv — no shell, no argument built at run time. The table is the whole
   surface: no entry, no process.
2. **One module spawns.** `pass.ts` owns the boundary, the way `probe.ts` owns
   PATH reads. A guard test holds that no source file but `pass.ts` starts a
   process.
3. **The output is discarded at the spawn.** The checks answer with their exit
   codes; stdout and stderr are never opened. `gh auth status` prints an
   account name and `claude auth status` an email — neither exists in prep as
   data, so no account identifier can reach the report or `--json`.
4. **A ceiling of 5 seconds per check**, because `gh auth status` validates the
   token over the network and offline it waits. A check cut off, or one whose
   binary is not here, reads `unknown` and names its own command.
5. **Nothing that changes the machine.** ADR-0010's `sudo` argument and its
   "one actor executes" argument apply in full: the script is the only thing
   that changes anything, and a pass item is closed by a person or not at all.

## Rationale

- **The alternative is worse on ADR-0010's own grounds.** That decision exists
  to keep prep's story short and verifiable. Reading token files would trade
  "starts these four fixed questions" for "reads credentials", which is the
  longer story and the wrong one.
- **The owning tool is the only honest oracle.** Every file-based answer is a
  reimplementation of some tool's resolution rules, wrong the day those rules
  move. Exit codes are the interface those tools maintain.
- **The boundary stays testable.** The checks arrive through `RunDeps` the way
  `which` does, so the pass logic tests through fakes; only the spawn
  boundary's own tests start a process, none of it a real `gh`, `claude` or
  `codex`, and the one file allowed to spawn is named by a test.

## What is given up

"prep starts no process at all" would be a one-sentence guarantee. "prep starts
these fixed read-only questions" needs the table to be read to be believed. The
table is short, in one file, and covered by tests that hold every entry to fixed
plain-word argv that never performs a login.

## Consequences

- `--json` carries a top-level `pass` key. `scripts/gaps.ts` does not read it,
  so a pass item's guidance can never leak into the commands the bootstrap
  script runs.
- A pass item does not move the exit code. An account nobody has opened is a
  legitimate state that can last for years; gaps still exit 1.
- The bootstrap script's `prep chef --json` call at step 8 is safe on a fresh
  machine: it runs before the GitHub login of step 9, and with no token `gh`
  fails without touching the network.
