# prep-cli — the bootstrap script

The vocabulary of `scripts/bootstrap.sh`, the one-liner a person runs before
prep exists on their machine. The script sits outside prep on purpose
(docs/adr/0009): it shares no code with anything prep exports, and it is the
only part of this repository somebody meets before installing anything.

prep's own vocabulary — `gap`, `chef`, `harness`, `pass` and the rest — is in
`CONTEXT.md` at the root, and this file uses those terms as they are defined
there. The reverse is not true: the root glossary names this script
once. `CONTEXT-MAP.md` says which of the two to read.

## Language

**Entry point**:
The first thing a person runs. Not prep, but a bootstrap shell script that sits
outside it (docs/adr/0009). Somebody who has never used a CLI has a chain to
cross before reaching prep at all — a package manager, git, bun, Node, Claude
Code, skillshare, and prep itself. prep cannot build the world that precedes it,
so the script takes that place.

The script opens the chain and reads `prep chef --json` to close the gaps that
are left, and that is the whole run. **It asks nothing on the way, and it asks
for no project**: what a person works on is theirs to choose (**chef** in
`CONTEXT.md`), so it clones none and ends at a ready machine. The entry point
stays the single line a person can be handed, `curl … | bash`, with nothing to
paste onto the end of it and nothing it needs pinned to the front.
`SKILLSHARE_REPO` may go there, but only for a person who keeps a skills
repository, and a run without it still ends at a ready machine. On macOS the
brew installer pulls in the Command Line Tools, so git arrives with it — and
until they arrive `/usr/bin/git` is there without git being there, a stub whose
job is to ask for the tools when somebody runs it. So the step runs git rather
than looking it up: looking it up passes on a machine where the very next
command fails, and the sentence naming what to do about it sits in the branch
that could not be reached. On Linux apt is already the system, so it starts with
`sudo apt install git`.

