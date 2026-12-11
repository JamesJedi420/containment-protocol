# SPE-1585 slice 1 — Deadline source metadata registry

One-page implementation plan. Linear: [SPE-1585](https://linear.app/spectranoir/issue/SPE-1585/deadline-source-metadata).

## Goal

Pure deterministic registry for causal source metadata on contract clocks. Records source type, explanation tag, and shift behavior so clocks can be tagged without embedding the clock itself.

## Scope

- `src/domain/deadlineSourceMetadataRegistry.ts`
- Validation, explanation, and pure shift helpers
- Targeted tests
- This planning note

## Constraints

- Deterministic only
- No new clock engine or simulation timer
- Compact tags; no sprawling ontology
- Slice 1 registry only

## Acceptance

- Records support documented source types and shift behaviors
- Validation covers malformed/empty cases
- Explanation and shift differ by source type
- Tests exercise tagging, explanation, and shift
