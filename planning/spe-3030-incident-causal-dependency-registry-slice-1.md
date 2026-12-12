# SPE-3030 Incident causal dependency and partial-order reconstruction — slice 1

Pure domain registry for bounded incident event-to-event temporal and causal relationship states.

## Boundary

- Pure TypeScript module only: `src/domain/incidentCausalDependencyRegistry.ts`
- No GameState, persistence, UI, chronology engine, or cross-system mutation.
- Distinguishes temporal relations (`before`/`after`/`overlaps`/`order_unresolved`) from causal relations (`causes`/`enables`/`blocks`/`independent`/`none`).
- Deterministic validation flags impossible, unresolved-with-verified-causal, and overlap-as-causation cases.
- Provisional/conflicting claims preserved via confidence and provisional flags; no silent overwrite.
- Debug projection is non-authoritative and does not expose hidden simulation truth.

## Non-goals

- Does not own SPE-822 chronology.
- Does not implement SPE-1192 policy inference, SPE-813 clue convergence, SPE-1759 unstable reconstruction, SPE-1094 communication, or SPE-1095/SPE-765 route simulation.
- No generic graph or universal causal engine.
- Persistence deferred unless later slice requires durable records.

## Acceptance covered

- Chronological order without causal claim.
- Explicit causal/enabling distinct from timestamp.
- `order_unresolved` preserved.
- Overlap does not imply causation.
- Impossible verified causal (source after target) rejected.
- Provisional without confidence warned.
- Deterministic batch validation.
- Targeted tests in `src/test/incidentCausalDependencyRegistry.test.ts`.

## Handoff

Codex/Cursor: independent review, CI, any mechanical inventory updates, merge if authorized. Grok draft only.
