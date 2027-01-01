# SPE-299 — Unstable Salvage Decay and Stabilization (slice 1)

| Field | Value |
| --- | --- |
| **Status** | Slice 1 pure registry |
| **Linear** | [SPE-299](https://linear.app/spectranoir/issue/SPE-299/unstable-salvage-decay-and-stabilization) |
| **Owner** | SPE-299 |
| **Base** | main `b6f705e93198b86309c7e363ea5de76270431bf8` |

## Boundary

Pure caller-owned records for post-recovery decay clocks on unstable salvage materials. Distinguishes unstable from stable recovered material. No persistence, weekly orchestration, market models, chemistry, transport simulation, or UI.

## Files

- `src/domain/unstableSalvageDecayRegistry.ts` — types, fail-closed create, registry validation
- `src/domain/unstableSalvageDecayRegistry.test.ts` — deterministic create, reject, and uniqueness coverage

## Acceptance (slice)

- At least one unstable record with positive decay clock
- At least one stable record with zero clock
- Fail-closed on invalid kind, non-positive unstable clock, non-zero stable clock, missing identity
- Registry uniqueness and field integrity
- Optional handling path and outcome (preserved / stabilized / collapsed)

No GameState mutation, no weekly hook, no second salvage inventory.
