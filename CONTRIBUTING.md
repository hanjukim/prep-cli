# Contributing

## Running the checks

The toolchain is [bun](https://bun.sh) 1.3.14, plus `shellcheck` for the one
file that is not TypeScript. There is no build step: `prep` runs from
TypeScript source, and `package.json` points its `bin` straight at
`src/cli.ts`.

```sh
bun install                 # --frozen-lockfile in CI
bun test                    # the whole suite
bun test test/cli.test.ts   # one file, while working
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

**Nothing outside the process.** `which`, the platform name, the pass checks,
the progress line, prep's own directory, upgrade's commands and chef's question
to GitHub all arrive as dependencies (`RunDeps` in `src/cli.ts`), and the tests
hand in fakes. That is why the suite covers macOS and Linux without either
machine, why no test asks a real `gh` whether it is logged in, and why none
starts git or bun or reaches GitHub. A change that reaches for `node:fs` or
`process.platform` inside a module has crossed a seam that exists on purpose —
take the boundary as an argument instead; the reader of git's HEAD in
`src/prep-dir.ts` takes its file reader the same way.

One suite is the exception on purpose: the pass checks' own tests in
`test/pass.test.ts` start real processes — `true`, `false`, `sleep`, never a
real `gh`, `claude` or `codex` — because a fake cannot vouch for a module that
spawns. The other two boundaries have no suite of their own:
`src/upgrade-runner.ts`, the second module allowed to spawn, would update a
real clone, and `src/compare.ts` would ask the real GitHub. Both are run by hand
against the real thing when they change, and the pull request says what was
run.

The report snapshots in `test/__snapshots__/` hold the exact prose a person
sees. Wording is part of the output, so a deliberate change to it updates the
snapshot in the same commit as the change that caused it.

## Where a decision goes

Two documents carry the design, and neither is a changelog.

- **`GLOSSARY.md`** is the domain language, prep's and the bootstrap script's
  in one file: one or two sentences per term saying what it is, and the words
  to avoid for it. It holds no argument and no implementation detail. Why the
  code is shaped as it is goes in a comment beside that code, or in a record
  when it clears the bar below. When a term's meaning changes, the entry changes
  with it, in the same commit.
- **`docs/adr/`** holds one record per decision: why it was made, since the
  code already says what it is. Every page states what holds today and nothing
  else. A record carries no change history and no Status line: a record in the
  folder is in force, and one that is not is deleted. git keeps what it said.

**A record has to clear a bar.** All three must hold:

1. **Hard to reverse.** Changing your mind later costs something real.
2. **Surprising without context.** A reader looking at the code would wonder
   why it was done this way.
3. **The result of a real trade-off.** There were alternatives, and one was
   picked for reasons.

A decision that misses any of them gets no record. The commit message answers
it, and a comment beside the code where its reader needs the reason. A record
already in the folder that misses one is deleted.

**When a decision changes, the old record goes.** A new record states the new
decision and lists the old approach under **Considered Options** — "we did
this, and dropped it, because…" — and the old record is deleted in the same
commit. When only part of a record has changed, the record is edited to state
what still holds, and the part that went is told in the new record's
Considered Options. Either way, no page is left saying what no longer holds,
and nothing in the folder narrates how it got there: `git log -- docs/adr/` does.

**A number is not reused.** The next record takes one past the highest number
ever used, so a citation in git history names one record.

**A change that removes a concept owes a search.** When a diff deletes a module,
a type, a term or a record, search what is left — source comments, `scripts/`,
`GLOSSARY.md`, the other records — for the deleted names and for the
words that described them, and put what the search found in the review. A
citation of a deleted record moves to the record that holds the decision now,
or goes. A comment that still describes the removed thing compiles and passes,
so no check will find it.

## Language

`AGENTS.md` carries the rule. The split it draws: English in everything this
repository publishes, the reader's language in prompts.

## Commits

One commit per change that stands on its own, with a subject in the
`type: what changed, so that why` form the log already uses:

```
fix: answer apt's own question, so a gap command installs unattended
```

Where a change has two halves and neither is the other's reason, the subject
names both instead — `feat: ask the read-only questions, and report what only a
person can close`.

The body carries the reasoning — what was wrong, what the change settles, and
what it deliberately leaves alone. The types in use are `feat`, `fix`,
`refactor`, `test`, `docs`, `ci`, and `chore`.

## Issues

`docs/agents/issue-tracker.md` names the tracker — this repository's GitHub
issues, worked with `gh` — and gives the commands for it (`docs/adr/0020`).
