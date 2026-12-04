# SPE-1582 Signal and weather anomaly objective pack — slice 1

## Boundary

Pure deterministic registry and selection for bounded objective packs centered on non-entity signal and weather anomalies.

No runtime mutation, GameState changes, UI surfaces, weather engine, or actor-centered investigation logic.

## Delivered

- `src/domain/signalWeatherAnomalyObjectiveRegistry.ts` — types, validation, `selectObjectivePack`, `generateObjective`
- `src/test/signalWeatherAnomalyObjectiveRegistry.test.ts` — coverage for validation, selection, and class-differentiated generation
- Test inventory entry

## Acceptance mapping

- At least one signal and one weather pack exist and validate without requiring a primary hostile entity.
- Downstream effects (route, witness, equipment, timing) are represented.
- Objective family and generated title differ by anomaly class (signal → source_tracing/trace; weather → stabilization).
- Deterministic selection and generation covered by tests.

## Out of scope (later slices)

- Runtime objective generation wiring
- Map / environment weighting integration
- Persistence / save-load
- Full objective family content catalog
