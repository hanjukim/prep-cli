# ADR-0017: The chain carries what the destination needs at run time

**Date:** 2026-08-01
**Sources:** ADR-0009, ADR-0013, ADR-0020,
`https://claude.ai/install.sh`, `https://nodejs.org/dist/index.json`,
`https://github.com/cli/cli/releases`, a bare-Linux simulation run on 2026-08-01,
a real `curl … | bash` run on Linux and on WSL on 2026-08-01

## Context

ADR-0013 made Claude Code a link in the chain rather than a gap, verified the
way every other link is verified, by running the binary. Running the whole chain
on a machine with nothing on it showed that this verification is exactly where a
new person stops.

The vendor installer at `https://claude.ai/install.sh` downloads a
platform-matched static binary, checks it against a checksum, and never mentions
Node, npm or nvm. It succeeds on a machine that has no Node at all. The `claude`
it leaves behind then refuses to start, and `claude --version` — the script's
own proof that the link holds — is enough to fail. A link was missing.

The same simulation found two more places where the chain stops after real work
has already been done.

**git installs without an identity.** `user.name` and `user.email` unset is not
a problem until the first commit, which is well past the point where a script
could have asked.

**A private repository cannot be cloned without a login.** GitHub answers an
unauthenticated request for a private repository with 404 rather than 403, so
that the name does not leak. Anonymous `git clone` therefore fails for every
person who has access, and the message it fails with — repository not found —
describes the wrong problem. prep's own repository is public (ADR-0020), so its
clone asks nothing of an account. The project a person names in step 9 is
theirs to choose, and it may be private.

**The login cannot be run from inside the script.** Having the script call
`gh auth login` itself, with all three streams redirected back to `/dev/tty`, was
tried, on the reasoning that the person is at a terminal even though the
script's own stdin is the pipe. A real `curl … | bash` run on Linux stopped
there:

```
could not prompt: unexpected escape sequence from terminal
```

`gh auth login` is a full-screen prompt that drives the terminal itself, and
pointing its three streams at `/dev/tty` does not put the terminal in a state it
can drive from inside a shell reading a pipe. More redirection is not the fix.
The mistake was running an interactive login from a script at all.

A second run, on WSL, found the other half of the same problem: the login wants
to open a browser and there is none to open. The same holds on a headless VM and
over SSH without display forwarding. What still works everywhere is the device
flow gh already uses — it prints a one-time code, and the code is entered at
`https://github.com/login/device` from whatever browser the person can reach,
on the Windows side or on another machine entirely.

## Decision

**The chain carries what the destination needs at run time, not only what the
destination's own installer asks for.** Node and gh are two instances of one
rule, and the GitHub login is where the rule stops.

1. **Node is a link, installed before Claude Code and verified like every other
   link.**
2. **On Linux, Node comes from the official prebuilt tarball, unpacked into
   `~/.local`.** No sudo, no apt repository, no NodeSource key, no nvm. The
   version is pinned at **v24.18.1**, the current release of the v24 Krypton LTS
   line, which ships npm 11.16.0. The architecture is matched from `uname -m`:
   `x86_64|amd64` → `x64`, `arm64|aarch64` → `arm64`, anything else stops the
   run. The download is checked against the `SHASUMS256.txt` the release
   publishes, and a tarball that does not match is not unpacked.
3. **On macOS, Node comes from Homebrew**, which step 1 has already installed.
   On either platform, a machine that already has `node` gets nothing.
4. **gh is a link; its login is the person's.** gh is pinned at **2.97.0** and
   arrives the same way Node does: the vendor's release tarball on Linux,
   Homebrew on macOS, verified against the release's own
   `gh_2.97.0_checksums.txt`. The script never runs the login. `gh auth status`
   decides: a login already there is skipped, and no login stops the run with
   the command to go and run — `gh auth login --git-protocol https --web`, named
   by gh's full path — and the device-flow URL to fall back to when no browser
   opens. `gh auth setup-git` runs from the script once a login exists, because
   it is non-interactive and it is what makes plain HTTPS `git clone` work
   afterwards.
5. **The login sits inside the project step, on the branch that has a GitHub
   project to clone.** It comes after the project has been named and only when
   that url is on github.com. prep's own clone needs none, so a run that names
   no project meets no login, and neither does a project hosted elsewhere.
6. **A git identity is a link, and it sits after the login.**
   `ensure_git_identity` runs on the project branch and asks for a name and an
   email when `git config user.name` or `user.email` is unset, and sets them
   globally. It offers answers rather than demanding them: one `gh api user`
   call gives the account's `name`, its numeric `id` and its `login`, and the
   email is offered as `<id>+<login>@users.noreply.github.com` — the address
   GitHub itself hands out for commits, which is safe to publish and always
   correct for that account. Enter takes what is offered, and anything typed
   replaces it. A `gh api user` that cannot answer, or a project hosted outside
   github.com, leaves the step asking outright. A run with no terminal cannot
   ask, so it stops there and names the two commands to run, in the same voice
   as a link that failed.

