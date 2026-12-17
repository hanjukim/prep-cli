# prep-cli

A personal CLI that reads the machine coding agents are worked on and names what
it lacks. It reads, decides and reports, and writes nothing.

The terms below are prep's own, and the code they describe is in `src/`. The
bootstrap script that installs prep keeps its vocabulary in `scripts/CONTEXT.md`
beside it, and `CONTEXT-MAP.md` says which of the two a piece of work needs.

## Language

**chef** (subcommand):
`prep chef [--json]`. The subcommand that reads the machine: it reports,
and changes nothing. The question it answers is **what is missing** — the
machine's **gaps** and its **pass** items.

**prep's part is the machine.** Getting a new one to the point where work can
start, and saying what it still lacks, is the whole job. What a project's
`AGENTS.md` or `CLAUDE.md` says, which skills write it, and which plugins a
project runs are the person's choices, so prep reads no project and writes into
none. chef takes no path, because a path it accepted would read as a project
having been looked at: a path after `chef` is refused with the usage text.

**Changing the machine is the bootstrap script's alone.** For each gap chef
yields a command or a documentation link and runs neither; the script reads
`--json` and does the running (docs/adr/0009). One actor executes because two
would one day disagree, and on that day nobody could tell which one left the
machine as it is. A prep that runs nothing never asks for `sudo`, which the
Linux install commands need, and it is the same read-only tool on macOS as on
Linux. A chef that installed a missing harness once a person approved was tried
and dropped: it was a second executor, it stopped short of the tools whose
commands need `sudo`, and it offered installs on one platform and not the
other. Beyond walking PATH, the only processes prep starts are the **pass**
checks, and a test holds that `pass.ts` is the one source file that starts any.

**The name is the kitchen's, and so is the register around it.** `prep` is prep
work, the mise somebody does before service, and **pass** is the shelf a finished
plate goes on for someone else to pick up — which is what makes that entry
readable at all. A chef is the person who knows the whole kitchen and can say
what is missing before service, which is this subcommand's job.

It was first called `doctor`, a name from a clinic: somebody visits a sick
machine and says what is wrong. The kitchen's word replaced it because the
report's own vocabulary leans on that register — a chef counts what is still on
the pass. **The old name is gone from everything that runs and from the
records.** The old spelling was removed rather than kept working, so
`prep doctor` is refused like any other unknown word.
_Avoid_: doctor, check, audit, lint

**upgrade** (subcommand):
`prep upgrade`. It finds prep's directory and prints the lines that update it,
the two the bootstrap script's prep step runs, then names `prep chef` as the
next action, because a newer prep may name gaps the old one did not. It runs
neither line. Changing the machine is the bootstrap script's alone (→ **chef**),
and a prep that pulled its own code would be the second executor that rule keeps
out. A test holds the printed lines to the prep step's, so the two cannot drift.

**The trust is the install's.** The lines fast-forward from the clone's own
origin, and only when a person runs them: `--ff-only` refuses rewritten history
rather than merging it. upgrade asks no remote whether prep is out of date,
since asking is a network process, and reads no branch or working-tree state,
since `--ff-only` refuses what it cannot do. prep's directory is the one that
holds the real `src/`, found by resolving the symlinks `bun link` leaves; the
script calls it `$PREP_DIR`. With no `.git` there, as a directory or a file,
prep is not a clone: upgrade says so, points at the one-liner, and exits 2. It
takes no `--json` and no operand.
_Avoid_: self-update

**harness**:
An agent CLI the machine is built to work in. There are two, and the union
naming them is closed: `claude-code` and `codex`. A harness sits in the same
registry as every other tool, set apart by its tier, because the bootstrap
script does not close a harness as a gap: it installs Claude Code as a link in
its chain and leaves Codex to a person. The **pass** table names the same ids,
to ask a login only of a harness this machine holds.
_Avoid_: adapter, backend

**check result**:
What chef read about one registry entry: its id, its status, the binary
actually looked up, where that binary was found, the name this platform's
package ships that binary under where it is not the same one, and the
guidance that goes with it. The status is one of three — **installed**, **missing**, or **unsupported** —
and the last one means this platform has no entry for the tool, so the question
does not apply here rather than the answer being no. It is a read and nothing
else: PATH is walked with `which` and no subprocess is started. The only
processes anywhere in chef are the fixed read-only questions the **pass** items
ask.

