// SPE-3337 contract maintenance: supplied observations only, never a queue or override.
import { isDeepStrictEqual } from 'node:util'
import { posix } from 'node:path'
import { readDiscoveryFromConfig } from './test-execution-completeness/discovery.mjs'
import { validateInventory } from './test-execution-completeness/evaluate.mjs'

const TEST_INVENTORY_PATH = 'scripts/test-execution-completeness/test-file-inventory.v1.json'
const DISCOVERY_PATH = 'app.vite.config.ts'
const inventoryProofs = new WeakMap()

function soleLiteralInventoryOverlap(left, right) {
  return (
    left.includes(TEST_INVENTORY_PATH) &&
    right.includes(TEST_INVENTORY_PATH) &&
    left.every((path) =>
      right.every(
        (other) =>
          !pathsOverlap(path, other) ||
          (path === TEST_INVENTORY_PATH && other === TEST_INVENTORY_PATH)
      )
    )
  )
}

function foldIdentities(paths) {
  return new Set(paths.map((path) => path.toLowerCase()))
}

function readReviewedInventory(raw) {
  const inventory = JSON.parse(raw)
  if (!validateInventory(inventory).ok || inventory.owner !== 'SPE-3427') return null
  // The canonical writer emits one row per line. Compare the surrounding bytes so
  // JSON parsing cannot hide changed metadata, including overwritten keys.
  const sections = /^([\s\S]*?\n  "files": \[\r?\n)([\s\S]*)(\r?\n  \]\r?\n}\r?\n?)$/.exec(raw)
  if (
    !sections ||
    !isDeepStrictEqual(
      sections[2].split(/\r?\n/),
      inventory.files.map(
        (path, index) =>
          '    ' + JSON.stringify(path) + (index + 1 < inventory.files.length ? ',' : '')
      )
    ) ||
    !inventory.files.every(isTriagePath) ||
    foldIdentities(inventory.files).size !== inventory.files.length
  )
    return null
  return { inventory, metadata: [sections[1], sections[3]] }
}

function collectTreeInventory(read, revision, discovery) {
  const raw = read(['ls-tree', '-rz', '--full-tree', revision])
  if (!raw?.endsWith('\0')) return null
  const tests = []
  for (const entry of raw.slice(0, -1).split('\0')) {
    const at = entry.indexOf('\t')
    if (at < 0) return null
    const metadata = entry.slice(0, at)
    const path = entry.slice(at + 1)
    if (
      discovery.include.some((pattern) => posix.matchesGlob(path, pattern)) &&
      !discovery.exclude.some((pattern) => posix.matchesGlob(path, pattern))
    ) {
      if (!/^100(?:644|755) blob [a-f0-9]{40}$/.test(metadata) || !isTriagePath(path)) return null
      tests.push(path)
    }
  }
  return tests.sort()
}

function readGitDelta(read, base, head) {
  if (!sha(head) || head === base || read(['merge-base', '--is-ancestor', base, head]) === null)
    return null
  const raw = read([
    'diff',
    '--no-ext-diff',
    '--no-renames',
    '--name-status',
    '-z',
    base,
    head,
    '--',
  ])
  if (!raw?.endsWith('\0')) return null
  const fields = raw.slice(0, -1).split('\0')
  if (fields.length % 2 !== 0) return null
  const changes = new Map()
  for (let i = 0; i < fields.length; i += 2) {
    const [status, path] = fields.slice(i, i + 2)
    if (!/^[AM]$/.test(status) || !isTriagePath(path) || changes.has(path)) return null
    changes.set(path, status)
  }
  if (changes.get(TEST_INVENTORY_PATH) !== 'M') return null
  return changes
}

function inventoryDelta(read, base, head, baseline, config, discovery) {
  const changes = readGitDelta(read, base, head)
  if (!changes || read(['show', head + ':' + DISCOVERY_PATH]) !== config) return null
  // A candidate cannot change the producer of the evidence it relies on.
  for (const path of changes.keys()) {
    if (path === TEST_INVENTORY_PATH) continue
    if (/^(?:\.github\/|scripts\/|package(?:-lock)?\.json$|src\/test\/setup\.ts$)/i.test(path))
      return null
  }
  const next = readReviewedInventory(read(['show', head + ':' + TEST_INVENTORY_PATH]))
  if (
    !next ||
    !isDeepStrictEqual(next.metadata, baseline.metadata) ||
    !isDeepStrictEqual(next.inventory.files, collectTreeInventory(read, head, discovery))
  )
    return null
  const before = new Set(baseline.inventory.files)
  const retained = next.inventory.files.filter((path) => before.has(path))
  const added = next.inventory.files.filter((path) => !before.has(path))
  if (
    !isDeepStrictEqual(retained, baseline.inventory.files) ||
    !added.length ||
    added.some((path) => changes.get(path) !== 'A')
  )
    return null
  return {
    changedPaths: [...changes.keys()].sort(),
    added: foldIdentities(added),
    files: next.inventory.files,
  }
}

