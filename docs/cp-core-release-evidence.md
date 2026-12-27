# CP-core release evidence (SPE-3352)

Generate a deterministic, reviewable acceptance matrix from an explicitly authored evidence snapshot. This command does not execute campaign fixtures, fetch Linear or CI artifacts, verify source contents, approve applicability or exceptions, or decide whole-release readiness. Review the evidence before publishing its results. SPE-3352 and Milestone 2 remain open.

## Run

Use Node 22 and an existing Git checkout containing the assessed commit. No package installation or environment variables are needed.

```text
node scripts/release-acceptance/report.mjs --manifest planning/spe-3352-release-evidence.v1.json --format json
node scripts/release-acceptance/report.mjs --manifest planning/spe-3352-release-evidence.v1.json --format markdown
node --test scripts/release-acceptance/report.test.mjs
```

Output goes to stdout; redirect each format to a separate artifact when needed. Default format is JSON. `--help` prints usage. Exit 0 means a valid report was generated, including an **incomplete** or **blocked** report. Exit 2 means invalid input, unreadable input, or an unavailable/invalid registry. This CLI is a reporting tool, not a new release or CI gate.

## Information-model assessment at `b68859c9`

The complementary [manifest](../planning/spe-3352-information-evidence.b68859c9.v1.json), [source assessment](../planning/release-evidence/b68859c9/information-assessment.md) and generated [JSON](../planning/release-evidence/b68859c9/information-report.json)/[Markdown](../planning/release-evidence/b68859c9/information-report.md) assess `b68859c9e2950b55ed5f3e52d1bbff5f88bb7a61`. Eight existing test files pass 463 tests in the clean-subject run with Node22.23.5/Vitest5.1.0 and strict console enabled. The evidence distinguishes factual truth, witness interpretation, institutional judgment, crowd consensus and agency-known state, without promoting seeded fixtures or certainty hydration into normal gameplay acquisition.

```text
node scripts/release-acceptance/report.mjs --manifest planning/spe-3352-information-evidence.b68859c9.v1.json --format json
node scripts/release-acceptance/report.mjs --manifest planning/spe-3352-information-evidence.b68859c9.v1.json --format markdown
```

Only `comparison-information` is assessed as **warning**; 28 other rows remain unavailable and the report **incomplete**. The full controlled gameplay information comparison remains unverified. Separate literal build execution failed with 27 diagnostics in six unchanged files; this packet does not replace integrated validation or repair that baseline. Exact commands, original hashes, source anchors and five gameplay evidence conditions are in the assessment. See the [bounded slice](../planning/spe-3352-information-evidence-slice.md). Historical snapshots below retain their original results, including their unavailable information coverage; none is rewritten or silently advanced to this revision.

## Provenance and contract telemetry assessment at `a5a537b8`

The [telemetry manifest](../planning/spe-3352-telemetry-evidence.a5a537b8.v1.json) and [source assessment](../planning/release-evidence/a5a537b8/telemetry-assessment.md) assess `a5a537b8a39e2e38e6e888b2a523eb466df5b1e9`. Clean-subject execution passed 65 tests across eleven existing files. Evidence now includes supplied-state continuation, actual profile/contract fixtures, same-week result attribution and information-report provenance across week-close. Constructed fixture inputs and actual harness observations remain explicitly distinguished.

```text
node scripts/release-acceptance/report.mjs --manifest planning/spe-3352-telemetry-evidence.a5a537b8.v1.json --format json
```

This complementary report remains **incomplete**: one telemetry warning and 28 unavailable rows. Conditional upstream diagnostics, full information-model coverage and deeper profile-sensitive producer integration remain unverified. It is not an integrated release census or whole-owner completion; prior snapshots retain their own revisions and results.

## Expanded telemetry assessment at `72888c52`

The [operational telemetry manifest](../planning/spe-3352-telemetry-evidence.72888c52.v1.json) and [source assessment](../planning/release-evidence/72888c52/telemetry-assessment.md) assess `72888c52ca35012141909321fbd2aa7771020074`. Clean-subject execution passed 49 tests across seven existing files. This extends evidence to recorded intake/results, staff-time allocation, authored contract-risk groups and bounded pressure examples, distinguishing actual harness/source-command observations from constructed fixtures.

