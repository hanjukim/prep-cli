# ADR-0017: The chain carries what the destination needs at run time

**Date:** 2026-08-01
**Sources:** ADR-0009, ADR-0013,
`https://claude.ai/install.sh`, `https://nodejs.org/dist/index.json`,
a bare-Linux simulation run on 2026-08-01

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

## Decision

**The chain carries what the destination needs at run time, not only what the
destination's own installer asks for.** Node is the instance of that rule, and
an account is where the rule stops.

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
4. **What the destination does not need at run time is not a link.** gh is a
   gap like ripgrep: the registry carries its command, and the gaps step runs it
   when chef names it.
5. **The script performs no authentication.** Carrying a dependency and
   performing an authentication are different things. Software can be installed
   on somebody's behalf; a login is a person proving who they are, through a
   browser, to a party that is not this machine. The GitHub login and the git
   identity are chef's **pass** items, and the run ends by pointing at
   `prep chef`, which names them.

## Rationale

- **A verification that runs the binary is only as deep as what the binary
  needs.** ADR-0013 runs `claude --version` because an install can report
  success and leave nothing usable. That check holds only if what `claude`
  needs at run time is there, so the chain carries that as well.
- **The tarball matches how everything else in this chain arrives.** brew, bun
  and Claude Code are all a vendor build unpacked into a user directory, and
  `~/.local/bin` was already on the PATH the script exports for Claude Code. The
  same routine serves Node and skillshare, which is why they read alike.
- **A pin rather than latest.** Every machine this script builds carries the
  same versions, a release that breaks something cannot reach anybody before it
  has been looked at, and a checksum can be stated about a version but not about
  "whatever is newest".
- **The checksum is the vendor's, and it is checked.** The release publishes one
  per file. Downloading over TLS and unpacking without looking would leave the
  one step where a wrong file becomes an executable in `~/.local/bin`.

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
- **gh as a link, with the GitHub login in front of a project clone.** Its
  reason was a project the run cloned, which might be private and need a login.
  The run clones no project, so nothing in the chain needs gh at run time. It
  was dropped for that.

## Consequences

- **`xz-utils` joins the apt line.** The Node tarball is `.tar.xz`, and a
  minimal image is not guaranteed to carry the decompressor.
- **Node arrives with npm and npx**, symlinked beside it. Nothing in this
  project uses them — bun is the runtime — but they are what a Node install is,
  and a harness that shells out to npm finds one.
