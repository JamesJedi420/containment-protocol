# SPE-3152 — Civilian displacement return and reintegration disposition registry (slice 1)

Pure domain registry. No GameState, no UI, no full evacuation simulation.

## Acceptance covered

- compact dispositions: displaced, temporary_housing, return_pending, returned, durably_relocated, continued_containment, unresolved
- validation of record contract with destination requirement for return states
- pure transition evaluator that blocks on unresolved hazard/quarantine/access and advances only on cleared prerequisites
- targeted tests for validation, blocked paths, pending-to-returned, durable relocation, idempotency on terminal states

## Boundaries

No logistics, hazard truth, individual custody routing, or demographic simulator. Consumes existing owners for prerequisites.
