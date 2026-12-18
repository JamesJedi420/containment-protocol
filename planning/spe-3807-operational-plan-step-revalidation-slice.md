# SPE-3807 Operational plan step revalidation and resolved-effect sequencing (slice 1)

## Boundary
Pure deterministic revalidation of later plan steps after completed prior actions.
Reuses SPE-2995 readiness and caller-owned receipts.
No persistence, automatic authorization, duplicate ledger, or projected effects.
SPE-3000 remains prospective only.

## What shipped
- `src/domain/operationalPlanStepRevalidation.ts`: `revalidateOperationalPlanStep` that checks required prior completions, refuses reapplication of already-applied effects, rechecks current prerequisite decisions against prior satisfaction, and supports one bounded fallback step when conditions have become stale.
- Contract tests covering proceed, missing prior, fallback on stale conditions, and already-applied refusal.

## Exclusions
No UI, no GameState mutation, no new procedure definitions, no automatic consequence application.

## Validation
Targeted Vitest contract tests (local execution pending CI).
