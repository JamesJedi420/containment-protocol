# SPE-671 False-anomaly diagnostic class (slice 1)

**Status:** In Progress — pure registry + tests only.

## Boundary

Pure deterministic registry and validation for false-positive anomaly diagnostics.
No GameState, persistence, UI, or downstream social/investigation mutation in this slice.

## Acceptance (this slice)

- Registry records support the documented fields (id, subject, apparent class, status, origin, evidence, social consequence refs).
- Validation covers required fields, valid status/origin enums, and array shapes.
- Normalization is deterministic and fail-closed on whitespace.
- Tests cover valid, invalid, and normalization cases.

## Next

Codex/Cursor: independent review, CI, merge if green, then post-merge Linear closeout. Broader parent acceptance (social consequences, coexisting true cases) remains open.