**Carrying a dependency and performing an authentication are different things,
and the boundary of this record falls between them.** The rule at the top —
the chain carries what the destination needs at run time — is about software.
gh is software, so the chain carries it. A login is not software: it is a
person proving who they are, through a browser, to a party that is not this
machine. Nothing can be carried on their behalf. So the script's job ends at
delivering the person to the login and stopping in front of it.

ADR-0009's consequences and ADR-0013's fifth decision say the same about the
Claude Code login: a step the script cannot take is one it stops at and hands
over. The GitHub login is the same kind of step, and both are handled alike.
The difference is where they fall: the GitHub one in front of the clone that
needs it, and the Claude Code one at the end.

## Rationale

- **A verification that runs the binary is only as deep as what the binary
  needs.** ADR-0013 runs `claude --version` because an install can report
  success and leave nothing usable. That check holds only if what `claude`
  needs at run time is there, so the chain carries that as well.
- **The tarball matches how everything else in this chain arrives.** brew, bun
  and Claude Code are all a vendor build unpacked into a user directory, and
  `~/.local/bin` was already on the PATH the script exports for Claude Code. The
  same routine serves Node and gh, which is why they read alike.
- **A pin rather than latest.** Every machine this script builds carries the
  same versions, a release that breaks something cannot reach anybody before it
  has been looked at, and a checksum can be stated about a version but not about
  "whatever is newest".
- **The checksum is the vendor's, and it is checked.** Both releases publish one
  per file. Downloading over TLS and unpacking without looking would leave the
  one step where a wrong file becomes an executable in `~/.local/bin`.
- **The login sits where its clone is.** The project is asked for in step 9,
  where the answer is used, so no earlier step can know whether a project is
  coming. A login placed ahead of that question would stop a run that names no
  project in front of a login it never uses.
- **Asking for a git identity costs two lines now and a lost commit later.**
  There is no cheaper moment: the script has a terminal and the person's
  attention, and neither is true when their first commit is refused.
- **After the login there is nothing left to ask.** Behind the login the step
  reads the name and the email GitHub already holds, and on the run that follows
  a login — the ordinary run on the project branch — it passes with nothing
  typed at all.
- **The no-reply address is the right default, not a placeholder.** GitHub mints
  `<id>+<login>@users.noreply.github.com` for exactly this, attributes commits
  carrying it to the account, and reveals nothing the account has not published.
  Offering a person's real address instead would put it in every public commit
  they make, which is a decision this script has no business taking for them.
- **`gh auth setup-git` cannot replace the identity step.** It writes a
  credential helper and nothing else — `user.name` and `user.email` are
  untouched by it. The script says so in a comment, because the two steps sit
  next to each other and the next reader will wonder.
- **`gh auth setup-git` is run rather than assumed.** The credential helper is
  what lets the project clone go over plain HTTPS, and a login made some other
  way — an environment token, an older gh — may never have written it.
- **Stopping is cheap because every step is guarded.** The script already skips
  what is installed, what is cloned and a login that is there. That property is
  what makes a stop a pause rather than a restart, and the message says so, so
  that nobody reads the stop as lost work.

## Considered Options

- **nvm.** It is a shell function sourced from an rc file, so a
  non-interactive script cannot see it — the script would install it and
  `command -v node` would still find nothing. It is also a version manager, a
  thing to learn, and the person this chain exists for has not asked to manage
  Node versions.
- **A distribution package.** apt's `node` needs sudo and gives a version nobody
  chose: old on a stable release and absent on some. The apt line in step 1 is
  already as much root as this script asks for.
- **NodeSource.** It adds a third-party apt repository and a GPG key to
  somebody's machine, permanently, to fetch a build that nodejs.org serves
  directly. The cost outlives the install.
- **`gh auth login` run by the script.** Tried and dropped: it is a full-screen
  prompt that cannot drive the terminal from a shell reading a pipe, and it
  wants a browser that WSL, a headless VM and SSH do not have.
- **A `GH_TOKEN` path.** `gh auth login --with-token` would let a run finish
  without a person, but this script's reader has never opened a terminal, and a
  token is a thing they would have to go and mint first.
- **An SSH key.** Generate, add to the agent, paste into a browser page the
  person has to find. It is more steps, not fewer; gh does the browser step
  itself and leaves HTTPS working.

## Consequences

- **`xz-utils` joins the apt line.** The Node tarball is `.tar.xz`, and a
  minimal image is not guaranteed to carry the decompressor.
- **A run that names a project needs a person.** The login and, where git has
  no identity, the identity step both stop a run with no terminal. A run that
  names no project meets neither.
- **`gh auth login` appears only in the message that hands it over.** The
  command named there carries `--git-protocol https --web`, which skips two menu
  questions and picks the protocol `gh auth setup-git` configures a helper for.
  Naming SSH there would leave the clone without credentials.
- **Node arrives with npm and npx**, symlinked beside it. Nothing in this
  project uses them — bun is the runtime — but they are what a Node install is,
  and a harness that shells out to npm finds one.
- **The official marketplace is declared in the step that installs Claude
  Code**, because `prep setup` names its plugins from it; the skills themselves
  arrive through skillshare (`scripts/CONTEXT.md`).