```text
node scripts/release-acceptance/report.mjs --manifest planning/spe-3352-telemetry-evidence.72888c52.v1.json --format json
```

The complementary report remains **incomplete**: one telemetry warning and 28 unavailable rows. Upstream selector/cadence/overlap diagnostics and broader operational acceptance remain pending; it is not a current integrated census or whole-owner completion. Earlier snapshots retain their own results and revisions.

## Complementary telemetry assessment at `4bb2464b`

The [telemetry manifest](../planning/spe-3352-telemetry-evidence.4bb2464b.v1.json) and [source assessment](../planning/release-evidence/4bb2464b/telemetry-assessment.md) assess the merged hook, context, analysis and profile-segmentation slices at `4bb2464bd5051262f78effffe81daac0474ed497`. Fresh execution passed 29 tests across three existing files. The telemetry row is now a bounded **warning**: diagnostic evidence is available, but broader operational/risk/reward/cadence acceptance and profile-sensitive producer integration are incomplete.

```text
node scripts/release-acceptance/report.mjs --manifest planning/spe-3352-telemetry-evidence.4bb2464b.v1.json --format json
```

This is complementary evidence for one owner dimension, not a replacement integrated census. Its 29 rows contain one warning and 28 unavailable results; earlier snapshots below retain their own revisions and results. Neither SPE-3352 nor SPE-1119 is complete.

## Post-upgrade execution at `63188aec`

The [post-upgrade manifest](../planning/spe-3352-release-evidence.63188aec.v1.json) assesses `63188aec19eba68c56b125da078908d92c100dc4`, after the SPE-3283 Agency route readiness repair and SPE-3737 dependency upgrades. Its [execution index](../planning/release-evidence/63188aec/execution-index.json), [original validator report](../planning/release-evidence/63188aec/requirements-execution.json) and [browser observations](../planning/release-evidence/63188aec/browser-observations.json) retain the clean-checkout provenance and host-local artifact hashes.

```text
node scripts/release-acceptance/report.mjs --manifest planning/spe-3352-release-evidence.63188aec.v1.json --format json
node scripts/release-acceptance/report.mjs --manifest planning/spe-3352-release-evidence.63188aec.v1.json --format markdown
```

The result is **incomplete**, with no current release-blocking failures: 23 rows pass, ten warn and two retain unavailable evidence. All 10,972 unit tests, 24 campaign browser checks and five synthetic error checks passed; browser retries were zero. All twelve measured paths satisfied the existing runtime/state-growth bounds, and literal production build passed. Required release-window validators passed; repository-wide formatting remains an advisory failure. Broader information-model coverage and telemetry-owner applicability remain unavailable, and existing owner limitations are preserved. This is not whole-release readiness or SPE-3352 completion.

Collection used Node 22.23.4, CI=true and STRICT_TEST_CONSOLE=1 with Zustand 5.1.0 and Playwright 1.65.0. Current owner scope and latest comments were compared with the previously fully reviewed owner packet; current execution corroborates the unchanged bounded source/test paths. Historical snapshots remain immutable, including their failures. See the [slice and evidence limits](../planning/spe-3352-post-upgrade-evidence-slice.md).

## Integrated execution at `b121d4f2`

The [integrated manifest](../planning/spe-3352-release-evidence.b121d4f2.v1.json) assesses `b121d4f2a977309a120804b154ee596784d44f59`, combining current campaign fixtures, explicit budgets and bounded owner evidence. Its [execution index](../planning/release-evidence/b121d4f2/execution-index.json), [original validator report](../planning/release-evidence/b121d4f2/requirements-execution.json) and [browser observations](../planning/release-evidence/b121d4f2/browser-observations.json) preserve provenance. Host-local raw artifacts are identified by hashes, not presented as public downloads.

