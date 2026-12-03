# SPE-1307 — Mission-mode taxonomy (slice 1)

**Scope authority:** [SPE-1307](https://linear.app/spectranoir/issue/SPE-1307). Existing CP-core issue. Branch `grok/spe-1307-mission-mode-taxonomy` from main `85a4eb8356f56757bee035d015d1c67e77b05049`.

## Implementation

- `src/domain/missionModeTaxonomyRegistry.ts`: pure deterministic registry of five top-level mission modes (facility breach response, off-site recapture, exploration/knowledge, rival-organization operations, procedural/flat-tactics). Records carry operational intent frame and success pressure. Validation rejects unknown ids, self-distinction, and marking the procedural mode as default. Classification helper demonstrates that the same incident family routes differently under different modes.
- `src/test/missionModeTaxonomyRegistry.test.ts`: canonical mode validation, rejection of invalid records and procedural-as-default, lookup, differential classification of the same family, and stability.

No objective libraries, routing engines, sequencing, region-specific logic, or campaign finale behavior are implemented. The procedural mode is explicitly non-default. Pure module; no GameState or persistence changes.

## Verification and boundaries

Targeted `src/test/missionModeTaxonomyRegistry.test.ts`. Full repository checks and CI remain the responsibility of the integrator. Runtime connections to incident surfaces and action-budget owners are deferred.

Do not assert merge, green CI, production readiness, or parent closure until separately verified.
