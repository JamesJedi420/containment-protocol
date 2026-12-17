#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import process from 'node:process'
import { pathToFileURL } from 'node:url'
import { isDeepStrictEqual, stripVTControlCharacters } from 'node:util'
import {
  evaluateSessionPreflight,
  isSessionPreflightRepository,
} from './session-preflight-core.mjs'
import { spawnSafe } from './validation/spawn-safe.mjs'
import { renderSessionHandoff } from './session-preflight-presentation.mjs'
import { collectInventoryOverlapEvidence, isTriagePath } from './session-preflight-pr-triage.mjs'

function trimOutput(result) {
  return typeof result.stdout === 'string' ? result.stdout.trim() : ''
}

function parseArrayPages(output) {
  // gh --paginate --jq '... | @json' emits one compact JSON array per page.
  // --slurp cannot be combined with --jq. Do not silently drop later pages.
  const pages = output.split(/\r?\n/).map((line) => JSON.parse(line))
  if (!pages.every(Array.isArray)) throw new Error('expected JSON array pages')
  return pages.flat()
}

export function runReadOnly(command, args, cwd, env = {}, spawn = spawnSafe) {
  return spawn(command, args, {
    cwd,
    encoding: 'utf8',
    timeout: 30000,
    env: { ...env, GIT_TERMINAL_PROMPT: '0', GH_PROMPT_DISABLED: '1', GCM_INTERACTIVE: 'Never' },
  })
}

