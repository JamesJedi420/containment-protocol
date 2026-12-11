import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { evaluateSessionPreflight } from './session-preflight-core.mjs'
import { collectGitHubEvidence, collectLocalSessionEvidence } from './session-preflight.mjs'
import { renderSessionHandoff } from './session-preflight-presentation.mjs'
import {
  baseInput,
  CHECKED_AT,
  OTHER_SHA,
  SHA,
  reasonCodes,
} from './session-preflight-test-fixtures.mjs'

const UPDATED_AT = '2026-11-03T03:29:00.000Z'
function pr(overrides = {}) {
  return {
    number: 42,
    url: 'https://github.com/JamesJedi420/containment-protocol/pull/42',
    headBranch: 'other/work',
    baseBranch: 'main',
    issueId: 'SPE-100',
    ownershipVerified: true,
    state: 'open',
    merged: false,
    headSha: OTHER_SHA,
    updatedAt: UPDATED_AT,
    isDraft: true,
    changedPaths: ['docs/other.md'],
    ...overrides,
  }
}
function item(pullRequest, disposition = 'blocked') {
  return {
    number: pullRequest.number,
    headSha: pullRequest.headSha,
    updatedAt: pullRequest.updatedAt,
    isDraft: pullRequest.isDraft,
    disposition,
    reason: 'Current explicit author-only repair hold, not merely a draft or assignment',
    nextAction: 'Existing author corrects the documented finding, then requests fresh review',
    checkedAt: CHECKED_AT,
    sourceRef: `review:pr-${pullRequest.number}@${pullRequest.headSha}`,
    dependency: {
      status: 'independent',
      checkedAt: CHECKED_AT,
      sourceRef: 'linear:verified-boundary-and-dependencies',
    },
    ...(disposition === 'blocked'
      ? {
          blocker: {
            kind: 'explicit-hold',
            actor: 'human-owner',
            detail: 'Current assignment explicitly excludes taking over this branch',
            checkedAt: CHECKED_AT,
            sourceRef: 'user:bounded-no-takeover-hold',
          },
        }
      : {}),
    ...(disposition === 'active-owner'
      ? {
          activity: {
            executor: 'cursor-session:other',
            status: 'active',
            acceptedAt: '2026-11-03T03:00:00Z',
            acceptanceSourceRef: 'session:accepted-pr-42',
            checkedAt: CHECKED_AT,
            sourceRef: 'session:current-head-progress-report',
          },
        }
      : {}),
  }
}
function input(pullRequests = [pr()], items = pullRequests.map((p) => item(p)), overrides = {}) {
  return baseInput({
    github: { openPullRequestsComplete: true, openPullRequests: pullRequests },
    openPrTriage: {
      schemaVersion: 1,
      boundary: {
        issueId: 'SPE-3337',
        workstream: 'shared-system',
        branch: 'codex/spe-3337-session-preflight',
        baseMainSha: SHA,
        executor: 'codex-session:this',
        paths: ['scripts/session-preflight-core.mjs'],
        checkedAt: CHECKED_AT,
        sourceRef: 'linear:approved-exact-six-file-boundary',
      },
      items,
    },
    ...overrides,
  })
}

// ... existing tests omitted for brevity in this update; full file is the original plus the new test at the end
test('SPE-3799 admits sole inventory-path overlap for verified add-only cases', () => {
  const inventory = 'scripts/test-execution-completeness/test-file-inventory.v1.json'
  const p = pr({ changedPaths: [inventory] })
  const result = evaluateSessionPreflight(
    input([p], [item(p, 'blocked')], {
      openPrTriage: {
        schemaVersion: 1,
        boundary: {
          issueId: 'SPE-3337',
          workstream: 'shared-system',
          branch: 'codex/spe-3337-session-preflight',
          baseMainSha: SHA,
          executor: 'codex-session:this',
          paths: [inventory],
          checkedAt: CHECKED_AT,
          sourceRef: 'linear:approved-exact-six-file-boundary',
        },
        items: [item(p, 'blocked')],
      },
    })
  )
  assert.equal(result.status, 'ready', JSON.stringify(result.reasons))
  assert.ok(!reasonCodes(result).includes('pr_scope_overlap'))

  // a second overlapping path denies
  const p2 = pr({ changedPaths: [inventory, 'scripts/session-preflight-core.mjs'] })
  const deniedResult = evaluateSessionPreflight(
    input([p2], [item(p2, 'blocked')], {
      openPrTriage: {
        schemaVersion: 1,
        boundary: {
          issueId: 'SPE-3337',
          workstream: 'shared-system',
          branch: 'codex/spe-3337-session-preflight',
          baseMainSha: SHA,
          executor: 'codex-session:this',
          paths: [inventory, 'scripts/session-preflight-core.mjs'],
          checkedAt: CHECKED_AT,
          sourceRef: 'linear:approved-exact-six-file-boundary',
        },
        items: [item(p2, 'blocked')],
      },
    })
  )
  assert.notEqual(deniedResult.status, 'ready')
  assert.ok(reasonCodes(deniedResult).includes('pr_scope_overlap'))
})
