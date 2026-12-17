#!/usr/bin/env bash
#
# The first thing a person runs (docs/adr/0009).
#
# The terms below are defined in CONTEXT.md beside this file. prep's own
# vocabulary is the one at the repository root, and CONTEXT-MAP.md says which is
# which.
#
#   curl -fsSL https://raw.githubusercontent.com/hanjukim/prep-cli/main/scripts/bootstrap.sh | bash
#
# The line takes nothing after it, and the run asks nothing on the way. It
# builds the machine and ends at one that is ready, whose next action is
# `prep chef`. What a person works on is theirs to choose, so no project is
# asked for and none is cloned.
#
# Somebody who has never opened a terminal has a chain to cross before prep can
# run at all: a package manager, git, bun, Node, Claude Code, skillshare, and
# prep itself. prep cannot build the world that precedes it, so this script
# takes that place. It opens the chain, then hands the rest back to prep —
# `prep chef --json` names a command for every gap that is left and this script
# runs it. The tool list lives in the registry and never here (docs/adr/0009
# decision 2).
#
# The chain carries what the destination needs at run time, which is more than
# the destination's own installer knows about (docs/adr/0017):
#
#   - Claude Code is a link rather than a gap, because the machine is built to
#     work in Claude Code (docs/adr/0013). Codex is not in the chain — chef
#     names it and a person installs it.
#   - Node is a link, because the vendor's installer lays down a `claude` that
#     will not start without one and never mentions it.
#   - skillshare is a link, because it is how the skills a harness works with
#     arrive. Initialising it is a gap: it needs a skills repository only a
#     person can name.
#
# gh is not in the chain. It is a gap like ripgrep, closed at step 7 when chef
# names it. The GitHub login and the git identity are not the script's either:
# chef names both as pass items, which a person closes.
#
# Running it twice is safe, and stopping is cheap for the same reason. Every
# install is guarded by whether the binary is already here, and prep's clone by
# whether its directory is already there.

set -Eeuo pipefail

# Where prep itself is cloned from and kept. This is the repository prep is
# developed in, and it is public (docs/adr/0020), so this clone asks nothing
# of an account at all.
PREP_REPO="${PREP_REPO:-https://github.com/hanjukim/prep-cli.git}"
PREP_DIR="${PREP_DIR:-$HOME/.prep-cli}"

# The git repository a person keeps their skills in. Step 5 hands it to
# `skillshare init`, which pulls the skills and links them into every harness it
# finds. It is somebody's own and this script cannot know it, and it is not
# asked for, because its remote is usually an SSH url needing a key this machine
# may not hold yet and a machine without it still works, so a question would
# only slow every run. A run that sets it gets skillshare initialised from it,
# and a run that does not ends with the init command printed, the repository
# left for the person to fill in.
SKILLSHARE_REPO="${SKILLSHARE_REPO:-}"

# The vendor's native installer. One command covers macOS, Linux and WSL, it
# wants neither sudo nor a package manager, and it auto-updates (docs/adr/0013).
CLAUDE_INSTALL_URL="https://claude.ai/install.sh"

# The Node the harness runs on. It is pinned rather than tracking the latest
# release, so every machine this script builds carries the same one and a bad
# release cannot reach anybody before we have looked at it (docs/adr/0017).
#
# Node v24 is the active LTS line, codename Krypton; this release ships npm
# 11.16.0.
NODE_VERSION="v24.18.1"
NODE_DIST="https://nodejs.org/dist/${NODE_VERSION}"

# skillshare is pinned the same way on Linux, for the same reason; macOS takes
# brew's, as it does for Node.
SKILLSHARE_VERSION="0.38.6"
SKILLSHARE_DIST="https://github.com/runkids/skillshare/releases/download/v${SKILLSHARE_VERSION}"

# Where bun installs, which is also where bun's `link` puts prep in step 6. It
# is settled here rather than at step 3 because the env files and the ending
# name the directory too.
BUN_INSTALL="${BUN_INSTALL:-$HOME/.bun}"

# Where the run leaves a file the terminal that started it can read, since that
# is the one terminal no rc reaches (docs/adr/0024). ~/.local/share is where
# this script already parks what it installs — the Node and skillshare trees —
# and it is not $PREP_DIR, which is a git clone this would leave an untracked
# file in.
PREP_SHARE="${PREP_SHARE:-$HOME/.local/share/prep}"

# Emphasis, where there is a terminal to take it.
#
# This script ends by asking a person to do one thing, and the first line of it
# is the file that gives their terminal the tools. That block is printed among a
# screen of install output they have just watched scroll by, and everything here
# exists to keep it from being scrolled past (docs/adr/0024).
#
# A run whose output is a file or a pipe gets none of it, because escape codes
# in a log are noise rather than emphasis, and NO_COLOR is honoured because
# somebody who set it has already said so. stdout is the stream asked about,
# because the block is printed there and nothing on stderr is emphasised.
BOLD=""
REVERSE=""
RESET=""
if [ -t 1 ] && [ -z "${NO_COLOR:-}" ]; then
  BOLD="$(printf '\033[1m')"
  REVERSE="$(printf '\033[7m')"
  RESET="$(printf '\033[0m')"
fi

# The width of the rules the announcement is drawn between. Narrower than the
# 80 columns the prose is wrapped to, so the block reads as a block rather than
# as more of the same.
RULE="────────────────────────────────────────────────────────────────────"

# The step being run, so a failure can say where it stopped.
STEP="start"

