# ADR-0027: chef reads, setup writes

**Date:** 2026-08-11
**Sources:** ADR-0009

## Context

The scenario is not exotic. A project set up months ago, on a machine that has
since gone stale — a logout, a tool gone, a guidance document deleted. Setup is
done. What somebody wants is the tool whose job is to say what is missing, and
nobody reaches for the one whose job is to write files to find out. That tool is
chef, so chef has to be able to see a project.

Two facts decide the shape.

- `~/.claude/settings.json` exists on nearly every machine running Claude Code,
  and plenty of people keep `~` under git for their dotfiles. Any auto-detection
  rule strong enough to call an empty directory a project also calls the home
  directory one.
- The bootstrap script reads `prep chef --json` at step 8, before it asks for a
  project at step 9 (ADR-0009). Whatever chef reads about projects, that call
  must answer about the machine alone.

## Decision

**The axis is purpose, not scope: chef reads, setup writes. The question chef
answers is what is missing. chef reads the project it is given, and never one it
was not.**

1. **The project arrives as an argument.** `prep chef` reads the machine and
   nothing else. `prep chef <path>` reads the machine and that project. There
   is no fallback to the working directory and no detection rule — the home
   directory trap above is unavoidable otherwise, and `prep setup [path]`
   already has this shape, so a chef that found its own project would be the
   exception needing explanation.
2. **The path is reported as it was given, not resolved.** `prep setup · <root>`
   prints whatever it was handed, so a run told `.` is told `.` back by both
   subcommands and `--json` carries the same string in `root` that
   `SetupOutcome.root` carries. Resolving it in one of the two would be the
   surprise; resolving it in both is a separate decision about a shipped
   contract.
3. **The project rows join the pass table rather than forming a second one.**
   The registry holds one ordered table, each row carrying its scope. An empty
   project alternates between the two scopes as somebody walks it, so a table
   split by scope would leave a reader interleaving two lists to work out what
   comes first. `git init` leads, because nothing below it has anywhere to land.
   The machine rows follow in the order a run with no argument reports them.
4. **`pass` covers a person's decision as well as a person's hands.** A browser
   login is the first kind; `git init` is the second. Turning somebody's
   directory into a repository is theirs to choose, not a script's to take, which
   is what puts it on the pass rather than among the gaps the bootstrap script
   closes. **Not the remote** — a repository pushing nowhere is a normal way to
   work, so its absence says nothing worth printing.
5. **The handoff is read once and framed twice.** `checkHandoff(root, fs)` is a
   pure read — no process, no LLM, root and filesystem in, judgement out — so
   chef calls the same function setup calls. The rows and their wording are
   shared. What differs is the sentence around them: setup says what it has just
   written and what is still owed, chef says what this project owes. Both are
   honest, and neither report can drift from the other about a status, because
   there is one reader.
6. **setup has no pass section.** It writes files, reports what it wrote, and
   points at chef. It does nothing about anybody's accounts, so it has no "beside
   what I just wrote" context for them, and a bootstrap run that printed
   everything would say the same facts three times over — once in setup's
   report, once in the script's ending, once when the person runs chef.
7. **A project row starts nothing.** It reads one path through the same injected
   file system setup writes through. The whitelist of what chef may start
   (`CONTEXT.md`, **pass**) holds no project entry: a project row changes which
   questions the pass runner answers, not what it may run.
8. **Neither half of the project section moves the exit code.** Gaps alone do. A
   directory nobody made a repository is a legitimate state, the same as an
   account nobody opened, and `handoff` set that precedent.
9. **The reading subcommand is `chef`, and its old name is no spelling of it.**
   No alias and no deprecation window: the old name is refused like any other
   unknown word, and `test/cli.name.test.ts` keeps the old word out of `src/`,
   `scripts/` and the records. The name reaches the identifiers too
   (`ChefProject`, the `"chef"` step id, `CHEF`), and `prep setup --json`'s
   `next[].id` reads `chef`. That field is a published contract, and nothing in
   this repository reads it. **`setup` keeps its name.**

## Rationale

- **Purpose is the axis the tools are actually reached by.** Somebody with a
  broken machine and a stale project has one question — what is missing — and
  chef is the subcommand that answers it. A scope split would cut the question
  in half and make the answer depend on knowing prep's internals.
- **An argument is the only rule that cannot be wrong.** Detection has to be
  right about a directory nobody described. An argument is a person saying which
  project they mean, and the case it costs nothing on is the case that matters
  most: an empty directory somebody just made, which no marker file identifies.
- **The step 8 contract costs nothing.** That call names no path, so the project
  rows are dropped and the two project keys are never emitted. Its output is a
  machine-only report, which is a property a test holds rather than a claim.
- **The name follows the kitchen because the vocabulary leans on it.** `prep`
  is prep work, and the **pass** is legible only as the shelf a finished plate
  waits on for someone else to collect. A subcommand that reads the
  whole kitchen and says what is missing before service is a chef, and the name
  it replaced came from a clinic. Where the register would make a concept
  opaque it stops: the kitchen's word for `setup` is the mise, which is opaque
  to anybody who has not worked a line, and `prep setup` says what it does.
- **One name per concept, at the surface people type.** An alias costs one `||`
  in a dispatch and two accepted names in the glossary, which is the failure
  every `_Avoid_` line exists to prevent. The break it avoids is loud and
  immediate: the usage text names the subcommand that exists.
- **One reader is the only way two reports agree.** Duplicating the handoff
  judgement would put the same three questions in two places, and the day they
  disagreed nobody could say which was right.

## Considered Options

- **Scope as the axis: the reading subcommand looks at the machine, setup looks
  at the project.** `probe.ts` held the machine and `setup.ts` the files, and the
  split was a one-line answer to what each subcommand is for. Dropped because a
  stale project on a stale machine has one question, and scope sent it to two
  tools, one of which writes files.
- **The name `doctor`, and the axis worded "doctor diagnoses, setup writes".**
  The subcommand carried that name until it read a project it was handed. The
  diagnostic verb went with the name, because a renamed command still
  describing a diagnosis would leave the mismatch in the one sentence that
  defines the split.
- **`prep doctor` kept as an alias, or kept for a deprecation window.** Dropped
  for the one-name rule above; a window also leaves a follow-up nobody owns.

## What is given up

Purpose takes two lines where scope took one: chef reads either scope, setup
writes one. The compensation is that `prep chef <path>` needs no explanation at
all — it reports on what you pointed it at.

`--json` carries two conditional keys, `root` and `handoff`, present only where a
project was read. A conditional key is more to describe than a constant one; an
empty `handoff` on every machine-only run would be worse, because it reads as a
project that owes nothing rather than as a project nobody named.

## Consequences

- The wording of a handoff row lives in `src/report/handoff.ts`, shared by both
  reports. The framing sentence stays with each.
