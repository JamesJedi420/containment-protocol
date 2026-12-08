# SPE-2199 Team-shared capability access registry (slice 1)

Pure domain contract for temporary shared capability grants.

## Boundary

- Canonical grant record with source, capability ref, eligible recipients, mechanism, proximity/link, action cost, duration, concurrent limit, loss conditions.
- Deterministic evaluation returning stable reason codes for grant/denial/revocation.
- No GameState field, UI, permanent progression, or ownership transfer.
- Representative mechanisms only (specialist supervision, linked equipment).

## Consumers

Mission readiness and action-gating paths may inspect `evaluateGrantAccess` without reimplementing grant logic.

## Non-goals

Full action economy, cohesion, relationship, or training systems.
