# SPE-1369 Trigger-counted duration system (slice 1)

Pure domain registry only. No GameState, no effect application, no persistence.

## Files

- `src/domain/triggerCountedDurationRegistry.ts`
- `src/test/triggerCountedDurationRegistry.test.ts`

## Acceptance (this slice)

- Trigger-counted and time-counted kinds are distinguishable.
- Different trigger types can be represented.
- Validation rejects malformed records.
- Expiry check is deterministic for trigger-counted records.

Deferred: runtime stacking, tactical planning integration, status-effect wiring.
