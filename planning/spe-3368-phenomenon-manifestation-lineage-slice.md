# SPE-3368 Phenomenon manifestation lineage reference & reconciliation (slice 1)

## Boundary

Pure deterministic registry of compact manifestation-origin references. One persistent phenomenon identity may map to zero or more local manifestation refs via distinct occurrence keys. The registry stores only refs, kind, occurrence key, optional trigger/week, and explicit reconciliation metadata. It does not own or mutate local event/site/actor/hazard state.

## Acceptance covered

- Valid records with required fields and supported kinds.
- Duplicate occurrence key rejection.
- Invalid kind rejection.
- Derived projection listing manifestations for a phenomenon, sorted by occurrence key, excluding unrelated phenomena.
- Closed flag preserved independently.

## Exclusions

No central mutable registry of gameplay state. No automatic name-based merge. No phenomenon actor. Local domains remain authoritative for their manifestations.

## Validation

Targeted Vitest for the registry module.
