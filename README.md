# prep

A CLI that reads the machine coding agents are worked on and says what it lacks.

**`prep chef`** reports what this machine is missing — the package manager, the
standard tools, the agent CLIs — with the command or the document that closes
each gap, and the things only you can close: the GitHub login, the git name and
email every commit needs, and a login for each agent CLI installed here.

**`prep chef` changes nothing.** Every path through it is a read, a decision,
and a report. It prints a command; a person runs it. The only processes it
starts are a handful of fixed read-only questions — `gh auth status`,
`git config --get` — and it never opens what they print. In its human report it
also asks GitHub whether a newer prep is on the branch its clone pulls from,
and says so in one line when there is.

**`prep upgrade`** changes one thing, and only when you type it: prep's own
clone.

What a project's `AGENTS.md` or `CLAUDE.md` says, which skills write it, and
which plugins it runs are yours to choose. prep reads no project and writes into
none.

## Getting started

The first thing to run is not prep. Somebody who has never opened a terminal has
a chain to cross before prep exists on their machine — a package manager, git,
bun, Node, Claude Code, skillshare, and prep itself — so a shell script takes
that place:

```sh
curl -fsSL https://raw.githubusercontent.com/hanjukim/prep-cli/main/scripts/bootstrap.sh | bash
```

Nothing goes after that line, and the run asks nothing on the way. The script
opens the chain, installs what `prep chef --json` reports missing, and ends at a
ready machine whose next action is `prep chef`. It asks for no project and makes
no login: the GitHub login and the git name and email are what `prep chef`
names for you to settle.

It runs on macOS and on Debian-family Linux. On Debian before 12 or Ubuntu
before 22.04 it stops before installing anything.

The script also installs [skillshare](https://github.com/runkids/skillshare),
which keeps your skills in one git repository and links them into Claude Code.
Name that repository ahead of the run and the script sets skillshare up from it:

```sh
curl -fsSL https://raw.githubusercontent.com/hanjukim/prep-cli/main/scripts/bootstrap.sh | SKILLSHARE_REPO="<skills repo url>" bash
```

Without it, the run ends with the `skillshare init` command to run yourself.

On a machine that already has bun, prep runs straight from a clone:

```sh
bun install
bun link          # puts `prep` on PATH
prep chef
```

## Usage

```
prep chef [--json]
prep upgrade
```

`--json` prints chef's report as data instead of prose. chef takes no path: it
reads the machine and nothing else.

`prep upgrade` updates prep's own clone with the commands the bootstrap script
runs for it — `git pull --ff-only`, `bun install --frozen-lockfile`, `bun link` —
and shows their output as it goes. It stops at the first one that fails. A
clone whose history has diverged is refused rather than merged, and git stops
before it overwrites local changes. Then run `prep chef`: a newer prep may name
gaps the old one did not.

`prep chef` ends with `This prep is N commits behind origin/main. Run: prep upgrade`
when your clone's upstream, the branch `git pull` fast-forwards it from, has
commits the clone lacks. It asks only where that upstream is on GitHub, waits at
most two seconds for the answer, says nothing when there is none, and never asks
under `--json`.

`chef` was called `doctor`, and the old spelling is not accepted — there is one
name per thing here. The register is a kitchen's, which is what makes the report's
own vocabulary read: prep is the work before service, and the **pass** is the
shelf a finished plate waits on (`GLOSSARY.md`).

Exit codes keep an observation apart from a failure:

| Code | Meaning |
| --- | --- |
| 0 | `chef` found no gaps, or `upgrade` updated prep |
| 1 | `chef` found gaps |
| 2 | tool error, or `upgrade` found no clone or one of its commands failed |

A pass item — an account nobody has opened — never moves the exit code.

## Where the reasoning lives

- **`GLOSSARY.md`** — the domain language, prep's and the bootstrap script's.
  One short definition per term.
- **The comments beside the code** — why it is shaped as it is, where no record
  is warranted.
- **`docs/adr/`** — one record per decision, in the order they were made.
- **`AGENTS.md`** — what an agent working in this repository reads first.
- **`CONTRIBUTING.md`** — how to run the checks, how the two documents above are
  kept, and where a new decision goes.

## License

MIT. See `LICENSE`.