# Gaps that would not close. Kept rather than fatal: a gap is something the
# machine works without, and a machine missing `fd` is no reason to stop a run
# that has everything else.
FAILED_GAPS=""

# Names that would not be linked, kept for the same reason and reported apart
# from the gaps above. A gap is closed by running the command printed with it,
# and a name nothing on this machine answers to has no such line — what it needs
# is the package looked at, not a command pasted.
FAILED_LINKS=""

step() {
  STEP="$1"
  printf '\n==> %s\n' "$1"
}

# Anything that fails stops the run and says where. A beginner reading this has
# one line to act on rather than a wall of shell output.
on_error() {
  local code=$?

  # `set -E` carries this trap into subshells, and a subshell returning non-zero
  # is usually a question being answered rather than a run going wrong: `have`
  # asks one per tool, in a `$(command -v …)`, and every tool the machine does
  # not hold answers no. `exit` there ends the subshell alone, so announcing a
  # stop would be false twice over — a bare Mac announced five and finished.
  #
  # The caller sees the code either way. It handles it, as `have` does, or it
  # fails itself and brings this trap back here, where a run can really be
  # stopped.
  if [ "$BASH_SUBSHELL" -ne 0 ]; then
    exit "$code"
  fi

  printf '\nStopped during: %s\n' "$STEP" >&2
  printf 'The last command exited with %s. Nothing after this step ran.\n' "$code" >&2
  printf 'Fix that and run this script again. It skips whatever is already installed.\n' >&2
  exit "$code"
}
trap on_error ERR

# A stop this script decided on itself, with a reason of its own.
fail() {
  printf '\nStopped during: %s\n%s\n' "$STEP" "$1" >&2
  exit 1
}

# The oldest Debian and Ubuntu releases this script drives apt on: Debian 12 and
# Ubuntu 22.04, the oldest still supported.
#
# Debian 11 and Ubuntu 20.04 are past their support windows and their apt
# carries no gh, so a run there installed the whole chain with sudo and only
# then reported gh as a gap that would not install (#52). Stopping before the
# first sudo says it while nothing has been touched. eza is missing from apt on
# both floor releases too, and there it is a gap that would not install, which
# the end of the run reports.
#
# The floor is a version number, not an LTS label, so an Ubuntu interim release
# goes on. It reads `ID` alone, so a derivative that names itself — Mint,
# Pop!_OS — is not mapped onto its base and goes on too, as does Debian testing,
# which carries no `VERSION_ID`.
#
# os-release is shell assignments by specification and is read the way its
# manual page shows, by sourcing it, in a subshell that keeps its variables out
# of this one.
#
#   $1 the os-release file
require_release_floor() {
  local id version major release floor

  [ -r "$1" ] || return 0
  # shellcheck source=/dev/null
  id="$(. "$1" && printf '%s' "${ID:-}")"
  # shellcheck source=/dev/null
  version="$(. "$1" && printf '%s' "${VERSION_ID:-}")"
  major="${version%%.*}"

  case "$id" in
    debian) release="Debian $version" floor=12 ;;
    ubuntu) release="Ubuntu $version" floor=22 ;;
    *) return 0 ;;
  esac

  case "$major" in
    '' | *[!0-9]*) return 0 ;;
  esac

  if [ "$major" -lt "$floor" ]; then
    fail "This is ${release}, older than this script runs on: Debian 12 or later, or Ubuntu 22.04 or later. Its apt carries no gh. Nothing has been installed. Upgrade the release, then run this script again."
  fi
}

