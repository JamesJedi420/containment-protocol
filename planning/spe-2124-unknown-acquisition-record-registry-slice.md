# SPE-2124 — Unknown acquisition record registry (slice 1)

Pure deterministic registry for entity records with unknown acquisition history, explicit negative facts, and rediscovery loops.

## Boundary

- `src/domain/unknownAcquisitionRecordRegistry.ts`
- Contract tests only
- No GameState, persistence, or runtime investigation wiring
- Distinct from parent SPE-2108 self-censoring information engine

## Acceptance

- All three acquisition states (`unknown`, `negative_fact`, `rediscovered`) are representable
- Negative facts and rediscovery loop remain separate
- Validation covers the bounded contract including zero-loop conflicts and franchise tokens

Parent SPE-2108 remains Done.
