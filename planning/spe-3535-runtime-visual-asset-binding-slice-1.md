# SPE-3535 Runtime visual-asset binding and deterministic fallback contract (slice 1)

## Boundary
Pure deterministic registry + projection. Callers own subjects, pools, and approval. No GameState persistence, packaging ownership, or fallback policy expansion.

## Acceptance covered
- Explicit authored binding preserved.
- Stable pool selection (lowest selectorKey among approved); expansion does not reroll.
- Academy reference preserved.
- Unapproved rejected; deterministic fallback ladder.
- Immutable byte-stable projections.

## Files
- `src/domain/visualAssetBindingRegistry.ts`
- `src/test/visualAssetBindingRegistry.contract.test.ts`
- This slice doc.

## Validation
Targeted contract tests. Lint/format as applicable. No schema migration.