# Whether this machine holds a tool, on this machine's own terms.
#
# WSL puts the Windows PATH on the Linux PATH, so `command -v` answers with
# executables under /mnt/c that belong to the other operating system. A Windows
# npm install of Claude Code answers `claude` this way, and taking it skips the
# install that belongs here and then drives somebody else's copy: a real run did
# exactly that, and ran the Windows shim under the Linux node this script had
# just put on PATH. Every tool in the chain is exposed to this, not only that
# one, so the rule lives here rather than at one step.
have() {
  local path
  path="$(command -v "$1" 2>/dev/null)" || return 1

  case "$path" in
    # A Windows drive mounted into WSL. What lives there was installed for
    # another operating system, whatever it answers to.
    /mnt/*) return 1 ;;
  esac

  [ -n "$path" ]
}

# Put a directory on PATH for the rest of this run, once however often it is
# asked for.
#
#   $1 the directory
put_on_path() {
  case ":$PATH:" in
    *":$1:"*) ;;
    *) export PATH="$1:$PATH" ;;
  esac
}

# The same, for a directory whose tool may not be installed yet.
#
# A tool an earlier run installed is on the disk, and a shell that started
# before that run carries none of the directories that run wrote into its rc
# files. So asking PATH first answers "no" about a machine that already holds
# the tool, and the step installs it over itself — which for bun means its own
# installer appending to a rc file again, every run, forever. The disk is read
# first instead, which is the shape step 1 takes for Homebrew.
#
# It is a question, not a promise: a step that needs the directory on PATH
# whatever answered its command calls `put_on_path` and does not ask.
#
#   $1 the directory
#   $2 the command that lives in it once it is installed
put_installed_on_path() {
  local dir="$1" cmd="$2"

  [ -x "$dir/$cmd" ] || return 0

  put_on_path "$dir"
}

# Node and skillshare arrive on Linux the same way: a vendor tarball, a checksum
# file published beside it, and an unpack into a versioned directory under
# ~/.local/share with symlinks into ~/.local/bin. No sudo, no distribution
# repository, no version manager (docs/adr/0017).
#
#   $1 what to call it in a message
#   $2 the tarball's file name, which is also its line in the checksum file
#   $3 the URL the tarball comes from
#   $4 the URL of the checksum file
#   $5 the directory to unpack into
#   $6 where the binaries sit inside the tarball. Node wraps its own in a top
#      directory named for the release, and skillshare's lie at the top.
#   rest: the binaries to link into ~/.local/bin
install_tarball() {
  local label="$1" file="$2" tarball_url="$3" sums_url="$4" home="$5" bin="$6"
  shift 6

  local tmp binary
  tmp="$(mktemp -d)"

  printf 'Downloading %s.\n' "$label"
  curl -fsSL -o "$tmp/$file" "$tarball_url"
  curl -fsSL -o "$tmp/checksums.txt" "$sums_url"

  # The vendor publishes a checksum for every file in the release. One that does
  # not match is not unpacked, and stops the run where it is.
  if ! (cd "$tmp" && grep " ${file}\$" checksums.txt | sha256sum -c -); then
    rm -rf "$tmp"
    fail "$label does not match the checksum its own release publishes for it. Nothing was unpacked. Try again, on a network you trust."
  fi

  # A versioned directory with symlinks into ~/.local/bin, which is the shape
  # Claude Code's own installer uses. Running again replaces that one directory
  # rather than layering a second copy over it.
  rm -rf "$home"
  mkdir -p "$home" "$HOME/.local/bin"
  # GNU tar reads the compression off the file, so .tar.xz and .tar.gz are the
  # same call here.
  tar -xf "$tmp/$file" -C "$home"
  rm -rf "$tmp"

  for binary in "$@"; do
    ln -sf "$home/$bin/$binary" "$HOME/.local/bin/$binary"
  done
}

# bun and Claude Code arrive through their vendors' own install scripts, each
# downloaded to a file and run from there with stdin closed.
#
# Piped in as `curl … | bash`, an installer is read off its stdin, and every
# command it runs inherits that stdin with the rest of the installer still in
# it. One that reads its stdin takes that rest, and the installer ends there
# with exit 0. In Claude Code's, what follows `claude install` is the failure
# handling — the explanation for an install killed by a signal, out of memory
# on Linux as a rule, and the exit with its code — so a failed install would
# pass and say nothing. From a file, the installer's text is out of every
# command's reach; /dev/null keeps this script's own text, which the one-liner
# also reads from a pipe, out of reach too.
#
# The template names TMPDIR outright, because macOS's mktemp ignores it when
# left to choose.
#
#   $1 the installer's URL
run_installer() {
  local installer status=0
  installer="$(mktemp "${TMPDIR:-/tmp}/prep-installer.XXXXXX")"

  if curl -fsSL -o "$installer" "$1"; then
    bash "$installer" </dev/null || status=$?
  else
    status=$?
  fi

  rm -f "$installer"
  return "$status"
}

# Gives a tool the name it is called by, where the package shipped another one.
#
# Debian family installs fd-find as fdfind and bat as batcat, because both names
# were taken by packages that were there first. The package is half of what a
# finished machine holds and the name is the other half: `fd` and `bat` are what
# a person types, what an alias expands to and what a repository's own
# scripts call.
#
# This is the one place that closes that half, for every renamed tool at once and
# whatever apt did with it. The link lands in ~/.local/bin — the
# directory Node, skillshare and Claude Code already land in,
# exported for this run and written into a shell rc for the ones after it. The
# script decides where a file goes and prep decides what is missing, which is the
# split every step here holds to (docs/adr/0009).
#
# stdin carries one pair per line, the canonical name and the shipped name
# separated by a tab, which is what scripts/links.ts reads out of a chef
# report. Nothing to link is an empty stdin and this loop does not run, which is
# every macOS run.
link_renamed() {
  local name shipped target
  mkdir -p "$HOME/.local/bin"

  while IFS=$'\t' read -r name shipped; do
    # A blank line is nothing to link, not a pair of empty names to ask about.
    if [ -z "$name" ] || [ -z "$shipped" ]; then
      continue
    fi

    # A machine where the name already answers is left alone. It holds the tool
    # under its own name — built from source, installed from cargo, taken from a
    # backport — and a link of ours over it would swap what somebody chose for
    # what a package renamed. A link an earlier run made answers here too, so a
    # second run writes nothing.
    if have "$name"; then
      continue
    fi

    # The shipped name is resolved into a path before anything is written. An
    # unresolved one is a package that did not install, or one that installed
    # and laid down nothing under the name this table expects; `ln -sf ""` was
    # verified to exit 0 and leave a symlink pointing at nothing, which is the
    # machine that reports itself finished and runs neither name.
    if ! have "$shipped"; then
      printf 'Nothing here answers to %s, so %s could not be linked. Carrying on.\n' \
        "$shipped" "$name" >&2
      FAILED_LINKS="${FAILED_LINKS}  ${name} (this machine has no ${shipped})"$'\n'
      continue
    fi

    target="$(command -v "$shipped")"
    ln -sf "$target" "$HOME/.local/bin/$name"
    printf 'Linked %s to %s.\n' "$name" "$target"
  done
}

# The shell a person's own terminals start.
#
# Not the shell running this script. The one-liner pipes into bash whatever they
# use, so `$0` and `$BASH_VERSION` answer for the pipe. `$SHELL` is what a login
# set out of the password database, and it survives the pipe because it is
# exported. Where it is unset — a container, a cron, a `su` that kept nothing —
# the database is read instead, and a machine answering neither is treated as
# POSIX, which is what every shell here but fish is.
login_shell() {
  local shell="${SHELL:-}"

  if [ -z "$shell" ]; then
    # Two databases, because `getent` is glibc's and macOS does not carry it.
    # A Mac keeps the record in Directory Services, where `dscl` prints it as
    # `UserShell: /bin/zsh` — a label and a value, so the value is cut out. A
    # machine answering neither leaves $shell empty, which the caller reads as
    # POSIX.
    if have getent; then
      shell="$(getent passwd "$(id -un)" 2>/dev/null | cut -d: -f7 || true)"
    elif have dscl; then
      shell="$(dscl . -read "/Users/$(id -un)" UserShell 2>/dev/null |
        awk '/^UserShell:/ { print $2 }' || true)"
    fi
  fi

  printf '%s' "${shell##*/}"
}

