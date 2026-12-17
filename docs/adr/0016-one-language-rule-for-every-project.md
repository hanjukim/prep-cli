# ADR-0016: One language rule, for this repository and for every project it seeds

**Date:** 2026-08-01
**Sources:** ADR-0008, #53, #62

## Context

The language rule is written in two places. This repository's own `AGENTS.md`
carries it, and the seed plants it into every project that has no guidance file
(ADR-0008). The seed is the rule prep hands to every project it touches, so what
it says is not a detail of this repository. It is what prep teaches everywhere
it runs.

The rule draws its line by audience: pick the language of the people who read
the thing. This repository is public. A design document or an issue here is
read by whoever finds the project — someone weighing whether to install the
tool, someone who hit the same bug, someone who solved the same problem
differently. Nobody can count those readers or know their language. A prompt
has exactly one reader, and that reader is known.

## Decision

**One rule, in both places.**

1. **Everything a repository publishes is English.** Code and its comments,
   identifiers, program output, commit messages, branch names, pull request
   descriptions, design documents, and issues. Prompts are written in the
   reader's language.
2. **The words are the same on both sides.** `AGENTS.md` and `AGENTS_SEED` carry
   the same two paragraphs and the same one-sentence reason, character for
   character.
3. **The rule is two paragraphs and one sentence of reason, with no
   citations.** A rule read at the start of every session pays for its length
   every time.
4. **One sentence does not cross.** This repository adds that Korean documents
   and issues written before the rule are records, not backlog. A project being
   seeded has no such history, so the seed leaves it out.

## Rationale

- **Readers who cannot be counted get the language read most widely.** In a
  public repository, writing design documents or issues in the writer's
  language closes what the project decided, and why, to most of the people who
  read it.
- **The rule reads the reader, not the writer.** Keeping issues Korean because
  the people writing them are Korean would draw the line by who writes. Applied
  consistently, that would have kept the design documents Korean too.
- **The citations stay out because a rule is read to be followed, not to be
  traced.** The records hold the reasoning for anybody who wants it, and it
  stops riding along in the file that gets read most.
- **The cost is real and worth naming.** A private project seeded by prep gets a
  rule written for a public one. Its design documents go to English although its
  readership may well be countable. We take that over the alternative, which is
  prep deciding a project's audience from the outside and getting it wrong the
  other way: a project that goes public later would carry documents it now has
  to rewrite.
- Nothing about the handoff check changes. The Language section still carries
  prose, so a seeded project still reports language as ready (ADR-0008).

## Considered Options

- **Design documents and issues in the reader's language.** This repository
  once wrote both in Korean, for the people working on it. That was dropped
  because a public repository cannot count its readers.
- **A translation alongside.** Two copies drift, and once they have drifted
  nobody can tell which one was the decision. It was dropped for that.
- **A seed narrower than this repository's rule.** The seed once put only code,
  git, and program output in English, on the grounds that a seeded project might
  be private and its readers countable. It was dropped because prep would teach
  one rule and follow another.

## Consequences

- `AGENTS.md` and `src/seed.ts` hold the same text. A change to one is a change
  to the other, and a test pins them together.
- Korean documents and issues written before the rule are records, not backlog.
  Nobody owes their translation.
- Anybody who wants prep to seed a narrower rule needs a new record. This one
  does not leave the scope configurable, because a rule with a switch on it is
  two rules again.
