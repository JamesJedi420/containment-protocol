# SPE-1580 Multi-seed combination validator — slice 1

**Status:** implemented (pure registry + tests; no runtime wiring)

## Boundary

Pure deterministic combination validator for two seed elements on a shared contract field. Explicit rules can accept, reject, or normalize. Default is accept with concatenation when no rule matches. No general contract generation, no persistence, no UI.

## Files

- `src/domain/multiSeedCombinationValidator.ts` — types, rule validation, `combineSeeds`
- `src/domain/multiSeedCombinationValidator.test.ts` — deterministic coverage for accept, reject, normalize, mismatch, default

## Acceptance covered

- At least one coherent combination accepted via rule.
- At least one invalid pairing rejected with reason.
- At least one normalized combination with recorded reason.
- Targeted deterministic tests cover the cases.

## Out of scope (later slices)

Runtime integration with contract generation, lockable fields, adaptation workflows, persistence.

## Next

Independent review by Codex/Cursor; CI; merge when ready.
