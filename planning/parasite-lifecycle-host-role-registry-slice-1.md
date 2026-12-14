# SPE-1206 — Parasite lifecycle and host role taxonomy (slice 1)

Pure domain registry. No GameState, no UI, no full disease simulator.

## Acceptance covered

- Parasite with more than one host role across its cycle
- Direct and indirect lifecycle types behave differently (vector requirement)
- Host compatibility mismatch blocks maturation or changes severity
- Targeted validation and evaluation tests

## Boundaries

Registry of profiles, stages, routes, roles and compatibility only. Downstream diagnosis, control, veterinary and policy systems remain owners of their behavior. No parallel infection engine.
