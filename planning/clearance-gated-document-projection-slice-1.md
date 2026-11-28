# SPE-2082 — Clearance-gated document and case-field projection (slice 1)

One-page implementation plan. Linear: [SPE-2082](https://linear.app/spectranoir/issue/SPE-2082).

## Boundary

Pure projection contract only. Takes viewer context + source document fields and returns visibility variants with reason codes and lineage. No GameState, UI, registry ownership, or grant storage.

## Delivered

- `src/domain/clearanceGatedDocumentProjection.ts` — types, `projectDocument`, demo fixtures.
- Co-located tests covering different viewers, absence, per-field redaction, lineage stability, determinism.

## Non-goals

Owning clearance systems, read-in storage, dossier schemas, or hazardous-archive effects. Those remain with their existing owners.

## Acceptance mapping

- Same document id, different field sets for two viewers: covered by tests.
- Deliberate absence as explicit state with reason code: covered.
- Per-field redaction with named reason: covered.
- Redaction stability across re-render: covered by lineage and determinism tests.
