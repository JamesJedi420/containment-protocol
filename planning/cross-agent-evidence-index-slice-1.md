# SPE-3493 — Cross-Agent Evidence Reference Index (slice 1)

Pure deterministic schema and validator for evidence records.

## Scope

- `src/domain/crossAgentEvidenceIndex.ts`: EvidenceRecord type, freshness states, validateEvidenceRecord, validateEvidenceIndex.
- `src/test/crossAgentEvidenceIndex.test.ts`: valid record, missing id, duplicate id, franchise token, determinism.

## Boundaries

- No GameState, UI, Linear mutation, or live index generation.
- Index entries are not approvals or implementation proof.
- Deferred: full generation from sources, freshness preflight against live Linear/GitHub, consumer lookup interface.

## Acceptance (this slice)

- Valid records pass.
- Missing id, duplicate ids, and franchise tokens fail closed.
- Repeated validation is stable.
