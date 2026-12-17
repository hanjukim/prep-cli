# ADR-0008: The seed carries the language rule

**Date:** 2026-08-01
**Sources:** `feat/seed-agents-md`, `feat/seed-carries-language-rule`, #46

## Context

The handoff check reads the three things left on the harness's side — the
Language section of the guidance file, `docs/agents/issue-tracker.md`, and
`docs/agents/domain.md` — and decides a status for each. prep reads them and
points at them. It does not answer them in a person's place.

In an empty project that boundary walks a person into a dead end. The report
says there is no guidance file, and points at `/setup-matt-pocock-skills`, which
writes into a guidance file that does not exist. Creating the file is left to
the person, and nothing names it.

The three items are not alike. Two of them — the tracker and the domain docs —
have a different answer in every project. Which tracker a project uses, and what
vocabulary it has, is knowable only by opening it. The language rule is not like
that. prep is a personal CLI, and the person running prep gives every project
the same answer: English in everything a repository publishes, the reader's
language in prompts.

## Decision

**Where no guidance file stands, prep writes `AGENTS.md`, with the `## Language`
section filled in.**

1. **The section carries the rule.** The wording is this repository's own,
   word for word (ADR-0016).
2. **The check result rises with it.** The handoff check reads the project after
   the seed is written, so language is `ready` in a project the seed wrote. The
   handoff tail counts two of the three as still owed, and the harness command
   stays on the table for the tracker and the domain docs.
3. **The only heading it opens is one it can answer.** The seed opens no section
   other than `## Language`. A heading with no answer does not announce what is
   missing; it puts a blank in the place the check result reads.
4. **It writes only where no guidance file stands.** If `AGENTS.md` or
   `CLAUDE.md` exists, even an empty one, prep does not touch it and does not
   propose a second guidance file. A project has one, and which of two wins is
   not prep's to settle. The `CLAUDE.md` written beside an `AGENTS.md` is a
   one-line import that points at it, not a second guidance file (ADR-0031).
5. **The file is `AGENTS.md`.** Of the two names the check reads, it is the one
   no single harness owns. `CLAUDE.md` carries the name of one vendor.
6. **It does not ask.** Writing a file that did not exist takes nothing away.

## Rationale

- What the boundary protects is "prep does not invent what it does not know",
  not "prep stays silent about what it does know". prep does not know the
  tracker's name or a project's vocabulary. It does know this rule.
- The check code does not tell who wrote the prose. `hasProse` asks only whether
  there is prose under the section. Telling seed-written prose apart from
  person-written prose would make the check carry a fingerprint of its own
  artifact, and then a person who read the seed's sentences and kept them would
  be counted as not having answered.
- This is the side that is easy to undo. If the rule does not suit a project,
  the person rewrites the section, and what they wrote wins as it stands.

## Considered Options

- **A seed that is only a shape.** The seed once wrote a title, one paragraph,
  and an empty `## Language` heading, so the language item read `empty` and the
  report kept pointing at the harness command. That was dropped because it sent
  the person round a harness command to copy in one answer prep already holds.

## Consequences

- The handoff report on a freshly seeded project ends at "2 still owed".
- The handoff section and the seed entry in `CONTEXT.md` follow this decision.
