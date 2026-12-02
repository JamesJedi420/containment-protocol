# SPE-1247 — Efficiency metrics, waste ledgers, and rebound effects (slice 1)

## Boundary

Pure deterministic registry only. No GameState persistence, runtime application, UI, or full economics simulation.

## Delivered

- `src/domain/efficiencyMetricsWasteLedgerRegistry.ts`: typed records for efficiency metrics (multi-input, scope, effectiveness), waste ledgers (category, hidden social cost), rebound events.
- Validation for required fields, ranges, franchise-token rejection, multi-input requirement.
- Focused Vitest coverage in `src/test/efficiencyMetricsWasteLedgerRegistry.test.ts`.
- Projection helper for consumers.

## Acceptance mapping

- Multi-category waste and multi-input efficiency: covered by record shape and tests.
- Effectiveness vs efficiency distinction: explicit `effectiveness` band separate from optional score.
- Hidden social cost / neglected alternative: optional fields on waste ledger.
- Rebound: dedicated record type for induced demand / total-load increase.

## Deferred

Runtime calculation, ledger mutation, after-action integration, full rebound simulation, UI.

Refs SPE-1247.