**Installed is the whole of what a check result says about a tool.** Not usable:
whether an account stands behind it, whether it holds an identity, whether it
would succeed at the first thing somebody asks of it. Those are **pass** items
where they are asked at all, and the split is the boundary of what PATH can
answer — `gh` on PATH with no login is installed, and it is reported the same
way whichever it is. A tool prep can find and
cannot vouch for is reported as found, and what it cannot vouch for is a row of
its own.

**gap**:
An entry this machine does not hold — a check result whose status is missing. An
unsupported entry is not a gap: another OS's package manager is not this
machine's concern. A missing prerequisite is the gap that invalidates the
others' advice where it runs through the package manager that is not there: the
report keeps those gap lines and takes their commands back. A command that
stands alone — a vendor's installer, `xcode-select --install` — stays on its
line, because it works without the package manager. Only where something was
taken back does the report warn and ask for the package manager first; a gap
list that stands alone is sent to its own commands. Any gap at all makes chef
exit 1, which is an observation and not a failure — a tool error is 2. What
separates a gap from a **pass** item is who may close it: the bootstrap script
closes a gap by running its command, and a pass item is closed by the person or
not at all.

**pass**:
What chef reads as absent but must not close: a GitHub login, a git identity,
and a login per installed harness. prep's own name comes from a kitchen, and
this is the first term to lean on that register — the pass is the shelf a
finished plate waits on for someone else to pick up. prep reads, decides, plates
the command, and a person takes it; no script ever does.

**Closed by a person's hands, or a person's decision.** A browser login is the
first kind: nobody can perform it on somebody's behalf. A git identity is the
second: anything could set it, and which name and email go on somebody's
commits is theirs to choose. Both are what separates a pass item from a
**gap**, which the bootstrap script closes by running its command.

**Every row is answered by a fixed read-only question** — `gh auth status`,
`git config --get` — written in the registry beside the item as a fixed argv and
run without a shell. That table is the whole of what chef may start: no entry,
no process, and `pass.ts` is the one module that spawns. The answer is the exit
code and nothing else: the output is discarded at the spawn, never opened, so the
account name a login check knows cannot reach the report or `--json`. An item
is **ready**, **missing**, or **unknown** — unknown meaning the check could not
be asked, past its 5-second ceiling or with no binary to ask, and then the
report names the check command so a person can ask it themselves. The harness
rows are asked only of harnesses this machine holds, read off the registry's
own table.

**The owning tool is the only honest oracle.** No file answers these questions
without either reimplementing a tool's rules or opening a secret: `gh` keeps a
plaintext token where a machine has no keyring, git resolves its configuration
through includes, XDG paths and system files a second reader would drift from,
and a harness keeps its credentials wherever its vendor chose. Asking the tool
reads none of that, and its exit code is the interface it maintains.

A pass item never moves the exit code — an account nobody has opened is a
legitimate state that can last for years. `--json` carries the items under a
top-level `pass` key that `scripts/gaps.ts` never reads.
_Avoid_: account check, login gap

**renamed binary**:
The name a distribution ships a tool's executable under, when the tool's own
name was taken by a package that was there first. Debian and Ubuntu ship `bat`
as `batcat` and `fd-find` as `fdfind`; brew ships both under their own names, so
this belongs to one platform's entry in the registry and to no branch in the
code. The table records it beside that platform's guidance, and the check does
not read it.

The canonical name is what counts. It is what a person types, what an alias
expands to and what a repository's own scripts call, so the check asks for `bat`
on every platform, and a machine answering only to `batcat` is a gap like any
other — reported as one in the human report and in `--json` alike.

The package is half of what a finished machine holds and the name is the other
half, and the two halves are closed by two different things. The guidance is the
install command for the package and says nothing about a name, because guidance
is a command a person can paste. The name is made by one step of the bootstrap
script, over every renamed tool at once, in `~/.local/bin` — a directory that is
the script's and not the table's. What the table owes that step
is the shipped name, which is why `--json` carries it beside the canonical one:
a reader outside prep pairs the two without a table of its own. prep creates
neither half.
_Avoid_: alias, binary override

**guidance**:
What prep says about a gap, at one of exactly two levels: a manual note, with a
URL where there is one, or a verified command. There is no third level, because
prep closes nothing on any path (→ **chef**) — it prints a command or it
prints a note, and something else acts on it. A gap's command runs unattended:
every apt one carries `-y`, since apt asks before it pulls a dependency along and
the bootstrap script runs these with no terminal to answer on. The person
pasting the same line loses nothing by it. A harness command is the exception.
The script never takes one from the report (docs/adr/0013), so it is printed for
a person exactly as the vendor publishes it, and it may ask a question.
