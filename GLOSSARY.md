# prep-cli

A personal CLI that reads the machine coding agents are worked on and names what
it lacks, and the bootstrap script that builds that machine before prep exists on
it.

## Language

### prep

**chef**:
The subcommand that reads the machine, `prep chef [--json]`. It reports its
**gaps** and **pass** items, and changes nothing. Without `--json` it may end
with the **update notice**.
_Avoid_: doctor, check, audit, lint

**upgrade**:
The subcommand `prep upgrade`. It updates prep's own clone with the commands
the **bootstrap script**'s prep step runs there, and names `prep chef` as the
**next action**.
_Avoid_: self-update

**update notice**:
The one line human-mode **chef** adds to stderr after its report when the
clone's upstream, the branch **upgrade**'s `git pull` fast-forwards from, has
commits prep's clone lacks, with how many, the upstream's name and
`prep upgrade`. Absent under `--json`, where that upstream is not on GitHub,
and whenever GitHub gives no answer.
_Avoid_: update check, version warning

**harness**:
An agent CLI the machine is built to work in: `claude-code` or `codex`, and no
other.
_Avoid_: adapter, backend

**registry**:
The table of every tool a machine should hold, with each platform's **guidance**
for it. It is the one answer to what a machine should hold.

**check result**:
What **chef** read about one **registry** entry: installed, missing, or
unsupported on this platform. Installed means found on PATH and nothing more.

**gap**:
A **registry** entry this machine lacks, a **check result** of missing. The
**bootstrap script** closes it by running its **guidance**.

**pass**:
Something **chef** finds absent that only a person may close: a GitHub login, a
git identity, or a login for an installed **harness**. Each is ready, missing,
or unknown, and none moves the exit code.
_Avoid_: account check, login gap

**renamed binary**:
The name a platform's package ships a tool's executable under when the tool's
own name was taken, such as `batcat` for `bat` on Debian. A **check result**
asks for the tool's own name.
_Avoid_: alias, binary override

**guidance**:
What prep says about a **gap**: a verified command, or a manual note with a URL
where there is one. There is no third kind.

### The bootstrap script

**bootstrap script**:
`scripts/bootstrap.sh`, the one line a person runs before prep exists. It builds
the **chain**, then closes the **gaps** `prep chef --json` names. Apart from
**upgrade** updating prep's own clone, it is the only thing that changes the
machine.
_Avoid_: installer, wizard, provisioning

**chain**:
The ordered **links** from a bare machine to a working one: a package manager,
git, bun, Node, Claude Code, skillshare, and prep.

**link**:
A tool in the **chain**, installed by a command the **bootstrap script** holds
itself because the machine needs it at run time. A link that fails stops the
run, and a **gap** that fails is reported at the end.

**next action**:
The one thing a finished run tells a person to do next, drawn apart from
everything else its ending reports.