function originRepositoryFromUrl(value) {
  // Aliases and local paths cannot establish the requested GitHub repository identity.
  const match =
    /^(?:https:\/\/github\.com\/|ssh:\/\/git@github\.com\/|git@github\.com:)([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+?)\/?$/i.exec(
      value
    )
  if (!match) return null
  const repository = match[1].replace(/\.git$/, '')
  return isSessionPreflightRepository(repository) ? repository : null
}

function failedEvidence(checkedAt, sourceRef, failureCode) {
  return {
    collectionStatus: 'failed',
    checkedAt,
    sourceRef,
    failureCode,
  }
}

export function collectLocalGitEvidence({
  cwd = process.cwd(),
  checkedAt,
  run = runReadOnly,
} = {}) {
  const head = run('git', ['rev-parse', 'HEAD'], cwd)
  if (head.status !== 0) return failedEvidence(checkedAt, 'git:local', 'head-unavailable')

  const branch = run('git', ['symbolic-ref', '--quiet', '--short', 'HEAD'], cwd)
  if (![0, 1].includes(branch.status)) {
    return failedEvidence(checkedAt, `git:${trimOutput(head)}`, 'branch-unavailable')
  }

  const status = run('git', ['status', '--porcelain=v1', '--untracked-files=no'], cwd, {
    GIT_OPTIONAL_LOCKS: '0',
  })
  if (status.status !== 0) {
    return failedEvidence(checkedAt, `git:${trimOutput(head)}`, 'status-unavailable')
  }

  const localMain = run('git', ['rev-parse', 'refs/heads/main'], cwd)
  const origin = run('git', ['remote', 'get-url', 'origin'], cwd)
  const originRepository = origin.status === 0 ? originRepositoryFromUrl(trimOutput(origin)) : null
  if (!originRepository) {
    return failedEvidence(checkedAt, `git:${trimOutput(head)}`, 'origin-repository-unavailable')
  }
  const remoteMain = run('git', ['ls-remote', 'origin', 'refs/heads/main'], cwd)
  const remoteMainSha = trimOutput(remoteMain).split(/\s+/)[0] || null
  if (remoteMain.status !== 0 || !remoteMainSha) {
    return failedEvidence(checkedAt, `git:${trimOutput(head)}`, 'remote-main-unavailable')
  }
  return {
    collectionStatus: 'ready',
    checkedAt,
    sourceRef: `git:${trimOutput(head)}`,
    headSha: trimOutput(head),
    originRepository,
    currentBranch: branch.status === 0 ? trimOutput(branch) : null,
    detachedHead: branch.status === 1,
    trackedDirty: trimOutput(status).length > 0,
    localMainSha: localMain.status === 0 ? trimOutput(localMain) : null,
    remoteMainSha,
  }
}

function findIssueIds(value) {
  return [...new Set((value ?? '').match(/\b[A-Z][A-Z0-9]+-\d+\b/g) ?? [])]
}

function isCollectedPullRequest(value) {
  return (
    Boolean(value) &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Number.isInteger(value.number) &&
    value.number > 0 &&
    typeof value.url === 'string' &&
    value.url.length > 0 &&
    typeof value.headRefName === 'string' &&
    value.headRefName.length > 0 &&
    typeof value.baseRefName === 'string' &&
    value.baseRefName.length > 0 &&
    typeof value.title === 'string' &&
    value.title.length > 0 &&
    typeof value.headRefOid === 'string' &&
    /^[0-9a-f]{40}$/i.test(value.headRefOid) &&
    typeof value.isDraft === 'boolean' &&
    typeof value.updatedAt === 'string' &&
    Number.isFinite(Date.parse(value.updatedAt)) &&
    (typeof value.body === 'string' || value.body === null)
  )
}

function extractIssueIdentity(title, body) {
  const titleMatches = findIssueIds(title)
  if (titleMatches.length === 1) {
    return { issueId: titleMatches[0], ownershipVerified: true }
  }
  if (titleMatches.length > 1) {
    return { issueId: null, ownershipVerified: false }
  }
  const bodyMatches = findIssueIds(body)
  return {
    issueId: bodyMatches.length === 1 ? bodyMatches[0] : null,
    ownershipVerified: bodyMatches.length === 1,
  }
}

function completeFileList(rows, current) {
  // GitHub's files API caps at 3,000. Never claim a capped/partial diff is complete.
  return (
    Array.isArray(rows) &&
    current &&
    Number.isSafeInteger(current.changedFiles) &&
    current.changedFiles > 0 &&
    current.changedFiles < 3000 &&
    current.changedFiles === rows.length &&
    rows.every(
      (row) =>
        row &&
        isTriagePath(row.filename) &&
        (row.previous_filename == null || isTriagePath(row.previous_filename))
    )
  )
}

function samePullRequestSnapshot(pr, current) {
  return (
    current.headSha === pr.headRefOid &&
    current.headBranch === pr.headRefName &&
    current.baseBranch === pr.baseRefName &&
    current.updatedAt === pr.updatedAt &&
    current.isDraft === pr.isDraft &&
    current.state === 'open' &&
    current.merged === false
  )
}

function collectPullRequestPaths(pr, { repository, cwd, run }) {
  const files = run(
    'gh',
    [
      'api',
      `repos/${repository}/pulls/${pr.number}/files?per_page=100`,
      '--method',
      'GET',
      '--paginate',
      '--jq',
      'map({filename,previous_filename}) | @json',
    ],
    cwd
  )
  const metadata = run(
    'gh',
    [
      'api',
      `repos/${repository}/pulls/${pr.number}`,
      '--method',
      'GET',
      '--jq',
      '{headSha:.head.sha,headBranch:.head.ref,baseBranch:.base.ref,updatedAt:.updated_at,isDraft:.draft,changedFiles:.changed_files,state,merged}',
    ],
    cwd
  )
  if (files.status !== 0 || metadata.status !== 0) return { failureCode: 'pr-paths-unavailable' }
  let rows, current
  try {
    rows = parseArrayPages(trimOutput(files))
    current = JSON.parse(trimOutput(metadata))
  } catch {
    return { failureCode: 'pr-paths-malformed' }
  }
  if (!completeFileList(rows, current)) return { failureCode: 'pr-paths-incomplete' }
  if (!samePullRequestSnapshot(pr, current)) return { failureCode: 'pr-changed-during-collection' }
  const paths = [
    ...new Set(
      rows.flatMap((row) => [
        row.filename,
        ...(row.previous_filename ? [row.previous_filename] : []),
      ])
    ),
  ]
  return {
    paths: paths.sort((left, right) => {
      if (left < right) return -1
      if (left > right) return 1
      return 0
    }),
  }
}

function collectOpenPrPaths(parsed, inventoryArgs, options) {
  const pathsByNumber = new Map()
  for (const pr of parsed) {
    const result = collectPullRequestPaths(pr, options)
    if (result.failureCode) return result
    pathsByNumber.set(pr.number, result.paths)
  }
  const confirmed = options.run('gh', inventoryArgs, options.cwd)
  let confirmedPrs
  try {
    confirmedPrs = parseArrayPages(trimOutput(confirmed))
  } catch {
    return { failureCode: 'open-prs-changed-during-collection' }
  }
  const ordered = (prs) => [...prs].sort((a, b) => a.number - b.number)
  if (
    confirmed.status !== 0 ||
    !confirmedPrs.every(isCollectedPullRequest) ||
    JSON.stringify(ordered(confirmedPrs)) !== JSON.stringify(ordered(parsed))
  )
    return { failureCode: 'open-prs-changed-during-collection' }
  return { pathsByNumber }
}

export function collectGitHubEvidence({
  repository,
  checkedAt,
  implementationEvidence,
  includeChangedPaths = false,
  cwd = process.cwd(),
  run = runReadOnly,
} = {}) {
  const remoteMain = run(
    'gh',
    ['api', `repos/${repository}/git/ref/heads/main`, '--jq', '.object.sha'],
    cwd
  )
  if (remoteMain.status !== 0) {
    return failedEvidence(checkedAt, `github:${repository}`, 'remote-main-unavailable')
  }
  const remoteMainSha = trimOutput(remoteMain) || null
  if (!remoteMainSha) {
    return failedEvidence(checkedAt, `github:${repository}`, 'remote-main-unavailable')
  }

  const inventoryArgs = [
    'api',
    `repos/${repository}/pulls?state=open&per_page=100`,
    '--method',
    'GET',
    '--paginate',
    '--jq',
    'map({number,url:.html_url,headRefName:.head.ref,headRefOid:.head.sha,baseRefName:.base.ref,title,body,isDraft:.draft,updatedAt:.updated_at}) | @json',
  ]
  const pullRequests = run('gh', inventoryArgs, cwd)
  if (pullRequests.status !== 0) {
    return failedEvidence(checkedAt, `github:${repository}`, 'open-prs-unavailable')
  }

  const pullRequestOutput = trimOutput(pullRequests)
  if (!pullRequestOutput) {
    return failedEvidence(checkedAt, `github:${repository}`, 'open-prs-malformed')
  }

  let parsed
  try {
    parsed = parseArrayPages(pullRequestOutput)
  } catch {
    return failedEvidence(checkedAt, `github:${repository}`, 'open-prs-malformed')
  }
  if (!Array.isArray(parsed) || !parsed.every(isCollectedPullRequest)) {
    return failedEvidence(checkedAt, `github:${repository}`, 'open-prs-malformed')
  }
  if (new Set(parsed.map((pr) => pr.number)).size !== parsed.length)
    return failedEvidence(checkedAt, `github:${repository}`, 'open-prs-duplicated')
  let pathsByNumber = new Map()
  if (includeChangedPaths) {
    const collected = collectOpenPrPaths(parsed, inventoryArgs, { repository, cwd, run })
    if (collected.failureCode)
      return failedEvidence(checkedAt, `github:${repository}`, collected.failureCode)
    pathsByNumber = collected.pathsByNumber
  }

  const evidence = {
    collectionStatus: 'ready',
    checkedAt,
    sourceRef: `github:${repository}:open-prs`,
    remoteMainSha,
    openPullRequestsComplete: true,
    openPullRequests: parsed.map((pullRequest) => {
      const ownership = extractIssueIdentity(pullRequest.title, pullRequest.body)
      return {
        number: pullRequest.number,
        url: pullRequest.url,
        headBranch: pullRequest.headRefName,
        baseBranch: pullRequest.baseRefName,
        issueId: ownership.issueId,
        ownershipVerified: ownership.ownershipVerified,
        state: 'open',
        merged: false,
        headSha: pullRequest.headRefOid,
        isDraft: pullRequest.isDraft,
        updatedAt: pullRequest.updatedAt,
        ...(pathsByNumber.has(pullRequest.number)
          ? { changedPaths: pathsByNumber.get(pullRequest.number) }
          : {}),
      }
    }),
  }
  if (implementationEvidence !== undefined) {
    evidence.implementationEvidence = implementationEvidence
  }
  return evidence
}

export function parseSessionPreflightArguments(argv) {
  const allowed = new Set(['--stdin', '--collect-local', '--markdown'])
  const unexpected = argv.filter((arg) => !allowed.has(arg))
  if (unexpected.length > 0 || !argv.includes('--stdin')) {
    return {
      ok: false,
      message: 'usage: node scripts/session-preflight.mjs --stdin [--collect-local] [--markdown]',
    }
  }
  return {
    ok: true,
    collectLocal: argv.includes('--collect-local'),
    ...(argv.includes('--markdown') ? { markdown: true } : {}),
  }
}

// Only the full SPE-3427 invocation in the Test job is discovery evidence.
// Earlier contract suites and later workflow steps may print the same filenames.
export function readHostedTestMerge(
  repository,
  job,
  files,
  { cwd = process.cwd(), run = runReadOnly } = {}
) {
  const jobId = job.id
  if (!isSessionPreflightRepository(repository) || !Number.isSafeInteger(jobId) || jobId < 1)
    return null
  const checkoutStep = 'Checkout'
  const validatorStep = 'Resolve and run required validators'
  // gh's single-job fallback labels every line UNKNOWN STEP. Bind these rows
  // to the same job attempt's successful step windows (second precision).
  function windowFor(name) {
    const steps = job.steps?.filter((step) => step.name === name)
    if (steps?.length !== 1 || steps[0].status !== 'completed' || steps[0].conclusion !== 'success')
      return null
    const start = Date.parse(steps[0].started_at)
    const end = Date.parse(steps[0].completed_at)
    return start <= end ? { start, end: end + 1000 } : null
  }
  const checkoutTime = windowFor(checkoutStep)
  const validatorTime = windowFor(validatorStep)
  if (!checkoutTime || !validatorTime || checkoutTime.end > validatorTime.start) return null
  // gh run view emits safe, step-labelled text. Keep it captured; never forward the log.
  const result = run(
    'gh',
    ['run', 'view', '--repo', repository, '--job', String(jobId), '--log'],
    cwd
  )
  if (
    result.status !== 0 ||
    result.signal ||
    result.error ||
    !result.stdout ||
    stripVTControlCharacters(result.stdout) !== result.stdout
  )
    return null
  const checkoutLines = []
  const lines = []
  let unknown
  for (const row of result.stdout.split(/\r?\n/)) {
    if (!row) continue
    const fields = /^test\t([^\t]+)\t\uFEFF?(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d+Z) (.*)$/.exec(row)
    if (!fields) return null
    const at = Date.parse(fields[2])
    const unlabelled = fields[1] === 'UNKNOWN STEP'
    if (!Number.isFinite(at) || (unknown !== undefined && unknown !== unlabelled)) return null
    unknown = unlabelled
    // gh 2.102 renders Vitest's SGR escape prefix as literal caret, bracket, bracket.
    const line = fields[3].replace(/\^\[\[[0-9;]*m/g, '').trimEnd()
    if (
      (unknown || fields[1] === checkoutStep) &&
      at >= checkoutTime.start &&
      at < checkoutTime.end
    )
      checkoutLines.push(line)
    if (
      (unknown || fields[1] === validatorStep) &&
      at >= validatorTime.start &&
      at < validatorTime.end
    )
      lines.push(line)
  }
  const checkout = '[command]/usr/bin/git log -1 --format=%H'
  const index = checkoutLines.indexOf(checkout)
  const merge = checkoutLines[index + 1]
  const markers = lines.filter((line) => line.startsWith('test-execution-completeness: '))
  if (
    index < 0 ||
    index !== checkoutLines.lastIndexOf(checkout) ||
    !/^[a-f0-9]{40}$/.test(merge) ||
    markers.length !== 2 ||
    !/^test-execution-completeness: \S+\/node \S+\/vitest\/vitest\.mjs run --config app\.vite\.config\.ts --configLoader native --environment jsdom --globals --pool forks --reporter=default --reporter=json --outputFile\.json=\S+\/vitest-report\.json$/.test(
      markers[0]
    ) ||
    markers[1] !==
      'test-execution-completeness: OK — ' +
        files.length +
        ' expected, ' +
        files.length +
        ' observed, 0 failed suites'
  )
    return null
  const start = lines.indexOf(markers[0])
  const end = lines.indexOf(markers[1])
  const passed = '  [passed] unit-tests (required) npm:test:run:ci'
  if (start < 0 || end <= start || lines.indexOf(passed) <= end) return null
  const results = lines.slice(start + 1, end)
  const summaries = results.filter((line) => /^ Test Files\b/.test(line))
  if (
    summaries.length !== 1 ||
    summaries[0] !== ' Test Files  ' + files.length + ' passed (' + files.length + ')'
  )
    return null
  const observed = []
  for (const line of results) {
    if (!line.startsWith(' ✓ ')) continue
    const suite = /^ ✓ (.+) \([1-9]\d* tests?\) \d+ms$/.exec(line)
    if (!suite) return null
    observed.push(suite[1])
  }
  return isDeepStrictEqual(observed.sort(), files) ? merge : null
}

function successfulExecution(value, head) {
  return (
    value?.head_sha === head &&
    value.status === 'completed' &&
    value.conclusion === 'success' &&
    Number.isSafeInteger(value.id) &&
    value.id > 0
  )
}

function publishedHeadMatches(get, branch, head) {
  const ref = get('git/ref/heads/' + branch.split('/').map(encodeURIComponent).join('/'))
  return (
    ref.ref === 'refs/heads/' + branch && ref.object.type === 'commit' && ref.object.sha === head
  )
}

function matchesRunAssociation(pulls, startCandidate, number, branch, head, base) {
  if (!Array.isArray(pulls)) return false
  // GitHub can drop the association after a PR closes. Only a start candidate
  // can rely on the recorded checkout parents and a separately pinned live ref.
  if (pulls.length === 0) return startCandidate
  if (pulls.length !== 1) return false
  const [pr] = pulls
  return (
    Number.isSafeInteger(pr.number) &&
    pr.number > 0 &&
    (startCandidate || pr.number === number) &&
    pr.head.sha === head &&
    pr.head.ref === branch &&
    pr.base.sha === base &&
    pr.base.ref === 'main'
  )
}

function verifyHostedDiscovery(
  { repository, get, readGit, runner, startCandidate },
  head,
  base,
  branch,
  number,
  files
) {
  const endpoint =
    'actions/workflows/test.yml/runs?event=pull_request&head_sha=' + head + '&per_page=2'
  const result = get(endpoint)
  if (result.total_count !== 1 || result.workflow_runs.length !== 1) return false
  const run = result.workflow_runs[0]
  if (
    !successfulExecution(run, head) ||
    run.event !== 'pull_request' ||
    run.path !== '.github/workflows/test.yml' ||
    run.name !== 'Test' ||
    run.head_branch !== branch ||
    run.repository.full_name.toLowerCase() !== repository.toLowerCase() ||
    run.head_repository.full_name.toLowerCase() !== repository.toLowerCase() ||
    !matchesRunAssociation(run.pull_requests, startCandidate, number, branch, head, base) ||
    !Number.isSafeInteger(run.run_attempt) ||
    run.run_attempt < 1
  )
    return false
  const jobs = get('actions/runs/' + run.id + '/attempts/' + run.run_attempt + '/jobs?per_page=100')
  const tests = jobs.jobs.filter((job) => job.name === 'test')
  if (jobs.total_count !== jobs.jobs.length || tests.length !== 1) return false
  const job = tests[0]
  if (
    !successfulExecution(job, head) ||
    job.run_id !== run.id ||
    job.run_attempt !== run.run_attempt
  )
    return false
  const merge = readHostedTestMerge(repository, job, files, runner)
  if (!merge) return false
  const commit = get('git/commits/' + merge)
  if (
    commit.sha !== merge ||
    !isDeepStrictEqual(
      commit.parents.map((parent) => parent.sha),
      [base, head]
    ) ||
    !/^[a-f0-9]{40}$/.test(commit.tree.sha) ||
    readGit(['rev-parse', head + '^{tree}'])?.trim() !== commit.tree.sha
  )
    return false
  // Do not let a new attempt or replacement workflow race the log read.
  const latest = get(endpoint)
  if (latest.total_count !== 1 || !isDeepStrictEqual(latest.workflow_runs, result.workflow_runs))
    return false
  return !startCandidate || publishedHeadMatches(get, branch, head)
}

export function collectLocalSessionEvidence(
  input,
  { cwd = process.cwd(), run = runReadOnly, now = () => new Date().toISOString() } = {}
) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return input
  if (!isSessionPreflightRepository(input.repository)) return input

  const checkedAt = now()
  const collectGitHub = () =>
    collectGitHubEvidence({
      repository: input.repository,
      checkedAt,
      implementationEvidence: input.github?.implementationEvidence,
      includeChangedPaths: input.openPrTriage !== undefined,
      cwd,
      run,
    })
  const github = collectGitHub()
  const git = collectLocalGitEvidence({ checkedAt, cwd, run })
  const collected = {
    ...input,
    observedAt: now(),
    github,
    git,
  }
  const readGit = (args) => {
    const result = run('git', args, cwd, { GIT_NO_REPLACE_OBJECTS: '1', GIT_NO_LAZY_FETCH: '1' })
    return result.status === 0 && typeof result.stdout === 'string' ? result.stdout : null
  }
  const get = (path) => {
    const result = run(
      'gh',
      ['api', 'repos/' + input.repository + '/' + path, '--method', 'GET'],
      cwd
    )
    if (result.status !== 0 || result.error || result.signal || !result.stdout)
      throw new Error('Hosted discovery unavailable')
    return JSON.parse(result.stdout)
  }
  collectInventoryOverlapEvidence(collected, {
    readGit,
    now,
    stillCurrent(head) {
      return (
        isDeepStrictEqual(github, collectGitHub()) &&
        isDeepStrictEqual(git, collectLocalGitEvidence({ checkedAt, cwd, run })) &&
        (input.requestedOperation !== 'start' ||
          publishedHeadMatches(get, input.handoff.intendedBranch, head))
      )
    },
    verifyDiscovery(head, base, branch, number, files) {
      const startCandidate =
        input.requestedOperation === 'start' &&
        number === undefined &&
        branch === input.handoff.intendedBranch
      return verifyHostedDiscovery(
        { repository: input.repository, readGit, get, runner: { cwd, run }, startCandidate },
        head,
        base,
        branch,
        number,
        files
      )
    },
    verifyPullRequest(pr, base) {
      const result = run(
        'gh',
        [
          'api',
          'repos/' + input.repository + '/pulls/' + pr.number,
          '--method',
          'GET',
          '--jq',
          '{headSha:.head.sha,baseSha:.base.sha,headBranch:.head.ref,baseBranch:.base.ref,updatedAt:.updated_at,isDraft:.draft,state,merged}',
        ],
        cwd
      )
      if (result.status !== 0) return false
      const current = JSON.parse(trimOutput(result))
      return (
        current.baseSha === base &&
        samePullRequestSnapshot(
          {
            headRefOid: pr.headSha,
            headRefName: pr.headBranch,
            baseRefName: pr.baseBranch,
            updatedAt: pr.updatedAt,
            isDraft: pr.isDraft,
          },
          current
        )
      )
    },
  })
  return collected
}

function readInput() {
  const raw = readFileSync(0, 'utf8')
  if (!raw.trim()) throw new Error('stdin JSON is required')
  return JSON.parse(raw)
}

export function runSessionPreflightCli({ argv = process.argv.slice(2), cwd = process.cwd() } = {}) {
  const argumentsResult = parseSessionPreflightArguments(argv)
  if (!argumentsResult.ok) {
    process.stderr.write(`${argumentsResult.message}\n`)
    return 2
  }

  let input
  try {
    input = readInput()
  } catch (error) {
    process.stderr.write(`invalid input: ${error.message}\n`)
    return 2
  }

  if (argumentsResult.collectLocal) {
    input = collectLocalSessionEvidence(input, { cwd })
  }

  const result = evaluateSessionPreflight(input)
  process.stdout.write(
    argumentsResult.markdown ? renderSessionHandoff(result) : `${JSON.stringify(result, null, 2)}\n`
  )
  if (result.validationErrors.length > 0) return 2
  return result.status === 'ready' ? 0 : 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = runSessionPreflightCli()
}
