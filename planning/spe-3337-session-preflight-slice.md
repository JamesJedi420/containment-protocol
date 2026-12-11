# SPE-3337 Slice A — session-conflict and handoff-readiness preflight

| Field     | Value                                                                                                                                             |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Linear    | [SPE-3337 — Approved implementation session continuity](https://linear.app/spectranoir/issue/SPE-3337/approved-implementation-session-continuity) |
| Status    | Done                                                                                                                                              |
| Ownership | Shared-system-owned; Containment Protocol Tooling / Developer Experience                                                                          |
| Branch    | `codex/spe-3337-session-preflight`                                                                                                                |
| Base main | `265cf70ba2c6d14c5a583ba512333fff1e409736`                                                                                                        |
| Delivery  | First of two sequential non-child slices under SPE-3337                                                                                           |

## Goal

Slice A merged in [PR #4630](https://github.com/JamesJedi420/containment-protocol/pull/4630) at `ad21424a4804e22a40a6bbef10454cdc84835016` on 2026-11-03. This status records the completed slice, not independent completion of the broader SPE-3337 parent.

Implement a versioned, read-only preflight for one already-approved, explicitly named implementation boundary. The preflight must distinguish a safe start or resume from known conflicts and unverifiable evidence without selecting replacement work or creating a persistent session authority.

## Boundary

### Included

- Version 1 handoff/evidence input validation.
- Pure deterministic `ready`, `blocked`, or `unknown` evaluation.
- Source freshness and stable reason codes.
- Separate Linear lifecycle and GitHub implementation evidence.
- Local-checkout and Codex-managed-worktree branch-form rules.
- Fixed read-only local `git` and `gh` evidence collectors.
- Standard-input CLI with no repository handoff file.
- Focused Node tests.
- SPE-3348 required-validator registration and selection tests.
- Canonical handoff documentation.

### Excluded

- SPE-3338 queue projection or SPE-3339 next-work selection.
- SPE-3493 evidence indexing.
- Persistent locks, leases, reservations, schedulers, or session databases.
- Linear writes, issue creation, approvals, or lifecycle mutation by the preflight.
- Branch/commit/push/PR creation, closing, review, or merge commands.
- GameState, campaign persistence, week-close, reports, or player UI.
- Slice B `.codex` environment/actions, GitHub Copilot profile changes, the `skills` directory under `.agents`, and `.worktreeinclude`.

## Implementation surfaces

- `scripts/session-preflight-core.mjs`
- `scripts/session-preflight.mjs`
- `scripts/session-preflight.test.mjs`
- `scripts/validation/session-preflight-selection.check.mjs`
- `scripts/validation/validators.v1.json`
- `package.json`
- `docs/session-preflight.md`
- `docs/agent-session-handoff.md`
- this slice record and the existing backlog handoff projection

## Readiness rules

- `start` is blocked by any open pull request under the current one-active-slice policy.
- `resume` requires exactly one open PR with verified issue, head branch, and `main` base matching the handoff.
- Ambiguous PR ownership, stale or unavailable required evidence, source disagreement, and lifecycle/implementation contradiction return `unknown`.
- A local start requires clean synchronized `main` at the expected base.
- A Codex managed-worktree start may use detached HEAD only when clean and exactly at the expected base.
- `blocked` and `unknown` both prohibit substantive implementation.

## Test matrix

Focused coverage includes:

- clean synchronized local start;
- matching same-issue resume;
- same, unrelated, and multiple open-PR conflicts;
- unverifiable PR ownership;
- dirty worktree and local-main divergence;
- valid and mismatched Codex detached worktrees;
- unavailable, stale, malformed, and contradictory evidence;
- completed/canceled lifecycle and changed blockers/dependencies;
- Linear versus merged/current-main evidence disagreement;
- merged evidence with unavailable Linear evidence, without an invented lifecycle conflict;
- shared CP-core/Academy contract behavior;
- fixed read-only Git and GitHub command sets;
- deterministic locale-independent reason ordering;
- fail-closed handling of empty remote-main output and valid-but-non-array PR JSON;
- deterministic SPE-3348 validator selection.

## Validation

Current direct evidence:

- Node 22 focused preflight suite: **21/21 passed** after SHA, issue-ID, argument-parser, timestamp, PR-ownership, ordering, malformed-collection, empty-remote, and unavailable-lifecycle hardening.
- Full-diff audit caught and corrected a malformed duplicate manifest entry before review.
- Amazon Q review findings for lifecycle evidence, remote-main collection, regex reuse, and validation sorting were addressed with focused regressions.
- Hosted exact-head requirements, lint, formatting, backlog-handoff, and independent review remain merge gates.

Run, at minimum:

- `npm run verify:session-preflight`
- `npm run verify:requirements:test`
- `npm run verify:requirements -- --base origin/main`
- `npm run verify:backlog-handoff`
- `npm run lint`
- truthful formatting checks and any additional selected validators
- independent full-diff review and hosted CI

## Completion and follow-up

### PR #4630 discovery and branch-syntax review fixes

The existing trusted executable search now includes `%ProgramFiles%\GitHub CLI`, correcting `ENOENT` for standard Windows installations without using an arbitrary caller PATH or shell. The input validator rejects malformed literal intended branch names before returning readiness. A focused regression compares valid/invalid names with read-only `git check-ref-format --branch` in both execution modes; checkout-history shorthand is not an accepted literal branch.

Node 22 validation for this correction: 38 focused preflight/selection checks passed on Windows, including the actual `spawnSafe('gh', ['--version'])` launch. That installed-binary check explicitly skips on non-Windows hosts or when the standard installation is absent. No package manifest or lockfile change. Review and hosted CI must validate the pushed correction before merge. Hermes checkpoints for this bounded correction are direct: delegation overhead exceeds the small evidence volume; earlier failed Hermes access is not counted as successful review.

Slice A is complete only after merge evidence and truthful Linear reconciliation. SPE-3337 remains open because Slice B and the parent’s original handoff/diagnostic acceptance remain separate obligations. Slice B must begin in a new implementation session after Slice A merges and the clean-main/open-PR gate passes.

### Remaining PR #4630 review concerns

The review correction binds the named handoff workstream to required Linear workstream evidence and independently compares Git origin repository identity with the requested GitHub repository. Missing or contradictory evidence returns `unknown`. Canonical GitHub HTTPS and SSH remotes are supported; unsupported aliases/hosts and credential-bearing URLs fail closed without exposing the URL. Each read-only collector command has a 30-second timeout with interactive credential prompts disabled. Freshness and future-clock tolerance retain millisecond precision for all evidence sources.

The focused Node 22 preflight/selection suite passes 42 checks, including exact freshness boundaries, missing/mismatched workstream evidence, a fork with identical main SHAs, supported and unsupported remote forms, and timeout propagation. Existing older review fixes remain covered by malformed-source, provenance, identifier, fixture, and collector regressions. This is a correction to the unmerged version-1 contract; fixtures and operator input examples include the required evidence fields. No runtime, dependency, or Slice B changes. Hermes triage uses the documented direct fallback after the earlier failed bounded attempt; no successful delegated review is claimed.
