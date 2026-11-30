# SPE-3782 — Research-derived capability acquisition and operational application (slice 1)

**Scope authority:** [SPE-3782](https://linear.app/spectranoir/issue/SPE-3782). Existing approved issue. Branch `grok/spe-3782-research-derived-capability-acquisition` from main `e8974f8664ab5c714d24b1f69cf5a49333eb6f6e`.

## Implementation

- `src/domain/researchDerivedCapabilityAcquisition.ts`: pure function that maps one eligible research milestone completion to a single CapabilityAcquisitionRecord. Rejects missing, invalid output type, missing id, invalid tick, and duplicate capability. Preserves provenance. Sets known=true, operationallyReady=false.
- `src/test/researchDerivedCapabilityAcquisition.test.ts`: happy path, error cases, duplicate rejection, provenance preservation.

No second research queue, registry, knowledge model, progression framework, or action resolver is introduced. Integration with existing SPE-1417, SPE-1339, SPE-3342, SPE-2995 and GameState persistence is deferred. This is the acquisition boundary only.

## Verification

Targeted test file. Full suite, lint, and CI pending on PR.
