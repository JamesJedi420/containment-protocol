# SPE-671 False-anomaly diagnostic class — slice 1

## Boundary

Pure deterministic registry of diagnostic classes for subjects that present as matching a true anomaly family while belonging to a false-positive category (pathology, staged deception, false diagnosis, imitation, or curse-adjacent presentation).

Does not implement social-consequence simulation, recategorization state machines, investigation workflows, or campaign mutation.

## Acceptance coverage (slice 1)

- At least one subject entry can present as a true anomaly class while marked false-positive.
- Validation rejects malformed entries.
- Lookup by apparent anomaly class returns matching false-positive records.
- Duplicate ids and invalid categories are rejected at registry construction.

## Non-goals

- Full social consequence execution
- Dynamic recategorization engine
- Integration with folklore truth or investigation systems (later slices)

## Files

- `src/domain/falseAnomalyDiagnosticClassRegistry.ts`
- `src/domain/falseAnomalyDiagnosticClassRegistry.test.ts`
