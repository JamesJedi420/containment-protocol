# SPE-1485 — Phase-based crisis timing registry (slice 1)

One-page implementation plan. Linear: [SPE-1485](https://linear.app/spectranoir/issue/SPE-1485/phase-based-crisis-timing).

| Field | Value |
| --- | --- |
| **Linear** | SPE-1485 |
| **Status** | Slice 1 pure registry + tests (draft PR) |
| **Boundary** | Deterministic phase windows, actor-family bindings, multi-phase pressure flags. No GameState, no live scheduler, no UI, no combat turn engine. |

## Acceptance covered by this slice

- Ordered named phases within one incident template.
- Distinct actor/hazard families bound to different phases.
- Bounded multi-phase pressure for a family.
- Validation rejects malformed, duplicate, unknown-phase, and empty cases.
- Deterministic sort by order for readout.

## Deferred

- Integration with action budget, reinforcement, route flow, escalation.
- Player-visible phase windows and decision impact.
- Persistence / save-load.
- Full incident-cycle resolution.

## Files

- `src/domain/phaseBasedCrisisTimingRegistry.ts`
- `src/domain/phaseBasedCrisisTimingRegistry.test.ts`
