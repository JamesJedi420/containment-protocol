# SPE-3074 — Monitoring baseline and drift evaluation (slice 1)

**Status:** In Progress (pure registry only)  
**Branch:** `grok/spe-3074-monitoring-baseline-drift-registry`  
**Base:** `9eed52c355200ea85aa350762de161979be6ed8a`

## Boundary

Pure deterministic domain contract:
- `MonitoringBaselineRecord` with value, freshness, calibration trust, history, and opaque sensing refs
- `evaluateDrift` for band derivation (`within_baseline`, `minor_drift`, `material_drift`, `critical_departure`, `baseline_stale`, `baseline_invalid`)
- confounder attribution, repeated-deviation escalation, staleness, and calibration invalidation
- validation and stable projection for downstream consumers

No GameState persistence, no UI, no alert ownership, no physical degradation logic. Consumes existing sensing/calibration/confounder/provenance authorities by opaque reference only.

## Acceptance covered in this slice

- stable baseline establishment and within-baseline evaluation
- repeated deviation escalation to material drift
- confounder attribution without mutating target state
- untrusted calibration → baseline_invalid
- stale baseline distinguishable from current
- history preservation on the record
- stable reason codes and projection
- targeted unit tests

## Out of scope (deferred)

- persistence/hydration wiring
- live sensing integration
- alert/explanation consumer wiring
- documentation updates beyond this slice note
- any UI or command surface

## Validation plan

```bash
npx vitest run src/domain/monitoringBaselineDriftRegistry.test.ts
```

## Handoff

Codex/Cursor: independent review of pure contract, then any required persistence or consumer wiring under existing sensing owners. Do not expand scope.