```text
node scripts/release-acceptance/report.mjs --manifest planning/spe-3352-release-evidence.b121d4f2.v1.json --format json
node scripts/release-acceptance/report.mjs --manifest planning/spe-3352-release-evidence.b121d4f2.v1.json --format markdown
```

The result is **blocked**: the full strict-console unit run passed 10,971 tests and failed the Agency maintenance-purchase route test at `src/app/App.systemBoundary.route.test.tsx:27`. Existing SPE-3283 owns that purchase flow and its production-route acceptance. An unchanged four-test diagnostic passed; cause remains unverified, and that pass does not supersede the failure. Literal production build, 24 campaign browser tests and five synthetic error browser tests passed; browser retries were zero. All twelve measured campaign paths satisfied the shipped runtime/state-growth bounds. Advisory formatting failure and incomplete owner/history-information applicability remain explicit.

This execution used Node 22, CI=true and STRICT_TEST_CONSOLE=1 on a clean checkout before publication. All 28 criteria and seven selected validators are classified. The [slice](../planning/spe-3352-integrated-evidence-slice.md) distinguishes current execution from historical owner ancestry and records the repair-owner finding. Earlier blocked snapshots remain unchanged; no snapshot automatically advances with HEAD or grants release readiness.

## Owner evidence at `cb37c23a`

The complementary [owner manifest](../planning/spe-3352-owner-evidence.cb37c23a.v1.json) and [source assessment](../planning/release-evidence/cb37c23a/owner-assessment.md) pin eight subsystem dimensions to `cb37c23afdf71a42a695f21e08497118d31d3efe`. Current checks passed 594 targeted tests and five browser checks. Calibration, simulation validation and explicit authored-path continuity receive bounded passes; persistence, accessibility, UX and replay retain warnings; telemetry applicability remains unavailable.

```text
node scripts/release-acceptance/report.mjs --manifest planning/spe-3352-owner-evidence.cb37c23a.v1.json --format json
node scripts/release-acceptance/report.mjs --manifest planning/spe-3352-owner-evidence.cb37c23a.v1.json --format markdown
```

This report is intentionally **incomplete**: the other release criteria and repository-validation result are not assessed by this owner-only collection. It does not replace either blocked historical campaign snapshot or establish current whole-release readiness. Historical PR ancestry, current executions, unresolved owner limits and Playwright-only UX methodology are distinguished in the assessment. See the [slice](../planning/spe-3352-owner-evidence-slice.md).

## Executed snapshot at `438c8df7`

The [current campaign snapshot](../planning/spe-3352-release-evidence.438c8df7.v1.json) assesses `438c8df709cdb568d156c1581a44d1833983e576`, collected in a clean checkout before publication edits. Its [execution index](../planning/release-evidence/438c8df7/execution-index.json), [original validator report](../planning/release-evidence/438c8df7/requirements-execution.json), and [browser observations](../planning/release-evidence/438c8df7/browser-observations.json) retain provenance, commands, results and scope. Raw logs and HTML reports are host-local, with hashes in the index; those references are not public downloadable artifacts.

```text
node scripts/release-acceptance/report.mjs --manifest planning/spe-3352-release-evidence.438c8df7.v1.json --format json
node scripts/release-acceptance/report.mjs --manifest planning/spe-3352-release-evidence.438c8df7.v1.json --format markdown
```

The result is **blocked**: required `unit-tests` failed in the full execution (10,968 passed, one failed). `src/app/App.test.tsx:384` could not find the Cases heading after returning from Reports. The unchanged focused file subsequently passed all 44 tests; this diagnostic does not supersede the full failure or establish its cause. The specific repair owner remains **UNVERIFIED**; the registry's SPE-10 reference does not establish repair ownership. AC-08 stays unavailable. Full collection used `CI=true` with `STRICT_TEST_CONSOLE` unset; the focused diagnostic enabled it. Neither run is misrepresented as an identical hosted environment. In particular, the full collection differs from hosted CI console enforcement and does not predict whether hosted CI reproduces this failure; no CI setting was changed.

