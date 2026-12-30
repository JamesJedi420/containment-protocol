# SPE-299 Unstable Salvage Decay and Stabilization — slice 1

Pure deterministic registry for post-recovery decay of unstable salvage.

## Boundary

- Pure types, validation, projection, and advance for decay records.
- Distinct from ordinary stable recovered material.
- No GameState persistence, universal spoilage, chemistry, or market models.
- No franchise tokens in identifiers or labels.

## Acceptance (slice 1)

- `validateUnstableSalvageDecayRecord` rejects malformed, empty, out-of-range, and franchise-token inputs.
- `projectUnstableSalvageDecay` derives decay state and collapses value when decayed.
- `advanceUnstableSalvageDecay` advances only unhandled unstable records and preserves value on handling paths.
- Unit tests cover validation, projection, advance, stable distinction, and franchise rejection.

## Out of scope

- Persistence, GameState wiring, salvage extraction flows, and market pricing.
