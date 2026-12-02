# SPE-3778 Recurring compliance audit and verified corrective-action closure (slice 1)

## Boundary
Pure deterministic registry for audit windows, stable finding identities, corrective-action linkage, and verified-closure evidence.

## Implemented
- `src/domain/recurringComplianceAuditRegistry.ts`: types, validation, lookup, verified-closure check.
- Targeted unit tests covering shape, malformed rejection, lookup, and closure rules.

## Not in scope
- Persistence / hydration / migration
- Runtime scheduling or task activation
- UI / accessibility surfaces
- Integration with live equipment integrity or recommendation systems

## Handoff
Codex/Cursor: independent review, CI, any required repairs, then merge. Status remains In Progress until verified acceptance.
