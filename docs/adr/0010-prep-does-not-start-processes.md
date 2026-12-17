# ADR-0010: prep does not start processes

**Date:** 2026-08-01
**Sources:** ADR-0009, ticket #34, follow-ups #35 and #36

## Context

`prep chef` reads the machine and reports a line of guidance per gap. For a
standard tool the line is a command — `brew install fd` — and pasting it is the
whole job. That leaves the question of whether prep should run the command
itself when a person is there to approve it.

ADR-0009 made a bootstrap script the entry point. That script reads
`prep chef --json` and closes the gaps. There is already one actor that changes
the machine.

## Decision

**prep changes nothing on any path. The only processes it starts are the fixed
read-only checks the registry lists (ADR-0026).**

1. **chef reads, decides, and reports.** For each gap it yields a command or a
   documentation link, and runs neither.
2. **The report does not sort by tier.** A gap that has a command yields the
   command; `manual` guidance yields documentation. Harnesses and standard tools
   ride the same rule.
3. **The `--json` contract carries the gaps and their guidance.** The bootstrap
   script reads it and does the running.

## Rationale

- **One actor executes.** The script changes the machine, prep decides. When two
  actors do the same job, a day comes when they disagree, and on that day nobody
  can tell which one left the machine in that state.
- **The `sudo` question does not arise.** The Linux guidance for the standard
  tools is `sudo apt install ...`, and running it for somebody means asking for
  root. If prep runs nothing, prep never asks. A shell script running `sudo` is
  ordinary.
- **Read-only is the same on every platform.** A rule that installs on one
  platform and not the other makes chef a different thing on macOS from the
  chef somebody meets on Linux.
- **The claim is short and checkable.** A test holds that no source file but
  `pass.ts` starts a process, and `pass.ts` runs only the registry's fixed argv
  list.

## Considered Options

- **chef installs a missing harness on approval.** The command was `doctor`
  then. It asked once per missing harness, ran only `command` guidance, and
  re-read PATH afterwards to decide the result. It was dropped because the
  script already executes, and two executors would one day disagree. It also
  stopped short of the standard tools, whose Linux commands need `sudo`, and
  it offered installs on macOS and not on Linux.

## Consequences

- **`prep chef` changes nothing.** A person setting up a machine by hand pastes
  the commands it prints.
- Exit codes stay simple. 1 if gaps remain, 0 if none.
- The report footer hands every gap back to the person, because prep closes
  none of them.
- What to install and with which command is still the static table in
  `registry.ts`. Only the script runs those strings.
