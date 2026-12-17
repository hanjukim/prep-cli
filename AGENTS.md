# prep-cli

## Worktrees

Several agents work here at once and a checkout has one HEAD, so commits land on
whichever branch another session left there. Before writing anything, take a
new worktree for the task, and leave the repository root's HEAD where it is:
never check out or switch branches there.

Use your harness's own worktree tool if it has one. If a sandbox stops you from
creating a worktree, ask the user to create it, then work in the one they made.

## Records

`docs/adr/` is for a decision that is hard to reverse, surprising without
context, and the result of a real trade-off. Ordinary work — the wording of a
message, a line added to an ending, a rename — is answered by the commit message,
and by a comment beside the code where its reader needs the reason. A record
costs every later reader of `docs/adr/`, so it is written for them, and it
states only what holds today: when a decision changes, a new record states it
and the old one goes, with git keeping it. Before proposing, writing, changing
or deleting one, read **Where a decision goes** in `CONTRIBUTING.md`.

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

### Triage labels

The five default triage roles, each label named after its role. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root, for prep and the bootstrap script alike. See `docs/agents/domain.md`.
