# prep-cli

## Worktrees

Several agents work here at once and a checkout has one HEAD, so commits land on
whichever branch another session left there. Before writing anything, take a
new worktree for the task, and leave the repository root's HEAD where it is:
never check out or switch branches there.

Use your harness's own worktree tool if it has one. Otherwise run this from the
repository root:

```sh
git worktree add .claude/worktrees/<name> -b <branch> main
```

The path is relative, so the same line typed inside a worktree puts one worktree
inside another, and the inner one goes when the outer is removed. If a sandbox
blocks the command (it writes to `.git/worktrees`), give the line to the user to
run, then work in the worktree they made.

Either way, run `bun install --frozen-lockfile` in the new worktree before you
start.

## Records

`docs/adr/` is for a decision that is hard to reverse, surprising without
context, and the result of a real trade-off. Ordinary work — the wording of a
message, a line added to an ending, a rename — is answered by the commit message
and by the `CONTEXT.md` entry it changes. A record costs every later reader of
`docs/adr/`, so it is written for them, and it states only what holds today:
when a decision changes, the old record is deleted and git keeps it. Before
writing, changing or deleting one, read **Where a decision goes** in
`CONTRIBUTING.md`.

## Language

**English in everything this repository publishes.** Code and its comments,
identifiers, program output, commit messages, branch names, pull request
descriptions, design documents, and issues.

**The reader's language in prompts.** A prompt has one reader, and that reader
is known.

The split follows the audience: anything published cannot name its readers, and
a prompt can.

Korean documents and issues written before this rule are records, not backlog.

## Agent skills

### Issue tracker

Issues live in this repo's GitHub repository, managed with the `gh` CLI (docs/adr/0020). See `docs/agents/issue-tracker.md`.

### Domain docs

Two contexts: `CONTEXT-MAP.md` at the repo root names them and points at a glossary for each — `CONTEXT.md` for prep, `scripts/CONTEXT.md` for the bootstrap script. `docs/adr/` at the root holds the records for both. See `docs/agents/domain.md`.
