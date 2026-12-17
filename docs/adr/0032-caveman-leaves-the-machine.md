# ADR-0032: caveman leaves the machine

**Date:** 2026-12-17
**Status:** Accepted — supersedes decisions 1 and 3 of ADR-0001. Narrows
decision 7 of ADR-0017 to one plugin. That plugin, `mattpocock-skills`, is no
longer installed either: ADR-0033 brings the skills through skillshare, and the
official marketplace stays for `prep setup`'s language server plugins.
**Sources:** ADR-0001, ADR-0017, ADR-0022; a review of the Claude Code setup on
the machine this project is worked on, 2026-12-16

## Context

ADR-0001 split the work between two skill systems by layer. caveman was the
output-style layer — terse responses, switched on for every session by a
SessionStart hook — and it brought subagents for narrow mechanical work:
`cavecrew-investigator` to locate code, `cavecrew-builder` for a one-to-two-file
edit, `cavecrew-reviewer` for a diff comment. mattpocock/skills held every job
that carries judgement. ADR-0017 decision 7 made the bootstrap script install
both, from their two marketplaces, in the step that installs Claude Code.

caveman has since been taken off the machine this project is worked on, whole:
the plugin, its marketplace, the terse-output rule in the person's global
guidance, and the routing rule that sent narrow work to `cavecrew-*`. It was
tried and judged to be doing more harm than good. The bootstrap script still
installs it, so every new machine would get back what this one removed.

## Decision

**The bootstrap script installs no caveman — neither its marketplace nor its
plugin. `mattpocock-skills` is the one plugin the machine is given.**

1. **Two lines leave step 6.** `claude plugin marketplace add
   JuliusBrussee/caveman` and `claude plugin install caveman@caveman` are gone;
   the official marketplace and `mattpocock-skills` stay, under the same
   gap-not-link rule (ADR-0022).
2. **No style layer replaces it.** How an agent words its replies is not
   something prep installs or seeds. `AGENTS_SEED` never named caveman, and it
   names no substitute now.
3. **Narrow delegation goes to the harness's own subagents.** Locating code or
   a small edit is handed to the subagents Claude Code ships. Judgement stays
   with mattpocock/skills, as ADR-0001 decision 2 says.

## Rationale

- **The script should give a new machine what the working one has.** A plugin
  removed by hand and reinstalled by bootstrap is a difference between machines
  that nobody chose.
- **Every marketplace is somebody else's schema.** ADR-0022 made a plugin a gap
  because a marketplace moves on its own schedule and a run once lost the
  machine to one. Fewer marketplaces is fewer of those gaps.
- **The collision ADR-0001 managed is removed rather than managed.** That record
  decided, per job, which of two overlapping subagent sets won — it named
  `cavecrew-investigator` against the harness's own `Explore`. With one set,
  there is nothing to decide.

## Consequences

- A machine bootstrapped before this record keeps caveman until someone removes
  it: the script installs and never uninstalls. `claude plugin uninstall
  caveman@caveman` and `claude plugin marketplace remove caveman` take it off.
- ADR-0001's boundary between judgement and mechanical work still holds. Only
  the side that held the mechanical work has changed.
