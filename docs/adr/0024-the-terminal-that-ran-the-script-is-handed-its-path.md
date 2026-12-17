# ADR-0024: The terminal that ran the script is handed its PATH

**Date:** 2026-08-06
**Sources:** ADR-0009, ADR-0013, ADR-0017; a real `curl … | bash` run on WSL
that stopped at step 9; a run on a bare `macos-tahoe-vanilla:26.6.1` VM with
`touch ~/.profile` before it, on 2026-08-11; `https://bun.sh/install`

## Context

A run on WSL with Ubuntu stopped at step 9, where the script hands the GitHub
login over. From that point nothing worked until the person ran
`source ~/.bashrc` themselves.

**A rc file is read when a shell starts.** The shell reading this script started
before any of these tools existed, so every rc line `persist_on_path` writes
reaches every terminal except the one somebody is looking at. It is why the
script names `gh` by its full path at step 9, and why a run says that a new
terminal carries what it installed.

**The stop at step 9 is the one place a person is asked to work in this
terminal.** They are sent to run `gh` and then this script again. Everything
they might reach for next — `prep`, `claude`, `node`, a plain `gh` — is a name
this shell does not carry. A sentence about opening a new terminal at the end of
the run does not reach them, because the run ends before it.

**bun's installer edits a rc only when it can identify the shell.** That is
another vendor's judgement about this machine. When it goes the wrong way, a new
terminal carries `claude` and not `prep`, which step 7 links into `~/.bun/bin`.

**Which rc a shell reads depends on the shell.** A block written for bash and
asked of everybody falls through three of them:

- **zsh with no `~/.zshrc`.** zsh reads `.zshenv`, `.zprofile` and `.zshrc`, and
  never `.profile` — so a `.profile` on such an account, or one created for it,
  is a file its own shell does not open. A fresh macOS account is in that state,
  and so is anybody who ran `chsh` before writing a rc, or whose dotfiles carry
  `.profile` and leave `.zshrc` to the machine.
- **bash with a `~/.bash_profile`.** A bash login shell reads the first of
  `.bash_profile`, `.bash_login` and `.profile` that exists and stops there. On a
  machine carrying one, every line written to `.profile` is a line nothing reads.
- **fish.** It reads none of those files, and `export PATH=…` is a syntax error
  in it. Both halves would be wrong for fish: the file and the language.

## Decision

**The script hands over a PATH along with every command it hands over.**

1. **The run leaves a file, and hands back the one line that reads it.**
   `write_env_files` writes `~/.local/share/prep/env.sh` and `env.fish`, each
   carrying the same guarded block the rc files get, for both directories.
   `env_line` prints `. <path>/env.sh` — or `source <path>/env.fish` where the
   login shell is fish — at the step 9 stop and where the run ends, ahead of
   every line that names a tool, because each of those is a name the shell does
   not carry yet.

   **A file rather than the export line itself.** The line is long, differs by
   machine, and has to be read before it is trusted. A path is short, is the
   same words everywhere, and can be opened first. It is also the shape rustup,
   nvm and bun's own installers all landed on, for this same reason.

   **`~/.local/share/prep`, not `$PREP_DIR`.** `~/.local/share` is where this
   script already parks what it installs, the Node and gh trees; `$PREP_DIR` is
   a git clone, and a generated file there is an untracked file in a working
   tree. The file is written at step 4, where both directories are settled and
   before any step that can stop and hand it back.
2. **`~/.bun/bin` is persisted by this script.** `persist_on_path` is called for
   it the same way it is for `~/.local/bin`. bun's installer may write a rc line
   as well; the two do not find each other, because bun writes the directory
   through a variable and this writes what it expands to. The guard each block
   carries is what makes a shell reading both put the directory on PATH once.
3. **The step 9 stop names the way back.** The login line is followed by the
   `curl … | bash` that resumes the run, in full. It is the one stop that asks
   for two commands, and quoting only the first of them is half a handover.
4. **Opening a new terminal is offered beside the line.** It needs no paste, and
   a terminal opened after the run carries everything already. The line is the
   answer for somebody who is already standing in this terminal with work to do
   in it, which is exactly where step 9 leaves them.
5. **The login shell is read once, and both halves are driven off it.**
   `login_shell` takes the name out of `$SHELL`. Where a container or a `su` left
   it unset, it reads the password database — `getent` on Linux, `dscl` on
   macOS, which carries no `getent` — and a machine answering neither is treated
   as POSIX. It decides which rc gets created and which env file `env_line`
   names.
6. **Every rc that is already there is written to, and the login shell decides
   whether one has to be created.** The write list is `~/.bashrc`,
   `~/.bash_profile`, `~/.zshrc`, `~/.profile` and
   `~/.config/fish/config.fish`, and every file on it that exists gets the
   block. One person may run bash in one terminal and zsh in another, and this
   run installed the tools for both. **A rc file is evidence only for the shell
   that reads it**, so creation asks a narrower question: does the login shell
   read any of the files this script writes into? `shell_rc_candidates` names
   them — `.zshrc` for zsh, `config.fish` for fish, `.bashrc`, `.bash_profile`
   and `.profile` for bash, `.profile` for anything else. Where none of those
   exists, `create_default_rc` makes one: `.zshrc` for zsh, `config.fish` for
   fish, `.profile` and `.bashrc` together for bash, `.profile` for anything
   else. `.zprofile` is on neither list: zsh reads it, but this script does not
   write to it, so its being there says nothing about where this run's lines
   went.
