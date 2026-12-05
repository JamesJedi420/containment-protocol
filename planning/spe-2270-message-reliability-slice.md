# SPE-2270 Message reliability and confidence model (slice 1)

## Boundary
Pure domain `MessageReliabilityRecord` + validation + confidence projection.
No GameState mutation, no communication payload integration in this slice, no persistence.

## Acceptance covered
- Inspectable reliability projection for one source (via record + validation).
- Deterministic validation covering missing/invalid/duplicate/stale cases.
- Confidence remains a pure projection.

## Tests
`src/domain/messageReliability.test.ts`

## Next
Codex/Cursor: independent review, CI, any mechanical inventory updates, merge if green.