All 24 campaign browser tests and five separate synthetic error-reporting browser tests passed without retries. Literal `npm run build` passed, as did typecheck, lint and backlog validation. Advisory repository formatting failed and is retained. The original release change window starts at `8596b04efc82a807d0a334c195e73d8e533ba58e`; validation of this evidence-only publication uses its own narrower diff and cannot erase the release-window failure.

The observations strengthen bounded intervention/inaction, dossier-access convergence, delayed consequences and authored two-week quiet-period coverage. They do not establish every information/incident criterion, subsystem owner signoff, explicit performance budgets or whole-release readiness. SPE-3352 remains In Progress. See the [publication slice](../planning/spe-3352-current-campaign-evidence-slice.md). Historical snapshots remain unchanged and neither snapshot advances automatically with HEAD.

## Executed snapshot at `de3f1eb6`

The separate [executed snapshot](../planning/spe-3352-release-evidence.de3f1eb6.v1.json) assesses full revision `de3f1eb6caa90be0b87d5e20297dd3d190500e0a`. Its [execution index](../planning/release-evidence/de3f1eb6/execution-index.json) records the clean-checkout provenance, commands, environment, results and SHA-256 references to retained host-local artifacts. The original bootstrap remains unchanged. Neither snapshot automatically advances with HEAD.

```text
node scripts/release-acceptance/report.mjs --manifest planning/spe-3352-release-evidence.de3f1eb6.v1.json --format json
node scripts/release-acceptance/report.mjs --manifest planning/spe-3352-release-evidence.de3f1eb6.v1.json --format markdown
```

This snapshot is **blocked** by its actual required unit-test failure: 999 files passed and one failed; 10,849 tests passed and one failed. The unchanged Agency-route maintenance-package test also failed in a separate four-test diagnostic run. Its cause and authoritative subsystem repair owner remain unverified. The reporter retains registry owner SPE-10 on the validator row; that organizational container is not proof of repair ownership, and AC08 remains unavailable.

The other four required validators passed, including all 14 Chromium tests with no retries and the Vite bundle. The standalone full production build exited 2 with 409 TypeScript error lines; SPE-3375 retains remediation ownership. The advisory census command passed by successfully publishing those diagnostics, while repository formatting failed as an advisory check. These results are distinct.

The [browser observations](../planning/release-evidence/de3f1eb6/browser-observations.json) retain connected replay and support attachments. Their assertions cover visible outcomes and selected carryover only. The support screenshot retains the previously documented partial-group/Resolved snapshot-label limitation. Broader canonical replay, whole-report equality, human evidence, thresholds and all eight owner dimensions remain unavailable. No exception is approved here.

The committed validator JSON is a formatted copy of the actual execution report for the historical change set from `265cf70b` to `de3f1eb6`; it is not a release-wide validator census. Artifact `revision` fields identify what was tested, even though these evidence files are published in a later commit. Publication checks assess that later diff separately and do not overwrite the pinned execution.

The bootstrap manifest deliberately assesses `265cf70ba2c6d14c5a583ba512333fff1e409736`, the main commit before this implementation. Running it on a later checkout still reports that snapshot. It does not automatically assess HEAD or current main. The CLI reads SPE-3348's registry from that exact commit using `git show`, without a shell, rather than reading a potentially changed working-tree registry. It reuses the repository's fixed-search-path spawn helper and requires an absolute Git executable; ambient PATH entries cannot supply Git. Registry lookup has a 15-second timeout; a timeout returns exit 2 through the same error path as unavailable history. Missing Git in the helper's supported install locations or missing Git history is an error; use an existing supported Git installation and fetch the intended commit through the normal repository workflow before retrying.

## Evidence contract v1

Top-level fields are `schemaVersion: 1`, `owner: "SPE-3352"`, `subjectRevision` (full lowercase 40-character Git SHA), `assessments` (array), and optional `validation` (null or the wrapper below). The twelve original issue acceptance criteria, seven controlled campaign comparisons, eight required owner dimensions and five CP-CAS-2.0 visual criteria have stable IDs in `CRITERIA` in the reporter. The separate `full-build` row belongs to SPE-3375. Omitted assessments remain visible as unavailable; unknown or duplicate IDs are rejected.