function inventorySnapshot(input, pr) {
  return JSON.stringify([
    input.repository,
    input.requestedOperation,
    input.observedAt,
    input.freshnessWindowSeconds,
    input.handoff,
    input.git,
    input.github.remoteMainSha,
    input.openPrTriage.boundary,
    input.github.openPullRequests,
    pr.number,
  ])
}

/** Collect process-local proof from exact Git objects and the live PR identity. */
export function collectInventoryOverlapEvidence(
  input,
  { readGit, verifyPullRequest, verifyDiscovery, stillCurrent, now }
) {
  const { git, github, handoff, openPrTriage } = input
  const boundary = openPrTriage?.boundary
  const base = handoff?.expectedBaseMainSha
  if (
    !sha(base) ||
    git.collectionStatus !== 'ready' ||
    github.collectionStatus !== 'ready' ||
    git.trackedDirty ||
    git.originRepository.toLowerCase() !== input.repository.toLowerCase() ||
    git.remoteMainSha !== base ||
    github.remoteMainSha !== base ||
    !Array.isArray(boundary?.paths) ||
    !boundary.paths.every(isTriagePath) ||
    !isTriagePath(handoff.intendedBranch) ||
    !Array.isArray(github.openPullRequests) ||
    !github.openPullRequestsComplete
  )
    return
  const own =
    input.requestedOperation === 'resume'
      ? github.openPullRequests.find(
          (pr) => pr.headBranch === handoff.intendedBranch && pr.issueId === handoff.issueId
        )
      : undefined
  if (
    input.requestedOperation === 'resume' &&
    (!own || own.baseBranch !== 'main' || own.headSha !== git.headSha)
  )
    return
  const prs = github.openPullRequests.filter(
    (pr) =>
      pr !== own &&
      pr.baseBranch === 'main' &&
      Array.isArray(pr.changedPaths) &&
      soleLiteralInventoryOverlap(boundary.paths, pr.changedPaths)
  )
  if (!prs.length) return

  try {
    const ref = 'refs/heads/' + handoff.intendedBranch
    const resolveHead = () => readGit(['rev-parse', '--verify', ref + '^{commit}'])?.trim()
    const head = resolveHead()
    if (!sha(head) || (input.requestedOperation === 'resume' && head !== git.headSha)) return
    const config = readGit(['show', base + ':' + DISCOVERY_PATH])
    const discovery = readDiscoveryFromConfig(config)
    const baseline = readReviewedInventory(readGit(['show', base + ':' + TEST_INVENTORY_PATH]))
    if (
      !baseline ||
      !isDeepStrictEqual(baseline.inventory.discovery, discovery) ||
      !isDeepStrictEqual(baseline.inventory.files, collectTreeInventory(readGit, base, discovery))
    )
      return
    const candidate = inventoryDelta(readGit, base, head, baseline, config, discovery)
    if (!candidate) return
    if (own && !isDeepStrictEqual(candidate.changedPaths, [...own.changedPaths].sort())) return
    if (!verifyDiscovery(head, base, handoff.intendedBranch, own?.number, candidate.files)) return

    const verified = []
    for (const pr of prs) {
      const other = inventoryDelta(readGit, base, pr.headSha, baseline, config, discovery)
      if (
        other &&
        isDeepStrictEqual(other.changedPaths, [...pr.changedPaths].sort()) &&
        soleLiteralInventoryOverlap(candidate.changedPaths, other.changedPaths) &&
        [...candidate.added].every((path) => !other.added.has(path)) &&
        verifyDiscovery(pr.headSha, base, pr.headBranch, pr.number, other.files)
      )
        verified.push(pr)
    }
    if (
      !verified.length ||
      (own && !verifyPullRequest(own, base)) ||
      !verified.every((pr) => verifyPullRequest(pr, base)) ||
      !stillCurrent(head) ||
      resolveHead() !== head
    )
      return
    input.observedAt = now()
    inventoryProofs.set(
      input,
      new Map(verified.map((pr) => [pr.number, inventorySnapshot(input, pr)]))
    )
  } catch {
    // Unavailable or unparseable proof preserves the ordinary overlap denial.
  }
}