# Every rc file this script writes to, in the order a shell would meet them.
#
# `.bash_profile` is here because a bash login shell reads the first of
# `.bash_profile`, `.bash_login` and `.profile` that exists and stops — so on a
# machine carrying one, a line written to `.profile` is a line nothing opens.
# `config.fish` is here because fish reads none of the others and takes a syntax
# of its own (docs/adr/0024).
rc_candidates() {
  printf '%s\n' \
    "$HOME/.bashrc" \
    "$HOME/.bash_profile" \
    "$HOME/.zshrc" \
    "$HOME/.profile" \
    "$HOME/.config/fish/config.fish"
}

# The rc files, of the ones this script writes to, that this person's own shell
# reads.
#
# `rc_candidates` is the wider list, and it is wide on purpose: a machine can
# carry several shells and a PATH line in each costs nothing. This is the
# narrower question — whether anything was written where this person will meet
# it. A Mac account with a `.profile` and no `.zshrc` answers the wider question
# yes and this one no, and zsh reads neither `.profile` nor `.bashrc`.
#
# `.zprofile` is missing here for the same reason it is missing there: a shell
# reads it, but this script does not write to it, so its being present says
# nothing about where this run's lines went.
shell_rc_candidates() {
  case "$(login_shell)" in
    fish) printf '%s\n' "$HOME/.config/fish/config.fish" ;;
    zsh) printf '%s\n' "$HOME/.zshrc" ;;
    bash) printf '%s\n' "$HOME/.bashrc" "$HOME/.bash_profile" "$HOME/.profile" ;;
    *) printf '%s\n' "$HOME/.profile" ;;
  esac
}

# The rc a machine with none at all gets, named by the shell that will read it.
#
# zsh is why this is not always `.profile`: zsh reads `.zshenv`, `.zprofile` and
# `.zshrc`, and never `.profile`. A fresh macOS account and anybody who ran
# `chsh` before writing a rc are both in that state, and the file created for
# them used to be one their shell does not open.
create_default_rc() {
  case "$(login_shell)" in
    fish)
      mkdir -p "$HOME/.config/fish"
      touch "$HOME/.config/fish/config.fish"
      ;;
    zsh) touch "$HOME/.zshrc" ;;
    # Two files, because bash splits the job between them: a login shell reads
    # .profile, an interactive one reads .bashrc, and neither reads the other
    # unless a line already there says so.
    bash) touch "$HOME/.profile" "$HOME/.bashrc" ;;
    *) touch "$HOME/.profile" ;;
  esac
}

# The lines that put one directory on PATH, in the syntax that file's own reader
# takes.
#
# fish is neither POSIX nor near it: `export PATH=…` is a syntax error there,
# and its PATH is a list rather than a colon-joined string. Everything else here
# — bash, zsh, dash, ksh — reads the `case` form.
#
# Each form carries the same guard, so a shell that already has the directory
# does not put it on a second time, whoever put it there first.
#
#   $1 the rc file the lines are going into
#   $2 the directory
rc_block() {
  local rc="$1" dir="$2"

  printf '\n# Added by the prep bootstrap script.\n'

  case "$rc" in
    *.fish)
      printf 'if not contains "%s" $PATH\n' "$dir"
      printf '    set -gx PATH "%s" $PATH\n' "$dir"
      printf 'end\n'
      ;;
    *)
      printf 'case ":$PATH:" in\n'
      printf '  *":%s:"*) ;;\n' "$dir"
      printf '  *) export PATH="%s:$PATH" ;;\n' "$dir"
      printf 'esac\n'
      ;;
  esac
}

