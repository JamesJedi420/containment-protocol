# SPE-1741 — Contract dossier schema (slice 1)

Bounded pure registry. No GameState, UI, contract generation, briefing display, evidence intake, or debrief pipelines.

- `src/domain/contractDossier.ts`: dossier id, objective, context, stakeholder, authorization, source confidence, official lie, omitted facts, hidden context flags, likely true risk, constraints, exposure concerns, briefing metadata, reward kind/detail; validation, normalization, lookup.
- `src/test/contractDossier.test.ts`: fixture validation, sort, lookup, duplicate/missing rejection.
- Fixtures demonstrate structured intake, incompleteness/hidden context, constraints/exposure, and non-cash reward (facility access, political favor).
