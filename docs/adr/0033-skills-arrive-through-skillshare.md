# ADR-0033: Skills arrive through skillshare

**Date:** 2026-12-18
**Sources:** ADR-0017; `skillshare init --help` and
`skillshare status` at v0.38.6; the v0.38.6 release assets and their
`checksums.txt`; runs of `skillshare init` against a local bare repository under
a scratch `HOME` on 2026-12-18

## Context

The skills this project's loop runs on have to reach a new machine. On the
machine this project is worked on, they live in one git repository that
skillshare manages: skillshare keeps the repository under `~/.config/skillshare`
and links its skills into every harness it finds — `~/.claude/skills`,
`~/.agents/skills` and the rest. The mattpocock skills are some of the skills in
that repository.

skillshare's configuration cannot be carried from one machine to the next.
`config.yaml` holds absolute paths, and its targets are the harnesses found on
the machine that wrote it, so the same person's file is different on a Mac and
on a Linux box. `skillshare init` writes it for the machine it runs on. Given
`--remote`, it also links that repository and pulls its skills; given
`--git-root root`, the repository versions `skills/`, `agents/` and `extras/`
together, which is how the working machine is set up.

The repository is somebody's own, and the script cannot know it.

## Decision

**The bootstrap script installs skillshare in step 6, and initialises it only
from a repository the run was given.**

1. **Step 6 declares the official marketplace and installs no plugin.**
   `claude plugin marketplace add anthropics/claude-plugins-official` runs,
   because `prep setup` names language server plugins from that marketplace
   with a `claude plugin install` that finds nothing until it is declared. It is
   a gap: a marketplace is somebody else's file and its schema moves, and a run
   that loses the whole machine to one is the wrong trade.
2. **skillshare is installed the way gh is.** macOS takes `brew install
   skillshare`. Linux takes a pinned release, `SKILLSHARE_VERSION`, checked
   against the `checksums.txt` published beside it and unpacked by
   `install_tarball`, which takes the directory inside the tarball that holds
   the binaries, because skillshare's sit at the top and Node's and gh's under a
   release directory. A failure stops the run, as it does for gh.
3. **`SKILLSHARE_REPO` names the repository, and nothing asks for it.** A run
   that sets it runs `skillshare init --remote "$SKILLSHARE_REPO" --git-root
   root`, and an init that exits non-zero is a gap. A run that does not set it
   prints the same command under reference at the end, with `"<skills repo
   url>"` in place of the url.
4. **A machine that already has a configuration keeps it.** `skillshare status`
   fails when there is no configuration, and when it succeeds step 6 runs no
   init.
5. **No `config.yaml` is written or copied by the script.** `skillshare init`
   writes it, on the machine it describes.
6. **mattpocock/skills is the process authority, however it arrives.**
   Grilling, prototyping, writing specs, breaking work into tickets, domain
   modelling, pulling a code review together — anything that judges or
   synthesises goes to it. Narrow mechanical work with no judgement in it,
   such as locating code or a one-to-two-file edit, goes to the subagents the
   harness ships. How an agent words its replies is not something prep
   installs or seeds, and `AGENTS_SEED` names no style for it.

## Rationale

- **The script should give a new machine what the working one has.** The
  working machine has skillshare, and a new one should get it too. A route the
  working machine does not use is a difference between machines that nobody
  chose.
- **An environment variable, not a question.** Step 9 asks for the project
  because the project is what the run is for. The skills repository is a
  person's own setup, the remote is usually an SSH url that needs a key this
  machine may not hold yet, and a run without it still ends with a working
  machine. A question would add a second prompt to every run. The variable
  gives the same answer to anyone who wants the step done.
- **The install stops the run and the init does not.** A marketplace is a gap
  because it is somebody else's file and its schema moves; a real run once lost
  a machine to one. skillshare's binary is not that: it is a pinned release
  (checked against its own checksums on Linux, brew's formula on macOS), the
  same as gh, so it gets the same
  handling as gh. The init
  talks to somebody's repository over their credentials, and that is the part
  that can fail for reasons outside the run.
- **`--git-root root` is the working machine's scope.** The repository that
  machine pushes holds `skills/`, `agents/` and `extras/` at its root, so a new
  machine is initialised at the same scope. skillshare's default, `skills`,
  versions the skills alone.
- **Decision 6 lives beside the skills it is about.** One home for the
  judgement line keeps every session from deciding again, and differently,
  which side a job belongs to.

## Considered Options

- **The `mattpocock-skills` plugin, installed in step 6.** `claude plugin
  install mattpocock-skills@claude-plugins-official` carried the skills to a
  new machine. Dropped because the working machine no longer takes skills that
  way, so a new machine got them by a different route and did not get
  skillshare at all.
- **Seeding the first `claude` session with a `/plugin install` prompt.**
  Rejected because that first run is the login: the prompt would arrive before
  the person is authenticated, and a session command is not a prompt in the
  first place.

## Consequences

- `skillshare init` exits 0 when its remote cannot be reached. It links the
  remote, pulls nothing and says so itself. The run reports no gap for it,
  because the script has no exit code to read.
- `config.yaml` is not in the repository at root scope: skillshare ignores it.
  The extras, plugins, hooks and MCP entries it lists are set up again on each
  machine. That is skillshare's design and outside this script.
- A machine that has the `mattpocock-skills` plugin keeps it, since the script
  never uninstalls. `claude plugin uninstall
  mattpocock-skills@claude-plugins-official` takes it off.
- Verified against skillshare v0.38.6 under a scratch `HOME`. With no
  `SKILLSHARE_REPO`, the step ran no init and the ending printed the command.
  With one, it pulled the repository's skills and synced them to
  `~/.claude/skills`. Run again, it reported skillshare already set up and
  changed nothing. `install_tarball` unpacked and linked the Linux amd64 builds
  of skillshare and gh, and passed straight through a second time. No Linux
  machine ran the whole script.