# PATH for the shells this script does not run in.
#
# Every export here lasts as long as this run. bun's installer and Claude Code's
# both edit a shell rc on their own account; the tarballs above edit nothing, so
# ~/.local/bin is the one directory no installer persists. That is the directory
# Node and skillshare land in, and a person runs them in shells that have read
# no rc of this script's making.
#
# The line goes into every rc that is already there, since which one a shell
# reads depends on the shell and on whether it is a login shell. With none there
# at all it writes ~/.profile. A rc that already carries the directory is left
# alone, so a second run of this script adds nothing.
#
#   $1 the directory to put on PATH
persist_on_path() {
  local dir="$1" rc written written_as any=0

  # A rc file may carry the directory spelled out or written through $HOME, and
  # both mean the same PATH. Either spelling counts as already done.
  written_as="$dir"
  case "$dir" in
    "$HOME"/*) written_as="\$HOME${dir#"$HOME"}" ;;
  esac

  # Nothing this person's shell reads means the lines below land in files that
  # nothing opens, so one it does read is created first. The question is about
  # that shell and not about the machine: asking whether *any* rc exists let a
  # zsh account with a `.profile` take the whole run's PATH into a file zsh
  # never opens, with `create_default_rc` sitting right there unable to fire.
  while IFS= read -r rc; do
    if [ -f "$rc" ]; then any=1; fi
  done < <(shell_rc_candidates)

  [ "$any" -eq 1 ] || create_default_rc

  while IFS= read -r rc; do
    [ -f "$rc" ] || continue
    grep -qF -e "$dir" -e "$written_as" "$rc" && continue

    rc_block "$rc" "$dir" >>"$rc"
    written="${written:+$written, }$rc"
  done < <(rc_candidates)

  [ -z "${written:-}" ] || printf 'Put %s on PATH in %s.\n' "$dir" "$written"
}

# The file the terminal that started this run can read to catch up.
#
# A rc file is read when a shell starts, and the shell reading this script
# started before any of these tools existed. So the rc lines `persist_on_path`
# writes reach every terminal except the one a person is looking at — and that
# is the terminal they are standing in when the script finishes. Telling them to
# open a new one is right and it is not enough: the ending asks for work in that
# terminal.
#
# A script cannot put anything on its parent's PATH. The environment is copied
# when the shell forks, and what this run exports dies with it, so the only way
# in is the parent shell running something itself. What it runs is this file —
# the shape rustup, nvm and bun's own installers all landed on, for this same
# reason. Handing over a file to read beats handing over a line to paste: it is
# shorter to type, it is the same words on every machine, and what it does can
# be read before it is run (docs/adr/0024).
#
# Two files, because fish is not POSIX and would answer `export PATH=…` with a
# syntax error. Each carries the guarded block `rc_block` writes into a rc, so
# reading one twice puts the directory on once.
write_env_files() {
  local env_file

  mkdir -p "$PREP_SHARE"

  for env_file in "$PREP_SHARE/env.sh" "$PREP_SHARE/env.fish"; do
    {
      printf '# Written by the prep bootstrap script.\n'
      printf '#\n'
      printf '# Reading this puts what that run installed on PATH, for the shell that\n'
      printf '# reads it. A terminal opened afterwards carries them already.\n'
      rc_block "$env_file" "$HOME/.local/bin"
      rc_block "$env_file" "$BUN_INSTALL/bin"
    } >"$env_file"
  done
}

# The one line that hands this terminal what the run installed.
#
# Named by its full path, because the shell it is pasted into has read no rc of
# this script's making and `~` is the only part of it that would still expand.
# fish reads `source` and not `.`, and reads the file written for it.
env_line() {
  case "$(login_shell)" in
    fish) printf 'source %s' "$PREP_SHARE/env.fish" ;;
    *) printf '. %s' "$PREP_SHARE/env.sh" ;;
  esac
}

# The one thing a finished run asks somebody to do, drawn so nobody scrolls past
# it.
#
# A run reports several things and exactly one of them is the next action, so
# that one is printed alone, above the heading that turns the rest into
# reference. Rules above and below mark where the install output stops and the
# instruction starts.
#
# The env line leads the commands and carries the reverse video, because it is
# the one line here that decides whether the lines under it are found at all
# (docs/adr/0024): this terminal started before any of these tools existed, and
# a shell reads its rc once. The rest of the block is the caller's — a headline
# naming the action, and the commands that perform it.
announce_next_action() {
  local headline="$1" line
  shift

  printf '\n%s\n' "$RULE"
  printf '%sNext: %s%s\n\n' "$BOLD" "$headline" "$RESET"
  printf '    %s %s %s\n' "$REVERSE$BOLD" "$(env_line)" "$RESET"
  for line in "$@"; do
    printf '      %s\n' "$line"
  done
  printf '\nThe first line hands this terminal the tools this run installed. A\n'
  printf 'terminal opened now carries them already, and needs only the rest.\n'
  printf '%s\n' "$RULE"
}

# Whether a public repository is still where it says it is. prep's own is public
# (docs/adr/0020) and this run makes no login, so the question goes to git,
# which answers without an account. What is left to guard against once
# visibility is settled for everybody is a repository that moved or was renamed.
#
# GIT_TERMINAL_PROMPT=0 is what keeps a repository that has stopped being visible
# from stopping the run at a username prompt instead of failing here.
require_repo_exists() {
  local url="$1" label="$2"

  if ! GIT_TERMINAL_PROMPT=0 git ls-remote --exit-code "$url" HEAD >/dev/null 2>&1; then
    fail "$label is at $url, and nothing answers there. That repository has been
moved, renamed or taken down. Nothing on this machine is broken. Check the url
and run this script again — everything installed so far stays installed."
  fi
}

# ---------------------------------------------------------------------------
# 1. The package manager, and git with it
# ---------------------------------------------------------------------------

step "1/7 package manager"

case "$(uname -s)" in
  Darwin) PLATFORM="macos" ;;
  Linux) PLATFORM="linux" ;;
  *) fail "This script runs on macOS and Debian-family Linux. uname says: $(uname -s)" ;;
esac

# Node and skillshare each publish one build per architecture and each spells
# the names its own way. uname is read once here and every spelling comes
# off it.
case "$(uname -m)" in
  x86_64 | amd64)
    NODE_ARCH="x64"
    SKILLSHARE_ARCH="amd64"
    ;;
  arm64 | aarch64)
    NODE_ARCH="arm64"
    SKILLSHARE_ARCH="arm64"
    ;;
  *) fail "This chain needs a 64-bit x86 or ARM machine. uname says: $(uname -m)" ;;
esac

printf 'Platform: %s (%s)\n' "$PLATFORM" "$(uname -m)"

if [ "$PLATFORM" = "macos" ]; then
  # Homebrew installs to /opt/homebrew on Apple Silicon and /usr/local on Intel,
  # and a shell that started before it has neither on PATH until a rc is read
  # again. So the disk is read before the question is asked: a machine that
  # holds brew and a terminal that has not heard about it are the same machine,
  # and asking PATH first installs Homebrew over itself — which is what a run
  # started from a shell without `path_helper` did.
  put_brew_on_path() {
    local candidate
    for candidate in /opt/homebrew/bin/brew /usr/local/bin/brew; do
      if [ -x "$candidate" ]; then
        eval "$("$candidate" shellenv)"
        break
      fi
    done
  }

  put_brew_on_path

  if have brew; then
    echo "Homebrew is already here."
  else
    # The Homebrew installer pulls in the Command Line Tools, and git arrives
    # with them — which is why step 2 only checks git rather than installing it.
    echo "Installing Homebrew. It brings the Command Line Tools, and git with them."
    NONINTERACTIVE=1 /bin/bash -c \
      "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

    # It landed a moment ago, so this shell has still never read a rc naming it.
    put_brew_on_path
  fi

  have brew || fail "Homebrew is installed but brew is not on PATH. Open a new terminal and try again."

  # Homebrew 6 asks "Do you want to proceed with the installation? [y/n]" before
  # every install and calls that mode the default. It only asks where stdin is a
  # terminal, which the one-liner's stdin is not — but a saved copy run as
  # `bash bootstrap.sh` has one, and there the run stops at step 4 forever with
  # no message and nobody to answer. A real terminal is the case this script
  # exists for, so it says yes once for the whole run.
  #
  # The installs it reaches are this script's own: `brew install node` and
  # `brew install skillshare`. Step 7 does not need it — a gap command runs as
  # `bash -c "$command" </dev/null`, so brew has nobody to ask there — but the
  # answer belongs to the run rather than to two call sites, and step 7 stays
  # covered whatever prep composes for it later (docs/adr/0009 decision 2).
  export HOMEBREW_NO_ASK=1
else
  # apt is already the system here, so there is nothing to install before it.
  have apt-get ||
    fail "No apt-get, so this is not a Debian-family system. Install git, bun, Node, Claude Code and skillshare with your own package manager, then run: prep chef"

  require_release_floor /etc/os-release

  # unzip and curl are what the bun and Claude Code installers download through;
  # a minimal image carries neither. xz-utils is what tar needs to open the Node
  # tarball in step 4. git is what step 2 goes on to check.
  echo "Installing git through apt. You may be asked for your password."
  sudo apt-get update
  sudo apt-get install -y git curl unzip xz-utils ca-certificates
fi

# ---------------------------------------------------------------------------
# 2. git actually runs
# ---------------------------------------------------------------------------

step "2/7 git"

have git ||
  fail "git is still not here after step 1. On macOS run: xcode-select --install"

# A Mac without the Command Line Tools carries /usr/bin/git anyway — a stub that
# exists to ask for the tools rather than to be git. `command -v` finds it and
# the check above passes without meaning it, so the tool has to be run before it
# counts: the stub exits 1 here, and this line is where a half-finished step 1
# stops instead of somewhere further on with git blamed for it.
#
# Its output is dropped because the stub also opens a dialog and prints its own
# refusal, and the sentence below is the one that says what to do about it.
git --version >/dev/null 2>&1 ||
  fail "git is on PATH but does not run. On macOS that is the Command Line Tools stub, which arrives without the tools themselves. Run: xcode-select --install"

git --version

# ---------------------------------------------------------------------------
# 3. bun
# ---------------------------------------------------------------------------

step "3/7 bun"

export BUN_INSTALL

# The installer writes a shell rc, which only the next shell reads, so this run
# amends PATH itself — before the question as well as after it, because a
# machine that already holds bun and a terminal that has not heard about it are
# the same machine.
put_installed_on_path "$BUN_INSTALL/bin" bun

if have bun; then
  echo "bun is already here."
else
  run_installer https://bun.sh/install
fi

# Unconditionally this time, and not only where bun came from here. Step 6 runs
# `bun link`, which puts prep in $BUN_INSTALL/bin whatever answered `bun` — so a
# machine whose bun arrived through brew needs this directory on PATH too, and
# without it step 6 fails on a prep it just linked.
put_on_path "$BUN_INSTALL/bin"

# bun's installer writes a rc of its own, and this writes one as well. It is not
# a duplicate of it in any way that costs: bun writes `$BUN_INSTALL/bin`, this
# writes the directory that expands to, so neither line finds the other and the
# guard in each keeps a shell reading both from carrying the directory twice.
# What it buys is that the directory holding prep no longer depends on another
# vendor's installer having identified this machine's shell (docs/adr/0024).
persist_on_path "$BUN_INSTALL/bin"

have bun || fail "bun is installed but not on PATH. Expected it in $BUN_INSTALL/bin"
bun --version

# ---------------------------------------------------------------------------
# 4. Node, which Claude Code runs on
# ---------------------------------------------------------------------------

step "4/7 node"

# The vendor installer in step 5 downloads a static binary and never mentions
# Node, so it succeeds on a machine that has none — and the `claude` it leaves
# behind then refuses to start. Node comes first, or the chain ends one step
# short of its destination (docs/adr/0017).

# Node, Claude Code and skillshare all land in ~/.local/bin, which a fresh shell
# does not carry. Exporting it once here serves step 5 as well (docs/adr/0013,
# PATH). The export covers this run; the rc files cover the shells that come
# after it.
export PATH="$HOME/.local/bin:$PATH"
persist_on_path "$HOME/.local/bin"

# Both directories are settled now, so the file for the terminal running this is
# written here, at the same moment the rc files get them (docs/adr/0024).
write_env_files

if have node; then
  echo "Node is already here."
elif [ "$PLATFORM" = "macos" ]; then
  # brew arrived in step 1 and is the package manager this platform already has.
  brew install node
else
  install_tarball \
    "Node ${NODE_VERSION} for linux-${NODE_ARCH}" \
    "node-${NODE_VERSION}-linux-${NODE_ARCH}.tar.xz" \
    "${NODE_DIST}/node-${NODE_VERSION}-linux-${NODE_ARCH}.tar.xz" \
    "${NODE_DIST}/SHASUMS256.txt" \
    "$HOME/.local/share/node/${NODE_VERSION}" \
    "node-${NODE_VERSION}-linux-${NODE_ARCH}/bin" \
    node npm npx
fi

have node ||
  fail "Node is installed but node is not on PATH. Expected it in $HOME/.local/bin"
node --version

# ---------------------------------------------------------------------------
# 5. Claude Code and skillshare
# ---------------------------------------------------------------------------

step "5/7 Claude Code and skillshare"

# Step 4 exported ~/.local/bin already, which would be enough for the question
# below to see a claude an earlier run installed — enough, and resting on the
# order of two steps rather than on anything this one checked. This step reads
# the disk itself, and goes on being right whatever moves.
put_installed_on_path "$HOME/.local/bin" claude

if have claude; then
  echo "Claude Code is already here."
else
  run_installer "$CLAUDE_INSTALL_URL"
fi

# ~/.local/bin is on PATH for the rest of this run either way, which is what
# lets `prep chef` at step 7 find claude; the rc file the installer edits covers
# the shells that come after (docs/adr/0013).
have claude ||
  fail "Claude Code is installed but claude is not on PATH. Expected it in $HOME/.local/bin"

# This is the line that stopped on a machine without Node, which is why step 4
# exists (docs/adr/0017).
claude --version

# The skills a harness works with. skillshare keeps a person's skills in one git
# repository and links them into every harness it finds on the machine, so the
# same skills reach a Mac and a Linux box from one place. It comes after Claude
# Code because `init` sets up the harnesses it finds, and ~/.claude exists by
# now.
#
# The binary is installed the way Node is, and like Node a failure stops the
# run: it is a pinned release checked against its own checksum file on Linux and
# brew's formula on macOS.
if have skillshare; then
  echo "skillshare is already here."
elif [ "$PLATFORM" = "macos" ]; then
  brew install skillshare
else
  install_tarball \
    "skillshare ${SKILLSHARE_VERSION} for linux-${SKILLSHARE_ARCH}" \
    "skillshare_${SKILLSHARE_VERSION}_linux_${SKILLSHARE_ARCH}.tar.gz" \
    "${SKILLSHARE_DIST}/skillshare_${SKILLSHARE_VERSION}_linux_${SKILLSHARE_ARCH}.tar.gz" \
    "${SKILLSHARE_DIST}/checksums.txt" \
    "$HOME/.local/share/skillshare/${SKILLSHARE_VERSION}" \
    "." \
    skillshare
fi

have skillshare ||
  fail "skillshare is installed but skillshare is not on PATH. Expected it in $HOME/.local/bin"
skillshare version

# What skillshare is pointed at is the person's own repository, so it is
# initialised only from one the run was given. It is `skillshare init` and never
# a config.yaml carried over from another machine: the file holds absolute paths
# and the harnesses found on the machine that wrote it, and init writes both for
# this one. `--git-root root` versions `skills/`, `agents/` and `extras/`
# together, the scope of the repository the working machine pushes; skillshare's
# default versions the skills alone.
#
# A machine that already has a config keeps it. `skillshare status` fails when
# there is none, and a second init over a working setup is not something
# this script should do to anybody. An init that fails is a gap, collected and
# printed at the end rather than ending a run that has not installed prep yet;
# one whose remote cannot be reached says so itself and still exits 0, having
# linked the remote and pulled nothing.
#
# stdin is closed for the reason step 7 closes it: this script is read from a
# pipe, so a command that reads a line eats the script behind it.
SKILLS_UNNAMED=0
if skillshare status >/dev/null 2>&1 </dev/null; then
  echo "skillshare is already set up."
elif [ -n "$SKILLSHARE_REPO" ]; then
  skillshare_init=(skillshare init --remote "$SKILLSHARE_REPO" --git-root root)
  if ! "${skillshare_init[@]}" </dev/null; then
    printf 'skillshare init did not finish. Carrying on.\n' >&2
    FAILED_GAPS="${FAILED_GAPS}  ${skillshare_init[*]}"$'\n'
  fi
else
  SKILLS_UNNAMED=1
  echo "No skills repository was named, so skillshare is left for you to set up."
fi

# ---------------------------------------------------------------------------
# 6. prep
# ---------------------------------------------------------------------------

step "6/7 prep"

# Asked before the clone, so a repository that has moved reads a sentence about
# the url rather than git's own "repository not found". This one is public and
# the run makes no login, so the question goes to git (docs/adr/0020).
require_repo_exists "$PREP_REPO" "prep"

if [ -d "$PREP_DIR/.git" ]; then
  echo "prep is already cloned at $PREP_DIR. Updating."
  git -C "$PREP_DIR" pull --ff-only
else
  git clone "$PREP_REPO" "$PREP_DIR"
fi

# bun link puts a prep symlink in bun's global bin directory, which step 3 has
# already put on PATH.
(cd "$PREP_DIR" && bun install --frozen-lockfile && bun link)

have prep || fail "prep is linked but not on PATH. Expected it in $BUN_INSTALL/bin"

# ---------------------------------------------------------------------------
# 7. The gaps prep names
# ---------------------------------------------------------------------------

step "7/7 remaining gaps"

# chef exits 1 when it finds gaps, which is the ordinary case in a bootstrap.
# The exit code is dropped and the report is what gets read.
report="$(prep chef --json || true)"
[ -n "$report" ] ||
  fail "prep chef printed nothing. Run it yourself to see why: prep chef"

commands="$(printf '%s' "$report" | bun run "$PREP_DIR/scripts/gaps.ts")"

if [ -z "$commands" ]; then
  echo "Nothing left to install."
else
  while IFS= read -r command; do
    printf '\n$ %s\n' "$command"
    # stdin is the list of commands itself, so a command that reads a line takes
    # the next install command as its answer and that tool is never installed.
    # /dev/null closes that off: whatever asks here gets end of input and fails
    # on its own, rather than quietly eating the tool behind it. The commands
    # themselves answer what apt would ask (src/registry.ts).
    #
    # Every one of them installs a package and does nothing else. What a package
    # calls the executable it lays down is settled below, in one place for all of
    # them. Running any of these again changes nothing, which is
    # what a step that runs on every bootstrap needs.
    if ! bash -c "$command" </dev/null; then
      # A tool that would not install is reported at the end rather than
      # stopping the run. The links of the chain are behind us; what is left
      # here is convenience, and the machine still works without it.
      printf 'That one did not install. Carrying on.\n' >&2
      FAILED_GAPS="${FAILED_GAPS}  ${command}"$'\n'
    fi
  done <<<"$commands"
fi

# The names the packages above did not leave behind.
#
# It runs after the installs and off the report taken before them, because the
# two names are a fact about the platform and not about this machine — what the
# installs change is whether the shipped name resolves, and that is asked inside
# the loop. So there is no second chef run here.
#
# The reader runs in its own command and the loop in this shell, rather than the
# two joined by a pipe: a pipe puts the loop in a subshell, and every failed link
# it collected would go with it when the subshell ended.
#
# Nothing catches a reader that refuses, for the reason the gap reader above is
# uncaught: it refuses only over a report that is not the contract, and a machine
# that took that quietly would report itself finished and run neither name. That
# is the silence this step exists to close, so it ends the run and names the step.
links="$(printf '%s' "$report" | bun run "$PREP_DIR/scripts/links.ts")"

if [ -n "$links" ]; then
  link_renamed <<<"$links"
fi

# ---------------------------------------------------------------------------
# What is left
# ---------------------------------------------------------------------------

# What a finished run says, and in what order.
#
# A run has several things to report — gaps that would not install, tools it
# could not name, a skills repository nobody named, a login no report can
# perform, and the command that reports the rest — and exactly one of them is
# the next action. So that one is drawn on its own above a heading that turns
# everything after it into reference, and somebody who reads the first block and
# stops has read the thing to do.
#
# The next action is `prep chef`, because what the machine still lacks is prep's
# to read and not this script's. The GitHub login and the git identity are two
# of its pass items, and the script reads neither in its own shell: the same
# knowledge in two places is two places free to drift. **prep decides and the
# script executes.**
#
# A script cannot move the shell that called it, nor log in for anybody, so every
# command here is printed rather than run, in full and ready to paste.
closing_message() {
  printf '\n==> Done\n'

  announce_next_action "see what this machine still lacks." "prep chef"

  printf '\n==> For reference\n'

  # This run's own leftovers come first: they are the only lines here about what
  # just happened rather than about what always holds.
  if [ -n "$FAILED_GAPS" ]; then
    printf '\nThese would not install. Run them yourself when you have a moment:\n'
    printf '%s' "$FAILED_GAPS"
  fi

  if [ -n "$FAILED_LINKS" ]; then
    printf '\nThese tools are installed under another name, and this run could not\n'
    printf 'give them their own. `prep chef` reports them as missing until it can:\n'
    printf '%s' "$FAILED_LINKS"
  fi

  # Step 5 installed skillshare and had no repository to point it at. The
  # command is printed with the url left to fill in, because whose skills these
  # are is the one thing this run could not know.
  if [ "$SKILLS_UNNAMED" -eq 1 ]; then
    printf '\nskillshare is installed and holds no skills yet. Point it at the git\n'
    printf 'repository your skills live in, and it pulls them and links them into\n'
    printf 'Claude Code:\n'
    printf '  skillshare init --remote "<skills repo url>" --git-root root\n'
  fi

  # The one step a script cannot take for anybody (docs/adr/0013 decision 5).
  # Somebody who ran the one-liner is looking at this terminal, not at a page
  # they would have had to find first.
  cat <<'MESSAGE'

Logging in to Claude Code is a browser step, and the first `claude` run is what
opens it. Claude Code needs a paid account: Pro, Max, Team, Enterprise or
Console. The free Claude.ai plan does not carry it, and the login turns you away
on one.

Codex is not part of this script. Install it and it asks for a login of its
own: a ChatGPT Plus, Pro, Business, Edu or Enterprise account, or an OpenAI
API key.

prep chef reports what this machine still owes you, at any time: the tools
that are missing, and the things only you can close — the GitHub login, the
git name and email every commit needs, and a login for each agent CLI
installed here.
MESSAGE
}

closing_message