function hasInventoryOverlapProof(input, pr, plannedPaths) {
  return (
    soleLiteralInventoryOverlap(plannedPaths, pr.changedPaths) &&
    inventoryProofs.get(input)?.get(pr.number) === inventorySnapshot(input, pr)
  )
}

const dispositions = new Set(['actionable', 'blocked', 'active-owner', 'unknown'])
const blockerKinds = new Set([
  'explicit-hold',
  'external-dependency',
  'permission',
  'service-unavailable',
])
const object = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value)
const text = (value) => typeof value === 'string' && value.trim().length > 0
const timestamp = (value) =>
  typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
  Number.isFinite(Date.parse(value))
const sha = (value) => typeof value === 'string' && /^[0-9a-f]{40}$/i.test(value)

export function isTriagePath(value) {
  return (
    text(value) &&
    value === value.trim() &&
    !/[\\:*?[\]{}\u0000-\u001f\u007f]/.test(value) &&
    value.split('/').every((part) => part.length > 0 && part !== '.' && part !== '..')
  )
}

function exactKeys(value, required, optional, path, errors) {
  if (!object(value)) {
    errors.push(`${path} must be an object`)
    return false
  }
  for (const key of required) if (!(key in value)) errors.push(`${path}.${key} is required`)
  for (const key of Object.keys(value)) {
    if (![...required, ...optional].includes(key)) errors.push(`${path}.${key} is unsupported`)
  }
  return true
}

function observation(value, path, errors) {
  if (!timestamp(value.checkedAt))
    errors.push(`${path}.checkedAt must be a timestamp at millisecond precision or coarser`)
  if (!text(value.sourceRef)) errors.push(`${path}.sourceRef is required`)
}

export function validateOpenPrTriage(packet) {
  if (packet === undefined) return []
  const errors = []
  if (!exactKeys(packet, ['schemaVersion', 'boundary', 'items'], [], 'openPrTriage', errors))
    return errors
  if (packet.schemaVersion !== 1) errors.push('openPrTriage.schemaVersion must be 1')
  const boundary = packet.boundary
  if (
    exactKeys(
      boundary,
      [
        'issueId',
        'workstream',
        'branch',
        'baseMainSha',
        'executor',
        'paths',
        'checkedAt',
        'sourceRef',
      ],
      [],
      'openPrTriage.boundary',
      errors
    )
  ) {
    observation(boundary, 'openPrTriage.boundary', errors)
    for (const key of ['issueId', 'workstream', 'branch', 'executor']) {
      if (!text(boundary[key])) errors.push(`openPrTriage.boundary.${key} is required`)
    }
    if (!sha(boundary.baseMainSha)) errors.push('openPrTriage.boundary.baseMainSha is invalid')
    if (
      !Array.isArray(boundary.paths) ||
      boundary.paths.length === 0 ||
      !boundary.paths.every(isTriagePath)
    )
      errors.push('openPrTriage.boundary.paths must be nonempty literal repository paths')
  }
  if (!Array.isArray(packet.items)) return [...errors, 'openPrTriage.items must be an array']
  const seen = new Set()
  packet.items.forEach((item, index) => {
    const path = `openPrTriage.items[${index}]`
    if (
      !exactKeys(
        item,
        [
          'number',
          'headSha',
          'updatedAt',
          'isDraft',
          'disposition',
          'reason',
          'nextAction',
          'checkedAt',
          'sourceRef',
          'dependency',
        ],
        ['blocker', 'activity'],
        path,
        errors
      )
    )
      return
    observation(item, path, errors)
    if (!Number.isSafeInteger(item.number) || item.number < 1 || seen.has(item.number))
      errors.push(`${path}.number is invalid or duplicated`)
    seen.add(item.number)
    if (!sha(item.headSha) || !timestamp(item.updatedAt) || typeof item.isDraft !== 'boolean')
      errors.push(`${path} requires headSha, updatedAt and isDraft`)
    if (!dispositions.has(item.disposition)) errors.push(`${path}.disposition is invalid`)
    if (!text(item.reason) || !text(item.nextAction))
      errors.push(`${path} requires a concrete reason and nextAction`)
    validateDependency(item.dependency, `${path}.dependency`, errors)
    validateBlocker(item, path, errors)
    validateActivity(item, path, errors)
  })
  return errors
}

