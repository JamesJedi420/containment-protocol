# SPE-1629 Location-bound item validity — slice 1

Pure deterministic registry and validation for context-keyed item validity.

## Boundary

- Schema, validation, normalization, and lookup only.
- No inventory mutation, equipment effects, GameState persistence, or UI.
- Context tags and decay modes are authored evidence; runtime application is deferred.

## Acceptance (slice)

- At least one valid entry can be validated and normalized.
- Invalid entries fail closed with stable error codes.
- Lookup is deterministic.
- Tests cover valid, invalid, normalize, lookup, and context/decay distinction.

## Files

- `src/domain/locationBoundItemValidityRegistry.ts`
- `src/test/locationBoundItemValidityRegistry.test.ts`
- this plan

## Next

Runtime application of validity and decay belongs to later slices or owning systems.
