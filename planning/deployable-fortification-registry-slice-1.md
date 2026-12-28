# SPE-259 — Deployable chokepoint fortifications and restore-state nodes (slice 1)

**Scope authority:** [SPE-259](https://linear.app/spectranoir/issue/SPE-259). Medium-priority, existing CP-core issue. Branch `grok/spe-259-deployable-fortification-registry` from main `afe649ecea603da85d16693f6cbd3fd4dc97c2d0`.

## Implementation

- `src/domain/deployableFortificationRegistry.ts`: Pure deterministic validation and lookup for fortification entries that distinguish portable item-state from deployed structure-state, with deploy triggers, restore support, and chokepoint value.
- `src/test/deployableFortificationRegistry.test.ts`: Covers valid entry, missing fields, portable/deployed identity collision, empty triggers, invalid value, label normalization, and state lookup.

No existing gameplay authority is replaced. This registry is for planning and validation only; it does not simulate deployment, mutate campaign state, persist objects, or connect to fortification runtime systems. Deploy and restore are represented as metadata only. No source-extraction candidates are promoted.

## Verification and boundaries

Targeted `src/test/deployableFortificationRegistry.test.ts`. The module is pure and unreferenced by campaign state by design. Runtime integrations to fortification systems, command-word artifacts, and tactical node behavior are deliberately deferred by SPE-259.

Do not assert merge, green CI, production readiness, parent closure, or implementation of any deferred owner until separately verified.
