# SPE-193 Structured language and literacy state (slice 1)

Pure registry implementation for actor language fluency.

## Boundary

- Canonical actor language records with primary (required) and optional secondary language.
- Fluency levels: `none` | `partial` | `fluent` for spoken, reading, and writing independently.
- `resolveIntelligibility` for reception channel (spoken or written) prefers primary then secondary.
- Deterministic, fail-closed on unknown actor or language.
- No full linguistics simulator, no binary understood/not-understood flag, no GameState migration in this slice.

## Acceptance

- Actor profile distinguishes spoken vs written fluency.
- Downstream resolution changes based on channel and literacy.
- Partial intelligibility and literacy asymmetry are representable.
- Targeted tests cover fluency distinction, secondary language, determinism, and sanitize.

See `src/domain/languageLiteracyRegistry.ts` and tests.
