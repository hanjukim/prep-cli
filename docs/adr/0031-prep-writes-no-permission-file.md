# ADR-0031: prep writes no permission file

**Date:** 2026-11-13
**Sources:** `docs/codex-permissions.md`; `claude plugin enable --help`, for the
command decision 4 names

## Context

A permission file for a harness is a claim about somebody else's schema, made by
a tool that has no say in it.

- Claude Code's `.claude/settings.json` is the vendor's. The rule syntax, the
  meaning of `defaultMode`, the shape of `enabledPlugins` — every one is a thing
  the vendor changes on its own schedule, and a tool writing them finds out by
  being wrong.
- Codex is two schemas, not one. Filesystem access and command approval are
  separate there (`docs/codex-permissions.md`), so half of a shared baseline has
  no key to land in, and one line in a file prep did not write — `sandbox_mode`
  — turns a whole permission profile off.
- A preset is a judgement that ages. Which commands are routine for a node
  project is true for a year or two, and opening a command by prefix means
  arguing, entry by entry, which ends of it to close again.

**What a permission file buys is a file a person could write in a few minutes,
and then has to keep.** Both harnesses ship their own way to set permissions,
both ask on first use of a command, and a baseline written once is edited by
hand from the second day on.

## Decision

**prep writes no permission file for any harness, and changes no settings file.
What `prep setup` writes is prose: the guidance file, and the line that points
Claude Code at it.**

1. **No preset.** No deny, allow or ask list; no merge, no diff, no approval; no
   Codex profile. `prep setup` produces `AGENTS.md` where no guidance file
   stands and `CLAUDE.md` where the guidance landed in `AGENTS.md`, and nothing
   else.
2. **`prep setup` asks no question.** A run at a terminal and a run reading from
   a pipe do the same work, as `prep chef` does.
3. **The pointer is written whichever harness the machine holds.** A gate on
   harness presence would decide one line of `CLAUDE.md`, and a project is
   handed to more machines than the one it was set up on. Harness presence is
   read for one thing: which command the report offers for handing the project
   over.
4. **A plugin is recommended, never enabled.** Turning an installed plugin on is
   a command prep shows: `claude plugin enable <id> --scope project`, next to
   the install command it shows for a plugin the machine does not hold. A person
   runs either one (ADR-0010).
5. **The settings file is read, for one key.** `enabledPlugins` is what tells an
   answered plugin from one still to turn on, and without it prep would tell
   somebody to enable a plugin they switched off on purpose. Everything else in
   the file is left unread. A file that is there and is not a JSON object is a
   tool error. It is opened only where a type was recognised, the same
   condition the install record is opened under.
6. **The type marker decides one thing.** `package.json` and `pyproject.toml`
   select which plugin is named. The table lives with the plugins, because
   nothing else reads it.
7. **Recommendations are made whether or not Claude Code is installed.** With no
   file to write an entry into, what a project's type calls for is worth saying
   once, to whoever sets the project up.

## Rationale

- **The cost is continuous and the benefit is one-off.** A permission file is
  written once per project and then belongs to whoever edits it. Tracking two
  vendors' schemas is paid on every release of either, and paid in the place
  where being wrong is worst — a file that reads as closed and is not.
- **Both harnesses already answer the question.** Neither runs an unlisted
  command without asking. A baseline moves the first few prompts out of the
  first session; it closes nothing a default leaves open, except through the
  deny list.
- **The deny list is the part worth keeping, and it cannot be kept alone.**
  Closing secrets on read is the one thing here a default does not do. But a
  deny list still needs a file to live in, and a file that already stands needs
  the merge — the whole apparatus comes back for one section.
- **A report that only names commands cannot be wrong about a file.** Every
  output is either prose prep owns outright or a command the vendor documents.
  Nothing prep prints depends on the shape of a file it did not write, beyond
  one key it reads and treats as absent when it is not an object.

## Considered Options

- **A preset merged into an existing `.claude/settings.json`.** prep composed a
  deny list, an allow list, an ask list and a starting mode, merged them
  additively into a file that already stood, showed the diff, asked one question
  per conflict, and wrote nothing without approval. Dropped with the preset: the
  merge existed only to deliver a file a person writes in minutes.
- **A deny list that closes the irreversible ends of broadly allowed commands.**
  With `git` allowed by prefix, `deny` closed `git push --force` and its kind,
  and any command that printed a secret already closed as a file. Dropped
  because a deny list needs a settings file to live in, which brings the merge
  back.
- **A hand-serialised `.codex/config.toml`.** The same baseline in Codex's
  schema, written only where none stood and never merged, because prep takes no
  TOML parser and a merge without one is a guess against somebody's file.
  Dropped because half the baseline had no key to land in, and a `sandbox_mode`
  line in the person's own config turned the profile off.
- **Printing the preset for a person to paste.** Whether the whole preset or the
  deny list alone, a block prep shows is still a statement in the vendor's
  syntax. It saves the merge and keeps the cost this record is about: the schema
  still has to be followed, and a pasted block that no longer parses fails in
  somebody's settings file with prep nowhere near it.

## Consequences

- A project set up by an earlier prep keeps the files it was given. prep neither
  removes nor updates them; they are that project's settings.
- A project set up by prep starts at each harness's own defaults. Somebody who
  wants secrets closed on read writes that rule themselves, in the harness's own
  settings.
- `docs/codex-permissions.md` is research, and nothing reads it.
