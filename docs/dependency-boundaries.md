# Dependency Boundaries: Containment Protocol

## Layer Definitions

- **Domain** (`src/domain/**`): Core simulation logic, rules, math, state transitions, persistence. No imports from orchestration, projections, or UI.
- **Orchestration/Store** (`src/app/store/**`): State management, selectors, and orchestration. May import from domain, but not from projections or UI.
- **Projection/View-Model** (`src/features/*View.ts`, `src/features/*Selectors.ts`): Pure selectors and view-models. May import from domain and store, but not from UI components or other features' projections.
- **UI/Components** (`src/features/**`, `src/components/**`, `src/styles/**`): Presentational React components, layout, Tailwind, static content. Prefer projection/selectors. A narrow exception is allowed for canonical domain summary/formatter helpers when they are the single owner of explanatory output and prevent duplicate truth in UI.

## Allowed Dependency Directions

- Domain → (none)
- Store/Orchestration → Domain
- Projection/View-Model → Domain, Store
- Feature projections → Canonical shared projections in `src/features/shared`
- UI/Components → Projection/View-Model
- UI/Components → Stable canonical domain summarizers/formatters for deterministic surfacing only
  - Examples: report note formatting, typed outcome/consequence summaries, distortion summaries, cadence/threshold summaries
  - Non-examples: simulation mutators, raw resolution math, direct state transition helpers

## Disallowed

- Feature-to-feature direct imports (e.g., `src/features/teams` importing from `src/features/cases`)
- UI importing from broad domain internals when a projection or canonical summary helper is not the intent
- Projections importing sibling feature projections (use canonical shared ownership)
- UI re-deriving distortion summaries, consequence ladders, countermeasure/resistance explanations, or outcome-band text from raw state when a canonical helper already exists

## Interface Extraction Guidance

- If multiple features need shared logic, extract to a projection or selector in a stable shared location (e.g. `src/features/shared/` — `src/features/shared/teamView.ts` is an existing example — or a `selectors` directory under `src/app/store/`).
- If the shared logic is itself canonical simulation interpretation, keep it in domain and expose a narrow deterministic helper rather than duplicating the interpretation in multiple UI surfaces.
- Do not move large blocks of code; prefer narrow, stable interfaces.

## Guardrails

### Audited cross-feature UI interfaces (SPE-3438)

UI consumers may use a sibling feature's stable canonical `*View`,
`*IntelProjection`, or `*Projection` interface, as recognized by the existing
boundary test. This does not permit projections to import sibling projections.
`operations/historicalRouteReplayView.ts` exposes the owning feature's existing
pure replay adapters and knowledge visibility gate without duplicating them.
The reusable replay, trend-summary, and operations-left panels live in
`src/components`; feature UI components
must not import sibling UI components directly.

`features/shared` owns the common case-row calculations and filter contract,
team view, template-family helper, and event-feed filter codec/labels. Dashboard
aggregation imports these shared owners rather than sibling feature projections.
Case-specific triage augmentation stays in `cases/caseView.ts`; the team, report,
and intel interfaces retain their existing public paths through shared delegation.
Shared projections must not import back into a feature.

The event feed, operations report, dashboard and shell status bar projections, and
the deployment history selector, also live in `features/shared`. The earlier
paths of the four projections re-export them so existing UI consumers are
unchanged. The selector has no re-export at its earlier path.

`features/shared/personnelQueryView.ts` evaluates structured personnel filters,
text queries, and optional two-key sorting over compact player-visible records.
The Agents adapter in `agents/agentListView.ts` owns the searchable-field allowlist
and URL codec. The shared evaluator receives no raw game state or feature imports.

`features/shared/operationsRouteDrillDown.ts` owns shared UI navigation and consumes
the shared feed codec, preserving canonical filter and return-link semantics.
It is a UI navigation helper, not a simulation or store dependency.
The bounded dependency inventory and retained UI-interface exceptions
are in `planning/spe-3438-cross-feature-import-slice.md`. Repository-wide deep
import enforcement remains SPE-3437.

### Affiliation work-queue operational decisions (SPE-3436)

`src/domain/affiliationFileWorkQueueDecisions.ts` resolves the operational queue
entry from canonical person-status snapshots and existing workflow records.
The store uses its entry lookup for the ten existing affiliation commands;
record builders, mutation guards and persistence ownership stay unchanged.
`src/features/operations/affiliationPersonStatusMirrorView.ts` adds display copy,
status labels and queue ordering to those decisions. Neither domain nor store
imports that feature projection. The SPE-3436 contract test covers these recovered
imports; repository-wide boundary enforcement remains SPE-3437.

### Front-desk authored contract (SPE-3435)

`src/domain/frontDeskTriggers.ts` and `frontDeskChoices.ts` own the authored trigger
and consequence definitions. `frontDeskAuthored.ts` selects notice variants, route
IDs, and choices using those definitions and existing domain helpers. Stability
analysis consumes this metadata directly. `src/features/operations/frontDeskView.ts`
owns briefing copy, tones, action links, and hub projections. The feature trigger
and choice modules are compatibility re-exports of the canonical domain definitions.
No domain module calls the feature projection or registers a React component.

The unused `appRoutes` example was removed from `screenRouting.ts`. The incident
mock remains dormant, as documented in `src/features/incidents/README.md`;
`src/app/App.tsx` remains the active React routing owner. Domain routing retains
only deterministic condition evaluation and branch selection.

- `eslint.config.js` currently has no dedicated dependency-import restriction.
- `test/boundary-enforcement.test.ts` parses TypeScript and TSX imports, re-exports,
  literal dynamic imports and inline `import()` types. Test-file exclusion applies
  to import sources only; a production source that resolves to a sibling test file
  is still classified by the target's owning layer. Its virtual fixtures check the
  rule matrix. Its production inventory lists prohibited edges, diagnostics and
  excluded test imports separately. Existing prohibited edges remain open in the
  [SPE-3437 baseline](../planning/spe-3437-dependency-boundary-regression-slice.md).
- Shared targets include `src/features/shared/**` and root `src/features/*.ts`.
  Feature projection sources include `*Selectors.ts`, plus the non-UI helpers
  named with a reason in `approvedProjectionHelpers` in
  `test/importBoundaryClassifier.ts`. A named helper may not import UI. A sibling UI consumer's
  stable target must resolve to a non-index `.ts` View, Projection or
  IntelProjection. Sibling Selectors targets, TSX files, indexes and unresolved
  sibling targets remain prohibited. UI-to-domain and domain-to-store imports
  are diagnostic in this inventory.
  The test fails on any production finding for `domain-feature-import`,
  `store-feature-import` or `shared-feature-back-import`. Under those rules, domain
  and store may not import features, components or styles, and shared projections
  may not import a feature. These directions have no baseline rows. The remaining
  prohibited edges are reported without failing until their baseline is reconciled.
- `src/test/crossFeatureImportRecovery.contract.test.ts` protects the bounded
  SPE-3438 consumers and verifies shared projection ownership has no back-imports.
  Repository-wide deep-import and layer enforcement remains SPE-3437.

---

## Projection boundary for high-coupling surfaces (SPE-46)

Knowledge-heavy, exploration-heavy, and hub-facing features must route derived state through **centralized projections / view-model builders** (`src/features/*View.ts`, shared selectors) instead of recomputing ad hoc logic inside routes or leaf components. Hub projections should expose **bounded actionable summaries** — enough to decide — not raw simulation noise that couples unrelated screens.

Use the checks above as the current enforcement evidence; the written contract is
broader than the import inventory.