function validateDependency(dependency, path, errors) {
  if (exactKeys(dependency, ['status', 'checkedAt', 'sourceRef'], [], path, errors)) {
    observation(dependency, path, errors)
    if (!['independent', 'dependent', 'unknown'].includes(dependency.status))
      errors.push(`${path}.status is invalid`)
  }
}

function validateBlocker(item, path, errors) {
  if (item.disposition === 'blocked') {
    if (
      exactKeys(
        item.blocker,
        ['kind', 'actor', 'detail', 'checkedAt', 'sourceRef'],
        [],
        `${path}.blocker`,
        errors
      )
    ) {
      observation(item.blocker, `${path}.blocker`, errors)
      if (
        !blockerKinds.has(item.blocker.kind) ||
        !text(item.blocker.actor) ||
        !text(item.blocker.detail)
      )
        errors.push(
          `${path}.blocker requires an external blocker or explicit hold and its responsible actor`
        )
    }
  } else if (item.blocker !== undefined) errors.push(`${path}.blocker contradicts its disposition`)
}

function validateActivity(item, path, errors) {
  if (item.disposition === 'active-owner') {
    if (
      exactKeys(
        item.activity,
        ['executor', 'acceptedAt', 'acceptanceSourceRef', 'status', 'checkedAt', 'sourceRef'],
        [],
        `${path}.activity`,
        errors
      )
    ) {
      observation(item.activity, `${path}.activity`, errors)
      if (
        !text(item.activity.executor) ||
        !text(item.activity.acceptanceSourceRef) ||
        !timestamp(item.activity.acceptedAt) ||
        item.activity.status !== 'active'
      )
        errors.push(
          `${path}.activity requires accepted executor and actual active-session evidence`
        )
    }
  } else if (item.activity !== undefined)
    errors.push(`${path}.activity contradicts its disposition`)
}

function reason(reasons, code, detail) {
  reasons.push({ code, source: 'open-pr-triage', detail })
}

function fresh(observation, input, label, reasons) {
  const age = Date.parse(input.observedAt) - Date.parse(observation.checkedAt)
  if (age > input.freshnessWindowSeconds * 1000 || age < -30000) {
    reason(reasons, 'pr_triage_stale', `${label} evidence is stale or from the future`)
  }
}

function pathsOverlap(left, right) {
  const a = left.toLowerCase()
  const b = right.toLowerCase()
  return a === b || a.startsWith(`${b}/`) || b.startsWith(`${a}/`)
}

export function evaluateOpenPrTriage(input, pullRequests, resumed, reasons) {
  const { openPrTriage: packet, handoff } = input
  const boundary = packet.boundary
  if (input.github.openPullRequestsComplete !== true)
    reason(reasons, 'pr_triage_missing', 'complete current open-PR inventory was not established')
  fresh(boundary, input, 'named boundary', reasons)
  if (
    boundary.issueId !== handoff.issueId ||
    boundary.workstream !== handoff.workstream ||
    boundary.branch !== handoff.intendedBranch ||
    boundary.baseMainSha !== handoff.expectedBaseMainSha
  ) {
    reason(
      reasons,
      'pr_triage_mismatch',
      'triage names a different issue, workstream, branch or main base'
    )
  }
  const otherPrs = pullRequests.filter((pr) => pr !== resumed)
  const byNumber = new Map(packet.items.map((item) => [item.number, item]))
  if (
    packet.items.length !== otherPrs.length ||
    packet.items.some((item) => !otherPrs.some((pr) => pr.number === item.number))
  ) {
    reason(
      reasons,
      'pr_triage_mismatch',
      'triage must account for exactly every other currently open PR, including drafts'
    )
  }
  const plannedPaths = resumePaths(input, resumed, reasons)
  for (const pr of otherPrs) {
    const item = byNumber.get(pr.number)
    if (!item) {
      reason(
        reasons,
        'pr_triage_missing',
        `#${pr.number} has no current disposition; prioritize its triage`
      )
      continue
    }
    evaluateItemSnapshot(input, pr, item, reasons)
    evaluateItemScope(input, pr, item, plannedPaths, reasons)
    evaluateDisposition(input, pr, item, reasons)
  }
}

