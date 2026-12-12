# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
- 2026-12-12 · Preserve all seven existing pages at https://getformsprout.com/ during automated operations. Read the latest main branch before starting work. The pricing page already exists. Do not reapply older page tasks, change shared UI or page behavior, or deploy over the approved site without explicit owner approval.

## Product decisions
- 2026-12-07 · Maker chose build_backend: Replace the static-only worker.mjs with the site's Worker. Preserve static asset serving and implement the approved API behavior for the free-first release, inc — why: The sandbox gate identifies a specific implementation defect: worker.mjs still serves only static pages while the configuration requires a Worker backend. The contract defines usable disconnected behavior, and D1 handlers and migrations can [seen 2×] (from run_ab824982-2d2)

## Open issues
_(none yet)_

## Lessons
_(none yet)_