### Controlled campaign comparisons

These rows map to SPE-3352's approved **CP-wide emergent-story integrity — controlled campaign trajectories** requirements. Each remains owned by SPE-3352 for evidence aggregation; gameplay implementation and remediation stay with the authoritative subsystem owner named in the evidence.

| Stable ID                 | Required comparison evidence                                                                                                                                                                                 |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `comparison-intervention` | Legitimate intervention versus inaction or another supported choice, with causal differences only where the scenario supports them.                                                                          |
| `comparison-incidents`    | Existing incident activation, coexistence, exclusion, collision, deferral or expiry affects subsequent operational state; no artificial crisis is required.                                                  |
| `comparison-information`  | Changed discovery or information access preserves established history and distinguishes world truth, assessment, public belief and player knowledge.                                                         |
| `comparison-delayed`      | A relevant action, inaction or independent event causes a later consequential difference through existing owners.                                                                                            |
| `comparison-quiet`        | A supported low-crisis or no-new-major-incident interval retains ordinary decisions and independent world activity without forced drama.                                                                     |
| `comparison-divergence`   | Canonical outputs and downstream decisions differ causally where appropriate; legitimate convergence and irrelevant changes do not force divergence.                                                         |
| `comparison-continuity`   | Identical authoritative inputs reproduce outcomes, and each compared campaign preserves its own history, information, event identity and durable consequences across applicable reloads without duplication. |

Paired evidence must identify shared seeded/authored pre-campaign history, rules/configuration and applicable initial state. Controlled-difference pairs must also identify the single causally meaningful varied input; identical-input replays for `comparison-continuity` keep those inputs unchanged. Reuse existing fixtures and SPE-2251 baseline evidence. This mapping introduces no new narrative engine, mandatory escalation, terminal-success state or Academy acceptance requirement.

### CP-CAS-2.0 visual readiness

For each required row, cite the responsible owner's evidence at the subject revision. Identify the affected surfaces, asset revisions, states and supported targets in scope. Route failures to the existing remediation owner.

- `visual-approval` (SPE-1449) records the applicable standard and version, production approval for the exact asset revision, originality, rights and brand neutrality.
- `visual-coverage` (SPE-1450) records affected release-bound coverage, migration dispositions and compatible fallback coverage.
- `visual-consistency` (SPE-1452) records consistency and readability across representative routine play, state changes and exceptional events. Limit conclusions to the sample.
- `visual-binding` (SPE-3535) records approved-only runtime binding, identity and continuity, including deterministic fallback.
- `visual-package` (SPE-3149) requires actual resolution and diagnostics in the supported packaged application. If only private exemplars, policy adoption, component tests, development-mode resolution or a successful build are available, record `unavailable`.

An approved compatible generic, icon or text fallback or an authorized medium-specific variation can meet its own requirement. It cannot waive mandatory compliance, rights, access, accessibility, production approval, binding or packaging requirements. Cite applicable localization, accessibility and UX evidence from their existing owners and retain the independent `owner-accessibility` and `owner-ux` assessments. Record an unresolved mandatory failure as `fail` even when another row passes.

### Assessment rules

The schema-v1 input shape is unchanged. Older manifests still parse. The current reporter lists each omitted comparison or visual row as `unavailable-evidence`. For example, the original seed now has seven unavailable comparisons and five unavailable visual rows in addition to its earlier gaps. The counts in the historical snapshots above describe their original executions. Use the corresponding historical reporter revision to reproduce those row sets. Reporting does not rerun checks or refresh evidence.

Each assessment contains:

- `id`, `result`, and a nonempty `rationale`.
- `evidence`: an array of `{ source, revision, scope }`. Source is a reviewable URL or artifact reference, revision is the commit actually evidenced, and scope states exactly what that evidence establishes. Scope is reviewed prose, not an automatically verified assertion. Except for `unavailable`, results require at least one evidence entry.
- `remediationOwner`: an existing `SPE-*` owner when result is `fail`. The reporter validates syntax; the reviewer must verify ownership in Linear. Completed historical evidence owners are not reopened.
- `approval: { reference, reason }` when result is `accepted-exception`. The reference must identify explicit approval; supplying text does not confer approval. `not-applicable` also requires rationale and source evidence, including the authority for applicability.

Results map to `pass`, `release-blocking-failure`, `warning`, `accepted-exception`, `unavailable-evidence`, and `not-applicable`. `fail` blocks for the fixed acceptance criteria. The standalone full-build observation maps a current failure to a warning because it cannot independently grant required-validator authority. Required build failures from SPE-3348 are separately blocking validator rows.

Evidence from any different revision makes the assessment unavailable for the subject revision, while retaining the observed result, source, scope, owner and approval record. This is deliberately conservative: ancestry, an unchanged file, or a previously green CI job is not automatically a reconciled current result. To reconcile evidence, supply a reviewed result for the actual assessed revision with its traceable justification; do not relabel the original execution's revision. No age-based expiration or automatic waiver is invented.

## Consume SPE-3348 execution evidence

Capture the actual execution JSON, preserving its source artifact and assessed revision. Resolution-only and dry-run output are not execution evidence. Set `validation` to:

```json
{
  "revision": "<full commit actually tested>",
  "source": "<CI artifact or retained execution-report reference>",
  "report": {
    "policyOwner": "SPE-3348",
    "files": ["<actual declared change-set path>"],
    "results": [
      { "id": "<selected validator>", "status": "passed", "detail": "<invocation/result>" }
    ]
  }
}
```

Use the runner's full JSON report here; its additional fields are accepted. For example, retain stdout from `npm run verify:requirements -- --base <recorded-base> --json` with `--silent` passed to npm so npm's command banner does not enter the JSON. Preserve stderr separately. Review the declared changed files and any exclusions against the actual run. This reporter does not authenticate artifacts or infer a release-wide validator set from a narrow change set.

For a parseable execution artifact, also set the existing `VALIDATION_JSON_ISOLATE=1` environment switch: the runner then sends captured child stdout/stderr to stderr, keeping its own stdout JSON clean. Use `--ci` for registered CI-shaped invocations and `CI=true` for the browser harness's isolated server behavior. Preserve the process exit code separately; a valid JSON report can contain required failures.

Required/advisory enforcement is recomputed from `report.files` and the subject commit's canonical registry. Supplied `ok`, `requiredIds`, `missingRequired`, result enforcement and excluded-result lists cannot suppress required rows. Duplicate/unselected validator results and unknown statuses are rejected. Missing, unavailable, selected-only and skipped executions remain unavailable, including skipped exceptions: validator-waiver policy is not added in v1. Historical execution reports cannot pass current rows.

Current policy distinguishes required `vite-build` (`build:bundle`) from advisory `typecheck`. `npm run build` includes `tsc -b` and is a separate observation. Passing Vite never proves a green full build. If an approved future registry selects the full build as required and its current result fails, this reporter classifies it as release-blocking. SPE-3348 retains policy authority; SPE-3375 retains build remediation.

## Read the summary

`blocked` means at least one release-blocking failure exists. Otherwise any unavailable row yields `incomplete`. Only fully assessed inputs yield `satisfied-for-declared-scope`; this is subject to all listed warnings, approved exceptions, applicability decisions and evidence limits. None of these labels closes SPE-3352, proves Milestone 2, or declares the whole release ready.

The report retains every source revision and scope, historical observed results, missing evidence, remediation owners, warnings and approval references in both formats. Every row includes its canonical owner issue URL even when evidence is unavailable; failures also include a remediation issue URL. Rows, evidence entries and JSON keys are deterministically ordered. Runtime timestamps and host paths are not generated. The bootstrap has no accepted exceptions, no current execution report and no invented performance thresholds. Its report stays incomplete. Fixtures remain independently executable through their existing Vitest/Playwright harnesses; their prior evidence is not rerun by generation.
