# Contributing

## Running the checks

The toolchain is [bun](https://bun.sh) 1.3.14, plus `shellcheck` for the one
file that is not TypeScript. There is no build step: `prep` runs from
TypeScript source, and `package.json` points its `bin` straight at
`src/cli.ts`.

```sh
bun install                 # --frozen-lockfile in CI
bun test                    # the whole suite
bun test test/setup.test.ts # one file, while working
bunx tsc --noEmit           # types
shellcheck scripts/bootstrap.sh
```

CI runs the suite, the type checker and `bash -n scripts/bootstrap.sh` on every
push and every pull request, on every branch — three jobs, in
`.github/workflows/ci.yml`. Run them locally first; a red branch tells you
nothing you could not have known a minute earlier. `shellcheck` is a local check
only: `bash -n` finds what bash cannot parse and nothing else, and the workflow
says why the wider check is not a job.

## What the tests reach

**Nothing outside the process.** The file system, `which`, the platform name,
the home directory, and the person at the terminal all arrive as dependencies
(`RunDeps` in `src/cli.ts`), and the tests hand in fakes. That is why the suite
covers macOS and Linux without either machine, and why no test writes into a
real home directory. A change that reaches for `node:fs` or `process.platform`
inside a module has crossed a seam that exists on purpose — take the boundary as
an argument instead. One suite is the exception on purpose: the spawn
boundary's own tests in `test/pass.test.ts` start real processes — `true`,
`false`, `sleep`, never a real `gh`, `claude` or `codex` — because a fake
cannot vouch for the one module allowed to spawn (docs/adr/0026).

The report snapshots in `test/__snapshots__/` hold the exact prose a person
sees. Wording is part of the output, so a deliberate change to it updates the
snapshot in the same commit as the change that caused it.

## Where a decision goes

Two documents carry the design, and neither is a changelog.

- **`CONTEXT.md`** is the domain language: one entry per term the code is built
  out of, each with the argument for why it is that way. When a term's meaning
  changes, the entry changes with it, in the same commit. There are two of these
  — prep's at the root and the bootstrap script's in `scripts/` — and
  `CONTEXT-MAP.md` says which one a term belongs in. A term that the script uses
  and prep does not goes in the script's.
- **`docs/adr/`** holds one record per decision, numbered in the order the
  decisions were made. A record is not edited into agreement with a later one.
  When a decision is narrowed or replaced, the new record makes the argument and
  the old record's **Status** line says what happened to it, so a reader who
  lands on the old page is never told the opposite of what holds today.

Add a record when a choice would otherwise have to be re-argued from scratch by
whoever meets it next. Ordinary work does not need one.

**A record whose subject has left is deleted.** When the tool or concept a
record exists to decide about is gone from the repository and from the machine
the bootstrap script builds, the record goes, and so does the record that
removed it. With it, in the same commit:

- A decision in it that still holds and is about something else moves first, to
  the record that governs that thing.
- Every record that cites it loses the citation. A Status line that pointed at
  it says in its own words what it still needs, and a Sources line drops it.
- A record that stays drops what it says about the subject, and changes
  nothing else, so no page in `docs/adr/` names it.
- Its number is not reused, so a citation in git history still names one
  record.

A record is kept so that whoever meets its decision next does not argue it
again. Nobody meets a decision about something that is no longer here, and
every record left in `docs/adr/` is read by everyone who reads that folder. The
text stays in git history: whoever proposes bringing the thing back finds the
removal with `git log -- docs/adr/`. Everything short of that — a decision
narrowed, replaced or reversed about something still here — keeps its record
and gets a Status line.

**A change that removes a concept owes a search.** When a diff deletes a module,
a type or a term, search what is left — source comments, `scripts/`, both
`CONTEXT.md` files — for the deleted names and for the words that described
them, and put what the search found in the review. A comment that still
describes the removed thing compiles and passes, so no check will find it.

## Language

`AGENTS.md` carries the rule, and `prep setup` seeds the same rule into a
project that has none — minus its one sentence about what was written before it,
which a new project has no use for (`src/seed.ts`, docs/adr/0016). The split it
draws: English in everything this repository publishes, the reader's language in
prompts.

## Commits

One commit per change that stands on its own, with a subject in the
`type: what changed, so that why` form the log already uses:

```
fix: answer apt's own question, so a gap command installs unattended
```

Where a change has two halves and neither is the other's reason, the subject
names both instead — `docs: renumber the chain record to ADR-0017, so ADR-0016
names one record`.

The body carries the reasoning — what was wrong, what the change settles, and
what it deliberately leaves alone. The types in use are `feat`, `fix`,
`refactor`, `test`, `docs`, `ci`, and `chore`.

## Issues

`docs/agents/issue-tracker.md` names the tracker — this repository's GitHub
issues, worked with `gh` — and gives the commands for it. Every `#N` in this
repository's records is a number on the instance the project was built on
first, and resolves nowhere here (`docs/adr/0019`).
