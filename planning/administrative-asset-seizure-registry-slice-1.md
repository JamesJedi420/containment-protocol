# SPE-1525 — Administrative asset seizure state (slice 1)

Pure deterministic registry for administrative obligations that accumulate pressure and may trigger seizure, freeze, or transfer.

| Field | Value |
| ----- | ----- |
| **Linear** | [SPE-1525](https://linear.app/spectranoir/issue/SPE-1525) |
| **Branch** | `grok/spe-1525-administrative-asset-seizure-registry` |
| **Status** | Slice 1 draft |

## Scope

- `AdministrativeObligationRecord` + registry in `src/domain/administrativeAssetSeizureRegistry.ts`
- Obligation kinds: tax, permit, upkeep_approval, legal_default, authority_transfer
- Pressure accumulation before seizure (compliant → pressured → seized)
- Projected fallout on morale, staffing, access, authority_leverage
- Validation, lookup, deterministic evaluation
- Tests in `src/test/administrativeAssetSeizureRegistry.test.ts`

## Out of scope

- GameState persistence
- Full legal/bureaucracy simulator
- Military or anomaly attack paths
- Live civic jurisdiction wiring

## Acceptance (slice)

- Missed obligation accumulates pressure
- Threshold crossing triggers seizure state
- Downstream fallout projected
- Deterministic repeated evaluation
