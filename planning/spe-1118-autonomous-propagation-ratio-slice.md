# SPE-1118 Autonomous propagation ratio (slice 1)

## Boundary
Pure deterministic registry and projection for the externally-seeded versus internally-generated addition ratio and autonomy band. No live simulation, alerting consumers, or persistence beyond the record itself.

## Acceptance covered
- Distinct recording of seeded and generated additions
- Deterministic band transitions over a bounded window
- Projection suitable for downstream planning
- Validation of thresholds and non-negative additions

## Files
- `src/domain/autonomousPropagationRatioRegistry.ts`
- `src/domain/autonomousPropagationRatioRegistry.test.ts`

## Tests
Targeted Vitest covering validation, band computation, and projection.