7. **fish gets fish, everywhere it appears.** `rc_block` picks its syntax off
   the file it is writing into — `if not contains … / set -gx PATH … / end` for
   anything named `.fish`, the `case` form for everything else — so the rc and
   the env file are both written by it, and `env_line` sends a fish shell to
   `env.fish` with the word fish uses to read one.
8. **csh and tcsh get the POSIX line and no special case.** They would need a
   third syntax (`setenv`) and a fourth set of rc files, and neither macOS nor
   Debian starts anybody on one. A guess written into a rc file is worse than a
   line somebody has to adapt, so this is written down rather than attempted.

## Rationale

- **A script cannot move the shell that called it.** The environment is copied
  when the shell forks, and no call lets a process write another's. So the only
  way into that terminal is the parent shell running something itself, and the
  whole question is what it should have to run. That is not a defect to route
  around; it is the reason the closing lines are printed rather than run
  (ADR-0013 decision 5 makes the same argument about the Claude Code login).
- **Sourcing the entry point was considered and refused.** `. <(curl … )` runs
  the script in the person's own shell, which would put PATH there directly. It
  also puts `set -Eeuo pipefail`, `trap ERR` and every `exit` in this script
  there: a bootstrap that fails on a network, an apt or a login would close the
  terminal it was run from. Isolating the work in a subshell and eval-ing back
  only the PATH would recover that, and buys one line less to type in exchange
  for an entry point whose failure mode is somebody's shell. The file costs one
  short command and leaves the entry point exactly as it is.
- **The full path is the right fix for one command and does not generalise.**
  The script spells `gh` out at step 9 because the login is one line. By the
  time somebody wants `prep chef` or `claude`, writing every command out in full
  is worse than handing over the PATH once.
- **The script writes what it depends on.** Taking bun's installer at its word
  that a rc got written is the same shape as taking `command -v` at its word
  about which machine a tool belongs to, which the script already refuses
  (`scripts/CONTEXT.md`, "A tool this machine holds is one installed for this
  machine").
- **`source ~/.bashrc` was not chosen, though it is what the person ran.** It is
  wrong on three counts: it names one rc out of the several the script may have
  written to, on a machine where bun's installer wrote nothing it sources a file
  that never carried `~/.bun/bin` either, and it is the wrong file for anybody
  not running bash. The env file is this script's own, holds exactly what this
  run installed, and has a fish twin where sourcing a POSIX file would fail.
- **The write list stays wide and the creation question stays narrow.** Writing
  only to the file `$SHELL` names would be the tidier rule, and it loses the
  person who runs bash in one terminal and zsh in another. A created file is
  cheap — one guarded block — and a missing one costs every tool the run
  installed, silently, with the run reporting success.
- **fish earned a branch and csh did not.** fish is a default nowhere but a
  chosen shell in many places, and it fails loudly and immediately on the POSIX
  line — a syntax error at every new terminal. csh is chosen by very few, and
  supporting it half way, with a syntax nobody here runs, would add a file this
  script writes and cannot check.

## Considered Options

- **Create a rc only when no rc exists at all.** A rc is evidence only for the
  shell that reads it: a zsh account with a `.profile` and no `.zshrc` has a rc,
  so nothing is created, and zsh reads neither file. A bare macOS VM seeded with
  `touch ~/.profile` showed it — every terminal opened afterwards carried none of
  what the run installed — while neither stock image could, one having no rc at
  all and the other a `.profile` linked to `.zprofile`.

## Consequences

- A run that stops at step 9 hands back three lines: the login, the way back,
  and the file to read so both work by name in that terminal.
- A finished run says the same thing once, ahead of the commands it names.
- `~/.local/share/prep/env.sh` and `env.fish` are files this script owns. Every
  run rewrites them whole rather than appending, since each run knows all of
  what belongs in them.
- `prep` is on PATH in a new terminal whether or not bun's installer identified
  the shell.
- A rc file may carry two blocks for `~/.bun/bin`, one bun's and one this
  script's. A shell reading both puts the directory on PATH once, and the test
  suite holds that.
- A zsh account with no `~/.zshrc` gets one this script created, whether or not
  it carries a `.profile`. That file is read by every interactive zsh from then
  on, which is what was wanted and is also a file somebody did not ask for. It
  carries one guarded block and says who wrote it.
- A machine running two shells gets the block in both of their files. The guard
  in each keeps that from meaning the directory twice.
- The tests read the written rc back with the shell it was written for, so zsh
  and dash are checked by their own interpreters rather than by a string match.

## Verified

**A real run on the WSL machine that found this.** The same machine, the same
Ubuntu, the terminal that ran the one-liner: the file was there, and reading it
handed that terminal what the run installed.

**A bare `macos-tahoe-vanilla:26.6.1` VM, seeded with `touch ~/.profile`.** The
run created `.zshrc` and wrote both files, and a `zsh -lic` afterwards — the
shell Terminal.app starts — carried every tool the run installed. `getent` is
absent there, and `dscl` answered `zsh` for an account whose `$SHELL` was unset.

## Unverified

**fish was run, in a container rather than on a machine that has it.** No fish
is installed where this was written, so the two tests that read a fish file back
with fish stand aside there, and sh, bash, zsh, dash and ksh carry the suite.
Both fish files were executed against fish 3.7.1 by hand: sourcing each put both
directories on PATH, and sourcing each twice left them on once. What that does
not cover is a fish started as a login shell on a real machine, which reads
`config.fish` through its own startup rather than through `source`.
