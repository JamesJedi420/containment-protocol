# SPE-3807 — Operational plan step revalidation and resolved-effect sequencing (slice 1)

| Field             | Value                                                                                                                       |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------- |
| **Status**        | **In Progress**                                                                                                             |
| **Issue**         | [SPE-3807](https://linear.app/spectranoir/issue/SPE-3807/operational-plan-step-revalidation-and-resolved-effect-sequencing) |
| **Parent**        | [SPE-1243](https://linear.app/spectranoir/issue/SPE-1243/planning-objects-step-graphs-and-contingencies) — remains open     |
| **Branch**        | `cursor/spe-3807-operational-plan-step-revalidation`                                                                        |
| **Base main SHA** | `737a8e494154c13056320576968fba7c4cf83699`                                                                                  |

## Goal and approved boundary

Connect one authored clinical-observation sequence to the existing SPE-2995 procedure path. Recheck later-step prerequisites at execution, allow the `hold_attest` fallback when current conditions block attestation after a completed observe step, and preserve completed receipts plus partial history on interruption or refusal. Replay and save/load keep attribution and never reapply a committed effect.

## Implementation

- `operationalPlanStepRevalidation.ts` revalidates a target step against completed receipts and current SPE-2995 readiness.
- `operationalPlanExecution.ts` owns the authored two-step plan, durable execution map, fallback, interrupt/refuse, and receipt persistence.
- `operationalPlanLivePath.ts` plus `gameStore.applyOperationalPlanStep` and Agency `OperationalPlanPanel` make the sequence reachable in a normal campaign.
- `protectedRemoteWorkCellLivePath.applyProtectedLabStationControl` is the single station control for SPE-3501 and plan commands, so disconnecting from either panel holds active remote work.
- Starting a plan is the explicit briefing decision. Executing a step never briefs, and rejected steps stay retryable with the same operation key.
- Blockers use the SPE-3501 gate codes through `listProtectedRemoteWorkGateBlockers`. Rejected steps record them, and Agency shows the current ones for the next step.
- Loading drops plan records whose stage, step order or receipts contradict each other.
- SPE-3000 prospective projection is out of scope. No automatic authorization, duplicate ledger, or hidden-state leak.

## Acceptance

- Success, reversed order, refusal, missing prior, stale conditions, interruption, and fallback are covered.
- Replay/restore preserves completed receipts.
- Player-facing Agency feedback shows known options, blockers, inaction, and results.

## Deferred

None in this slice.
