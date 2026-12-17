# ADR-0013: The bootstrap script installs Claude Code

**Date:** 2026-08-01
**Sources:** ADR-0009, `https://code.claude.com/docs/en/setup`,
`https://developers.openai.com/codex/cli`, the installers themselves
(`https://claude.ai/install.sh`, `https://chatgpt.com/codex/install.sh`)

## Context

ADR-0009 keeps the tool list outside the script: `prep chef --json` names a
command for each gap and the script runs it. A harness does not arrive that way.
chef reports a missing one among the gaps, but the gap reader drops every
harness id, so what chef prints for it is advice to a person. Left to that
route, the chain would end without one.

The break would land on the destination itself. Somebody crosses this chain in
order to work in a harness. A bootstrap that ends without one has not partly
succeeded — it has failed.

## Decision

**The script installs Claude Code as a link in the chain, using the vendor's
native installer, and does not go through the registry for it.**

1. **Claude Code is a link, installed before prep.** A failed install stops the
   run, as every link does.
2. **The installer is `https://claude.ai/install.sh`.** The script holds that
   URL itself rather than reading a command out of `--json`.
3. **Codex is not in the chain.** chef reports it as a gap and a person
   installs it.
4. **The registry keeps its own harness entry, for the same installer.** chef
   prints the vendor's published one-liner for anybody not running the script,
   and Codex's own for Codex. The script holds the same URL and runs it from a
   file with stdin from `/dev/null`, because a run nobody watches cannot afford
   an installer that swallows its own failure handling and ends with exit 0. A
   person watches the output and meets a missing `claude` at the next step, so
   chef keeps the line the vendor's page shows. The script never reads the
   registry, so the installer's URL is held in two places; if the vendor moves
   it, both need editing.
5. **Login is handed back.** The first `claude` run authenticates through a
   browser, which the script cannot do for anybody. It installs, then names
   login as the step that is left.

## Rationale

- **A harness is not a gap, it is a link.** A gap is something the machine
  works without — a missing `fd` is an inconvenience. The machine this chain
  builds is built to work in Claude Code, so without it the chain has not
  arrived. That puts it with the links ahead of it, not with the gaps behind.
- **The native route is what the vendor recommends.** One command covers macOS,
  Linux, and WSL, it wants neither `sudo` nor a package manager, and it
  auto-updates.
- **Why Codex is left out.** Taking both doubles the browser logins for
  somebody who has never opened a terminal. One harness in the chain, the other
  named by chef, keeps the manual steps at one.
- **Running a vendor's install script was already allowed.** ADR-0009 decision
  5 put the script outside prep's own execution rules. brew and bun ship as
  install scripts too, and this is the place where a person reads a URL and
  decides to run it.

## Considered Options

- **`bun install -g`.** When its postinstall does not run, the install reports
  success and `claude` is not on PATH, so the chain breaks silently. It was
  dropped for that.
- **The brew cask.** It does not auto-update, and it exists only on macOS. It
  was dropped for both, from the script and from what chef prints.
- **chef printing the script's form.** A download to a file and a run with stdin
  from `/dev/null` would make chef's line match the script's run. It is longer,
  and a person can no longer check it against the vendor's page, for a risk
  neither installer script carries itself. Read on 2026-12-18, Codex's takes its
  answers from `/dev/tty`, and Claude Code's reads stdin only for a `[ -t 0 ]`
  test. What is left are the programs each one runs with the pipe as their
  stdin: `claude install` in Claude Code's, and in Codex's `codex --version`
  and, when it removes an older install, that install's package manager. Whether
  any of them reads stdin is not known, and nothing has failed that way. It was
  dropped for that.

## Consequences

- **One manual step is left for a beginner: login.** The run ends by naming
  it.

## PATH

**The script amends its own PATH as it installs, and then checks by name.**

Measured on macOS 15.5. The native installer puts `claude` in `~/.local/bin`, as
a symlink into `~/.local/share/claude/versions/`; bun's installer puts `bun` in
`~/.bun/bin`; Homebrew puts `brew` in `/opt/homebrew/bin` on Apple Silicon and
`/usr/local/bin` on Intel. None of those directories is on PATH in the shell
running the script, because it started before any of them existed. What the
shells after the run carry is ADR-0024's question.

So the script exports each directory the moment its installer finishes, and
confirms the binary by name before moving on. An install that reports success
while the binary stays unfindable stops the run and names the directory that was
looked in. The failure this record was written to avoid is the silent one, and
this is what makes it loud.

Checking by absolute path was the other candidate, and it does not reach far
enough: the gaps step runs `prep chef`, which finds tools by walking PATH. A
chain that kept its own links off PATH would have chef report the harness it
had just installed as a gap.