function resumePaths(input, resumed, reasons) {
  // Include the owned PR's actual diff, so omitted planned paths cannot hide overlap on resume.
  const plannedPaths = [...input.openPrTriage.boundary.paths]
  if (resumed) {
    if (
      !sha(resumed.headSha) ||
      !timestamp(resumed.updatedAt) ||
      typeof resumed.isDraft !== 'boolean'
    )
      reason(reasons, 'pr_triage_missing', 'resuming PR head and state snapshot are unavailable')
    else if (input.git.collectionStatus === 'ready' && input.git.headSha !== resumed.headSha)
      reason(
        reasons,
        'pr_triage_mismatch',
        'local resume HEAD does not match the current owned PR head'
      )
    if (!Array.isArray(resumed.changedPaths) || resumed.changedPaths.length === 0)
      reason(reasons, 'pr_triage_missing', 'resuming PR changed paths are unavailable')
    else plannedPaths.push(...resumed.changedPaths)
  }
  return plannedPaths
}

function evaluateItemSnapshot(input, pr, item, reasons) {
  fresh(item, input, `#${pr.number}`, reasons)
  fresh(item.dependency, input, `#${pr.number} dependency check`, reasons)
  for (const observation of [item.dependency, item.blocker, item.activity].filter(Boolean)) {
    if (Date.parse(observation.checkedAt) < Date.parse(pr.updatedAt))
      reason(
        reasons,
        'pr_triage_stale',
        `#${pr.number} changed after its supporting evidence was checked`
      )
  }
  if (
    pr.headSha !== item.headSha ||
    Date.parse(pr.updatedAt) !== Date.parse(item.updatedAt) ||
    pr.isDraft !== item.isDraft
  )
    reason(reasons, 'pr_triage_mismatch', `#${pr.number} head or state changed; re-triage`)
  if (Date.parse(item.updatedAt) > Date.parse(item.checkedAt))
    reason(reasons, 'pr_triage_stale', `#${pr.number} changed after its disposition was checked`)
}

function evaluateItemScope(input, pr, item, plannedPaths, reasons) {
  const { handoff } = input
  if (!Array.isArray(pr.changedPaths) || pr.changedPaths.length === 0)
    reason(reasons, 'pr_triage_missing', `#${pr.number} complete changed paths are unavailable`)
  else if (
    plannedPaths.some((path) => pr.changedPaths.some((other) => pathsOverlap(path, other))) &&
    !hasInventoryOverlapProof(input, pr, plannedPaths)
  )
    reason(reasons, 'pr_scope_overlap', `#${pr.number} overlaps the named boundary's paths`)
  if (pr.issueId === handoff.issueId || pr.headBranch === handoff.intendedBranch)
    reason(
      reasons,
      'pr_boundary_conflict',
      `#${pr.number} already occupies this issue or branch; resume rather than start a competing boundary`
    )
  if (
    item.dependency.status === 'dependent' ||
    (pr.issueId !== null && [...handoff.dependencyIds, ...handoff.blockerIds].includes(pr.issueId))
  )
    reason(
      reasons,
      'pr_dependency_conflict',
      `#${pr.number} is an unresolved dependency of the named boundary`
    )
  if (item.dependency.status === 'unknown')
    reason(reasons, 'pr_triage_unknown', `#${pr.number} dependency relationship is unverified`)
}

function evaluateDisposition(input, pr, item, reasons) {
  if (item.disposition === 'actionable' && input.requestedOperation === 'start')
    reason(reasons, 'pr_actionable', `#${pr.number} can be advanced: ${item.nextAction}`)
  if (item.disposition === 'unknown')
    reason(
      reasons,
      'pr_triage_unknown',
      `#${pr.number} disposition is unverified: ${item.nextAction}`
    )
  if (item.blocker) fresh(item.blocker, input, `#${pr.number} blocker`, reasons)
  if (item.activity) {
    fresh(item.activity, input, `#${pr.number} actual executor activity`, reasons)
    if (Date.parse(item.activity.acceptedAt) > Date.parse(item.activity.checkedAt))
      reason(reasons, 'pr_triage_mismatch', `#${pr.number} activity predates executor acceptance`)
    if (item.activity.executor === input.openPrTriage.boundary.executor)
      reason(
        reasons,
        'pr_boundary_conflict',
        `#${pr.number} is already active for this executor; retain one active owned boundary`
      )
  }
}

export function openPrTriageSourceRefs(packet) {
  if (packet === undefined) return []
  return [
    packet.boundary.sourceRef,
    ...packet.items.flatMap((item) => [
      item.sourceRef,
      item.dependency.sourceRef,
      ...(item.blocker ? [item.blocker.sourceRef] : []),
      ...(item.activity ? [item.activity.sourceRef, item.activity.acceptanceSourceRef] : []),
    ]),
  ]
}
