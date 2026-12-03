# SPE-2126 — Consumable replication disposal registry slice 1

One-page implementation plan. Linear: [SPE-2126](https://linear.app/spectranoir/issue/SPE-2126).

| Field | Value |
| ----- | ----- |
| **Linear** | [SPE-2126 — Consumable replication disposal registry — use-triggered restock pressure (slice 1)](https://linear.app/spectranoir/issue/SPE-2126) |
| **Parent** | [SPE-1033](https://linear.app/spectranoir/issue/SPE-1033) — Anomaly interaction and effect system |
| **Branch** | `grok/spe-2126-consumable-replication-disposal-registry` |
| **Status** | **In Progress** (draft PR pending) |

## Goal

Add a pure deterministic registry record for use-triggered consumable anomaly replication metadata: replication cadence, disposal policy, stockpile pressure, and public distribution risk.

## Scope (this slice)

| In | Out |
| -- | --- |
| `ConsumableReplicationDisposalRecord` + unions in `src/domain/consumableReplicationDisposalRegistry.ts` | Inventory mutation, stockpile tracking, or logistics |
| `replicationCadence`, `disposalPolicy`, `stockpilePressure`, `publicDistributionRisk` | Public-distribution or disposal engines |
| `validateConsumableReplicationDisposalRecord` | Runtime replication simulation |
| Focused tests in `src/test/consumableReplicationDisposalRegistry.test.ts` | Parent SPE-1033 wire-up |

## Record contract

- **replicationCadence**: `on_use` | `on_consumption` | `periodic` | `unknown` (authored trigger metadata only)
- **disposalPolicy**: `scheduled_destruction` | `controlled_release` | `quarantine` | `none` | `unknown` (downstream policy reference)
- **stockpilePressure**: `none` | `low` | `moderate` | `high` | `critical` (downstream consequence)
- **publicDistributionRisk**: `none` | `contained` | `limited` | `elevated` | `uncontrolled` (downstream consequence)

## Acceptance

- All four fields represented and distinct.
- Validation rejects invalid unions and missing id/label.
- Tests cover contract and byte-stable repeated validation.

## Out of scope

- New inventory, logistics, or public-distribution authority (per reconciliation).
- Persistence/hydration and weekly orchestration.
