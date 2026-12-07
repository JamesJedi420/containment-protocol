# SPE-1122 — Coercion source tagging grammar (slice 1)

## Boundary

Pure `src/domain/coercionSourceTagRegistry.ts`. Explicit reusable tags
(physical_restraint, social_threat, rank_order, legal_compulsion,
ritual_compulsion, possession, addiction, panic, misinformation,
prophecy_pressure, debt, blackmail, sedation, system_override) with
validation and a deterministic consent-confidence projection seam.

No GameState, no UI, no new causal ontology. Downstream systems (autonomy,
ethics, custody, reporting) consume the tag set; they remain authoritative
for their own decisions.

## Acceptance evidence (this slice)

- Multiple simultaneous tags validated.
- Action can carry explicit tags rather than a generic compelled flag.
- Consent projection lowers confidence deterministically when tags present.
- Targeted unit tests cover validation, coexistence, and projection.

## Deferred

Full integration into autonomy packets, ethics review, or custody workflows
remains with their owning issues.
