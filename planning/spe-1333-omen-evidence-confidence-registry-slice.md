# SPE-1333 — Omen-evidence confidence registry (slice 1)

| Field | Value |
| --- | --- |
| **Issue** | [SPE-1333](https://linear.app/spectranoir/issue/SPE-1333/omen-evidence-confidence-layer) |
| **Branch** | `grok/spe-1333-omen-evidence-confidence-registry` |
| **Base** | `main` @ `07773eb7199adf982f40a0ba73866e9872e3c0cd` |
| **Status** | draft PR pending |

## Boundary

Pure domain registry for recording omen evidence with explicit confidence, cultural source tradition, optional mundane explanation, recommended follow-up, and accuracy outcome (accurate / ambiguous / self-fulfilling / false-positive / unknown).

Supports the listed omen categories (weather signs, entity sightings, rare animals, monstrous births, celestial signs, architectural warnings, other).

Does not implement prophecy resolution, automatic verdicts, GameState persistence, UI, or downstream action execution. Reuses no existing forecast systems in this slice; those remain separate owners.

## Files

- `src/domain/omenEvidenceConfidenceRegistry.ts` — types, validation, registry construction, lookup, category filter
- `src/domain/omenEvidenceConfidenceRegistry.test.ts` — targeted deterministic tests
- this planning document

## Validation

- `npm run test:run -- src/domain/omenEvidenceConfidenceRegistry.test.ts` (expected PASS)
- Six-part pre-ship audit performed on the pure module

## Handoff

Codex/Cursor: independent review, CI, any mechanical inventory updates, merge if authorized. Do not expand into prophecy or GameState in this slice.