**The oldest release the script drives apt on is the oldest still supported:
Debian 12 and Ubuntu 22.04.** Older Debian and Ubuntu releases stop at step 1,
before the first `sudo`, with a line naming the release and the floor. Debian 11
and Ubuntu 20.04 are past their support windows and their apt carries no gh, so
a run there used to install the whole chain and end with a gap it could never
close (#52). The floor is a version and not an LTS label, so an Ubuntu interim
release goes on. Only `ID` is read, so a derivative — Mint, Pop!_OS — is not
mapped onto its base and goes on as well. A floor release can still lack a
package: apt carries eza only from Debian 13 and Ubuntu 24.04, and there eza is
a gap that would not install, reported at the end like any other.

The script carries no tool list of its own — **prep decides and the script
executes.** The registry stays the single answer to what a machine should hold,
and the guidance in `--json` is the contract between the two.

The exception is the chain itself. **A link is what the destination needs at run
time, and the script installs every link with a command of its own**
(docs/adr/0013, docs/adr/0017). Claude Code is a link because the machine is
built to work in Claude Code; it comes from the vendor's native installer and
not from the registry. Node is a link because that installer lays down a
`claude` that will not start without one and never mentions it — the tarball
nodejs.org publishes, pinned and checksummed, unpacked into `~/.local` rather
than a version manager or a distribution package. gh is not a link: nothing in
the chain needs it at run time, so it is a gap like ripgrep, installed from the
registry when chef names it. Codex is not in the chain — chef names it as a gap
and a person installs it. So the Claude Code installer is named in two places:
the script holds its URL and runs it to open the chain, the registry holds the
line the report prints.

**A login is not a link, and the script makes none.** Carrying a dependency and
performing an authentication are different things: software can be installed on
somebody's behalf, and a browser login cannot (docs/adr/0017). The GitHub login
and the git identity are **pass** items, which `prep chef` names and a person
closes, so the run asks for neither and needs no account at all.

**The ending says what this run did, and leaves the machine's standing state to
prep.** It asks none of the **pass** items in its own shell and points at
`prep chef` instead (docs/adr/0009), by the rule the tool list already follows —
**prep decides and the script executes.** Two actors answering the same question
are two answers free to drift, and on the day they differ nobody can say which
read the machine. What the ending still reports is this run's own leftovers:
gaps that would not install, tools it could not give their own name, and a
skills repository nobody named. It also tells a person about the Claude Code
login: the first `claude` run authenticates through a browser, which the script
cannot do for anybody, and the ending names the account the login needs, since
Claude Code carries a paid plan only. Codex's own login is named on the ending
because the script never installs Codex, so a run ends with the machine holding
none — and a login question about a harness that is not there is the one
question chef does not ask, since its rows are gated on the harness being
installed (**pass** in `CONTEXT.md`). Once somebody installs it, chef names the
login from then on. Nothing about it is waiting on a browser this trip.

**The ending names one next action, and prints everything else as reference.** A
finished run has several things to report — gaps that would not close, tools it
could not name, a skills repository nobody named, a login no report can
perform, and the command that reports the rest — and exactly one of them is the
thing to do next. That one is the **next action**: drawn between two rules under
a `Next:` headline, with the commands that perform it and nothing else, above a
`For reference` heading that turns the rest into reference. Somebody who reads
the first block and stops has read the thing to do. The next action is
`prep chef`, an ordinary command by then, since prep is installed: **the ending
never sends anybody back through the entry point.** Re-running the one-liner
belongs to a run that stopped at a link, which resumes where it stopped; a
finished run has nothing to resume.

**The probe ahead of prep's own clone asks git.** That repository is public, so
visibility has one answer for everybody and only existence is left to ask
about, and git is the one tool on hand to ask with: gh, if it comes at all,
arrives as a gap after prep is installed. So `git ls-remote` asks it, under `GIT_TERMINAL_PROMPT=0` so a repository
that has stopped answering fails there rather than stopping the run at a
password prompt. What it guards against is a repository that moved or was
renamed.

The script is `scripts/bootstrap.sh` here, served from the GitHub repository the
one-liner names (docs/adr/0020). It sits beside the contract it reads, so a
change to `--json` and the change to its consumer are one commit.
`scripts/gaps.ts` is what reads that report — the script's own logic rather than
prep's, run under the bun the chain has just installed, which is what keeps `jq`
out of the chain. That repository is `github.com/hanjukim/prep-cli`, and it is
public, which is what makes the one-liner a line anybody can be handed: a `curl`
against a private repository comes back 404 for every reader, invited or not, so
the entry point did not work at all until this was settled. It is the home
rather than a mirror, so a change travels by being pushed to it
(docs/adr/0020).

**PATH is amended as the chain is built, and written down for the shells that
come after.** Every installer leaves its binary in a directory a fresh shell does
not carry — `~/.local/bin`, `~/.bun/bin`, `/opt/homebrew/bin`. The script exports
each directory as it goes and confirms the binary by name before moving on, so a
link that installed and cannot be found stops the run there (docs/adr/0013).

A step that installs into a directory of its own reads the disk before it asks
PATH, because a terminal that started before the last run carries none of the
directories that run wrote down. Asked the other way round, a machine that
already holds the tool answers no and the step installs it over itself —
Homebrew over Homebrew, and bun over bun with bun's own installer appending to a
rc file again every time. Node and skillshare do not need it: by the time either
is asked about, step 4 has put `~/.local/bin` on PATH, and on macOS brew answers
for both.

Reading the disk is a question and not a promise. Where a directory has to be on
PATH whatever answered for the tool, the step says so outright: `bun link` in
step 6 puts prep in bun's bin directory however bun itself arrived, so step 3
puts that directory on PATH without asking.

Exporting covers this run only. The two tarballs edit no rc at all, and the
installers that do — bun's and Claude Code's — edit one when they can identify
the shell, which is another vendor's judgement about this machine. So the script
writes both directories it exports itself, `~/.local/bin` and `~/.bun/bin`, into
every shell rc that is already there, each line guarded so a directory already on
PATH is not put on twice. bun's own line writes the directory through a variable
and this one writes what it expands to, so neither finds the other and a shell
reading both still carries it once. That is what makes the new terminal at the
end carry what this run installed — `claude` and `prep` alike (docs/adr/0024).

**Which files those are is a question about shells, not about bash.** The list is
`~/.bashrc`, `~/.bash_profile`, `~/.zshrc`, `~/.profile` and
`~/.config/fish/config.fish`. `.bash_profile` is on it because a bash login shell
reads the first of `.bash_profile`, `.bash_login` and `.profile` that exists and
stops, so a machine carrying one never reads what was written to `.profile`.
`config.fish` is on it because fish reads none of the others and answers
`export PATH=…` with a syntax error, so the block written there is fish —
`if not contains` and `set -gx PATH` — chosen off the file being written into.
Every file that exists is written to rather than the one `$SHELL` names, because
one person runs bash in one terminal and zsh in another and this run installed
the tools for both.

`$SHELL` decides one thing: which file to create where the shell it names reads
none of them. The question is about that shell rather than about the machine: an
account with a `.profile` and no `.zshrc` has a rc file, zsh opens none of the
ones this script writes into, and it gets a `.zshrc` made for it exactly as an
account with nothing at all would. Where `$SHELL` is unset — a `su`, a cron —
the password database answers instead, which is `getent` on Linux and `dscl` on
macOS, a machine that keeps the record in Directory Services and carries no
`getent` to read it with. What gets created used to be `~/.profile` always, and
zsh never reads `~/.profile` — a fresh macOS account and anybody who ran `chsh`
before writing a rc got a file their own shell does not open. So it is
`~/.zshrc` for zsh, `config.fish` for fish, `.profile` and `.bashrc` together
for bash, and `.profile` for anything else. csh and tcsh
get the POSIX line and no branch of their own: they would need a third syntax and
a fourth set of files, neither platform starts anybody on one, and a guess
written into a rc is worse than a line somebody adapts (docs/adr/0024).

**The one terminal no rc file reaches is the one running the script.** It read
its rc before any of this existed, so every name the ending hands over is one it
does not carry. Naming a command by its full path works for one command and does
not carry: by the time somebody wants `prep chef` and then `claude` in that
terminal, writing every name out in full is worse than handing the PATH over
once. A script cannot do it for them: the environment is copied when the shell
forks, so what this run exports dies with it and the only way into that terminal
is the parent shell running something itself. What it runs is a file this run
leaves at `~/.local/share/prep` — `env.sh`, or `env.fish` where the login shell
is fish, each carrying the same guarded blocks the rc files get. A path is
shorter to type than the export line, is the same words on every machine, and
can be read before it is trusted, which is the shape rustup, nvm and bun's own
installers all landed on. The script prints the one line that reads it —
`. …/env.sh` or `source …/env.fish` — where the run ends, leading the **next
action** between two rules with the command alone in reverse video, since it
arrives at the end of a screen of install output and is the one line that
decides whether the next command somebody types is found. A run whose output is
a log rather than a terminal, and a run under `NO_COLOR`, get the same words
without the escape codes. Opening a new terminal is offered beside the line: it
needs no paste, and a person who opens one needs only the commands under it
(docs/adr/0024).

**A tool this machine holds is one installed for this machine.** Every install
is guarded by whether the binary is already there, and on WSL that question has
a wrong answer available: Windows drives are mounted under `/mnt`, their
executables are on the Linux PATH, and a Windows npm install of Claude Code
answers `claude` from there. A real run took one, skipped its own install, and
ran a Windows Claude Code under the Linux Node the chain had just put on PATH —
old enough that the marketplace refused 271 of its 278 plugins.
So the guard resolves the name and reads the path back, and an executable under
`/mnt` is not an answer. The rule sits in that one guard rather than at the step
where it was found, because every link is looked up the same way. What is
already installed on this machine's own side is kept, however old: which
operating system a tool belongs to is the question, and its version number is
not.

**A name a package did not leave behind is given in one place.** Debian family
installs `fd-find` as `fdfind` and `bat` as `batcat`, and everything that
reaches for either reaches for `fd` and `bat`, so the package is half of what a
finished machine holds and the name is the other half. The
script already makes the other half for everything it unpacks itself — the last
line of the tarball install links every binary into `~/.local/bin` — and step 7
does the same for what apt installed, once, for every renamed tool at once.
Which names those are is prep's answer and not the script's:
`--json` carries the shipped name beside the canonical one, and a reader beside
the gap reader turns the report into pairs, so no tool name is written in the
script. The report it reads is the one taken before the installs, because the
two names are a fact about the platform; what the installs change is whether the
shipped name resolves, and that is asked at the moment the link would be made. A
name that already answers is left alone, so a `fd` somebody built from source
and a link an earlier run made are both kept, and a shipped name that resolves
to nothing is printed at the end rather than linked to nothing at all.

**A link stops the run, a gap does not.** The chain is what the destination
depends on, so a step that fails names itself and ends the run — and because
every install is guarded and prep's clone by whether its directory is already
there, running the script again picks up where it stopped. What comes back from
`--json` is a different kind of thing: a machine missing `fd` is an
inconvenience, so a gap that will not close is collected and printed at the end,
and the run still ends at a working machine.

**skillshare is a link and its `init` is a gap.** skillshare keeps a person's
skills in one git repository and links them into every harness it finds, which
is how the skills a harness works with reach a machine, so a new machine gets
the same route rather than a second one nobody chose. The binary is installed
the way Node is and stops the run when it fails, because it is a pinned release:
checked against its own checksums on Linux, brew's formula on macOS. The init is
what can fail for reasons outside the run — it talks to somebody's repository
over their credentials — so it is a gap, and it runs only when `SKILLSHARE_REPO`
names that repository. Nothing asks for it: it is a person's own setup, its
remote is usually an SSH url needing a key this machine may not hold yet, and a
run without it is still a working machine, so a question would be a prompt on
every run for a step most runs can do without. A run that names none ends with
the init command under reference, the url left to fill in. The script copies no
`config.yaml`: the file holds absolute paths and the harnesses found on the
machine that wrote it, so a Mac's is wrong on a Linux box, and `init` writes it
for the machine it runs on. It runs with `--git-root root` because the
repository the working machine pushes keeps `skills/`, `agents/` and `extras/`
at its root, and skillshare's default versions the skills alone. A machine where
`skillshare status` succeeds already has a configuration, and keeps it.

**Only the script changes the machine.** prep starts nothing but the fixed
read-only questions its **pass** items ask — `gh auth status`, `git config
--get` — and changes nothing on any path (**chef** and **pass** in
`CONTEXT.md`). chef reads, decides, and reports, naming a command or a
document for each gap. That is why `sudo` is not prep's question — a shell
script running it is ordinary, and a tool that only reads and reports never ends
up asking for root in the same run.

The script does not decide what prep decides. The one call it makes is
`prep chef --json`, at step 7; it executes what that reports and adds no
judgement of its own (docs/adr/0009).
_Avoid_: installer, wizard, provisioning
