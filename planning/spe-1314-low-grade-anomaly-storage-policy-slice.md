# SPE-1314 Low-grade anomaly storage policy (slice 1)

## Issue
[SPE-1314](https://linear.app/spectranoir/issue/SPE-1314/low-grade-anomaly-storage-policy)

## Boundary
Pure deterministic registry and validation for low-grade anomalous inventory storage policy. No runtime inventory mutation, no GameState persistence change, no individual item mechanics.

## Acceptance
- Explicit storage rules for low-grade items.
- Mundane appearance does not bypass registry or access control.
- Distinguishes low-severity from low-relevance.
- Escalation on misuse, hidden lethality, or generated outputs raises handling tier.

## Files
- `src/domain/lowGradeAnomalyStoragePolicyRegistry.ts`
- `src/domain/lowGradeAnomalyStoragePolicyRegistry.test.ts`

## Status
Implemented as draft PR; pending independent review and CI.
