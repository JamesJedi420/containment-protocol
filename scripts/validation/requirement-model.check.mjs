/**
 * SPE-3348 — deterministic selection / unavailable / exception / missing-required tests.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  classifyChangedFiles,
  detectMissingRequiredValidation,
  matchGlob,
  probeValidatorAvailability,
  readPackageScripts,
  readRequirementRegistry,
  resolveValidationRequirements,
  validateRequirementRegistry,
} from './requirement-model.mjs'
import { describeSpawnError, resolveNpmLaunch, spawnSafe } from './spawn-safe.mjs'

const registry = readRequirementRegistry()

test('dependency gates are required even for empty and documentation-only changes', () => {
  for (const files of [[], ['docs/example.md'], ['src/domain/example.ts']]) {
    const resolution = resolveValidationRequirements(files, registry)
    for (const id of ['dependency-policy', 'dependency-audit']) {
      const entry = resolution.selected.find((validator) => validator.id === id)
      assert.equal(entry.ownerIssue, 'SPE-3761')
      assert.equal(entry.enforcement, 'required')
      assert.equal(entry.whenUnavailable, 'fail')
      assert.equal(probeValidatorAvailability(entry, {}), 'unavailable')
      assert.ok(
        detectMissingRequiredValidation(resolution, []).some((missing) => missing.id === id)
      )
    }
  }
})

test('always activation is optional boolean OR matching and preserves existing selection', () => {
  const make = (activation) => ({
    ...registry,
    validators: [
      {
        id: 'fixture',
        ownerIssue: 'SPE-3761',
        npmScript: 'fixture',
        enforcement: 'required',
        whenUnavailable: 'fail',
        activation,
      },
    ],
  })
  for (const always of [undefined, false, true]) {
    const activation = { changeClasses: ['docs'], pathGlobs: ['test/**'] }
    if (always !== undefined) activation.always = always
    const model = make(activation)
    assert.equal(validateRequirementRegistry(model), true)
    for (const files of [['docs/example.md'], ['test/example.ts']]) {
      assert.deepEqual(resolveValidationRequirements(files, model).requiredIds, ['fixture'])
    }
    for (const files of [[], ['src/domain/example.ts']]) {
      assert.deepEqual(
        resolveValidationRequirements(files, model).requiredIds,
        always ? ['fixture'] : []
      )
    }
  }
  const previous = {
    ...registry,
    validators: registry.validators.filter((v) => !v.id.startsWith('dependency-')),
  }
  for (const files of [
    [],
    ['docs/example.md'],
    ['src/app/store/gameStore.ts'],
    ['planning/a.md'],
    ['e2e/a.ts'],
  ]) {
    assert.deepEqual(
      resolveValidationRequirements(files, registry).selected.filter(
        (v) => !v.id.startsWith('dependency-')
      ),
      resolveValidationRequirements(files, previous).selected
    )
  }
})

test('invalid activation shapes and non-boolean always settings fail registry validation', () => {
  const validator = registry.validators.find((v) => v.id === 'dependency-policy')
  for (const activation of [
    null,
    [],
    'always',
    { always: 'true' },
    { always: 1 },
    { always: null },
    { changeClasses: 'docs' },
    { pathGlobs: 'src/**' },
    { changeClasses: [1] },
    { pathGlobs: [null] },
  ]) {
    assert.throws(
      () =>
        validateRequirementRegistry({ ...registry, validators: [{ ...validator, activation }] }),
      /activation/
    )
  }
})

test('missing trusted executables fail closed before child PATH fallback', () => {
  const child = spawnSafe('__cp_missing_trusted_executable__', [])
  assert.equal(child.error.code, 'ENOENT')
  assert.match(child.error.message, /not found in trusted directories/)
  assert.equal(child.status, null)
})

test('fixed-path validators retain the current Node runtime in child commands', () => {
  const child = spawnSafe('node', ['--version'], { encoding: 'utf8' })
  assert.equal(child.status, 0)
  assert.equal(child.stdout.trim(), process.version)
  const nested = spawnSafe(
    'node',
    [
      '-e',
      "const r = require('node:child_process').spawnSync('node', ['--version'], {encoding:'utf8'}); process.stdout.write(r.stdout || ''); process.exit(r.status ?? 1)",
    ],
    { encoding: 'utf8' }
  )
  assert.equal(nested.status, 0)
  assert.equal(nested.stdout.trim(), process.version)
})

test('canonical registry validates', () => {
  assert.equal(validateRequirementRegistry(registry), true)
  assert.equal(registry.policyOwner, 'SPE-3348')
  assert.ok(registry.validators.some((v) => v.id === 'playwright-e2e'))
  assert.ok(registry.validators.some((v) => v.id === 'academy-authored-content'))
  assert.ok(registry.validators.some((v) => v.id === 'governance-contract'))
  assert.ok(registry.validators.some((v) => v.id === 'requirements-model-tests'))
})

test('every registered npm invocation exists in package.json', () => {
  // A registry entry may name a script via npmScript/ciNpmScript or a command,
  // but a named npm script that is absent is silently unrunnable. Catch it here
  // instead of discovering it only when the validator is selected.
  // An empty scripts map must not pass vacuously: readPackageScripts() throws on
  // an unreadable package.json, but returns {} when the scripts key is absent.
  const scripts = readPackageScripts()
  assert.ok(
    scripts && Object.keys(scripts).length > 0,
    'package.json exposes no scripts — the dangling-script assertion would pass vacuously'
  )
  const dangling = []
  for (const validator of registry.validators) {
    for (const field of ['npmScript', 'ciNpmScript']) {
      const name = validator[field]
      if (name && !scripts[name]) dangling.push(`${validator.id}.${field}=${name}`)
    }
  }
  assert.deepEqual(dangling, [], `dangling npm invocations: ${dangling.join(', ')}`)
})

test('architecture-index resolves through its command, not a phantom npm script', () => {
  const entry = registry.validators.find((v) => v.id === 'architecture-index')
  assert.ok(entry, 'architecture-index must stay registered')
  assert.equal(entry.npmScript, undefined)
  assert.equal(entry.command, 'node scripts/verify-architecture-index.mjs')
  assert.equal(probeValidatorAvailability(entry, readPackageScripts()), 'available')
})

test('doc-citations selects the advisory command for docs and its own inputs', () => {
  for (const file of [
    'docs/example.md',
    'architecture/example.md',
    'planning/example.md',
    'scripts/verify-doc-citations.mjs',
    'scripts/validation/citation-exemptions.json',
  ]) {
    const { advisoryIds, requiredIds, selected } = resolveValidationRequirements([file], registry)
    assert.ok(advisoryIds.includes('doc-citations'), file)
    assert.ok(!requiredIds.includes('doc-citations'), file)
    const entry = selected.find((validator) => validator.id === 'doc-citations')
    assert.equal(entry.ownerIssue, 'SPE-3756')
    assert.equal(entry.command, 'node scripts/verify-doc-citations.mjs')
    assert.equal(entry.whenUnavailable, 'report-unavailable')
  }
  for (const file of ['src/domain/example.ts', 'scripts/other.mjs']) {
    const { selected } = resolveValidationRequirements([file], registry)
    assert.ok(!selected.some((validator) => validator.id === 'doc-citations'), file)
  }
})

test('glob matcher is deterministic for ** and *', () => {
  assert.equal(matchGlob('src/domain/foo.ts', 'src/**'), true)
  assert.equal(matchGlob('docs/governance/x.json', 'docs/governance/**'), true)
  assert.equal(matchGlob('docs/readme.md', 'docs/governance/**'), false)
  assert.equal(matchGlob('e2e/cp-smoke.spec.ts', 'e2e/**'), true)
  assert.equal(matchGlob('playwright.config.ts', 'playwright.config.ts'), true)
  assert.equal(matchGlob('docs/foo-audit-bar.md', 'docs/*audit*.md'), true)
})

test('docs-only change selects audits-index and format-check; not unit-tests', () => {
  const resolution = resolveValidationRequirements(
    ['docs/design-audits-index.md', 'docs/some-feature-audit.md'],
    registry
  )
  assert.ok(resolution.classification.activeClasses.includes('docs'))
  assert.ok(resolution.requiredIds.includes('audits-index'))
  assert.ok(resolution.requiredIds.includes('theme-contracts'))
  assert.ok(resolution.advisoryIds.includes('format-check'))
  assert.ok(!resolution.requiredIds.includes('unit-tests'))
  assert.ok(!resolution.requiredIds.includes('lint'))
})

test('generic docs prose does not force audits-index', () => {
  const resolution = resolveValidationRequirements(['docs/agent-session-handoff.md'], registry)
  assert.ok(!resolution.requiredIds.includes('audits-index'))
  assert.ok(!resolution.requiredIds.includes('theme-contracts'))
  assert.ok(resolution.advisoryIds.includes('format-check'))
})

test('planning-only change requires backlog-handoff', () => {
  const resolution = resolveValidationRequirements(['planning/backlog.md'], registry)
  assert.deepEqual(
    resolution.requiredIds.filter((id) => id === 'backlog-handoff'),
    ['backlog-handoff']
  )
  assert.ok(!resolution.requiredIds.includes('unit-tests'))
  assert.ok(!resolution.requiredIds.includes('governance-contract'))
})

test('governance-only change requires governance-contract without absorbing SPE-3271', () => {
  const resolution = resolveValidationRequirements(
    ['docs/governance/authority-contract.v1.json', 'scripts/governance/authority-contract.mjs'],
    registry
  )
  assert.ok(resolution.requiredIds.includes('governance-contract'))
  const gov = resolution.selected.find((s) => s.id === 'governance-contract')
  assert.equal(gov.ownerIssue, 'SPE-3269')
  assert.ok(!registry.validators.some((v) => v.id === 'governance-conformance-projection'))
})

test('test workflow edits require the browser gate that exercises installation', () => {
  const resolution = resolveValidationRequirements(['.github/workflows/test.yml'], registry)
  assert.ok(resolution.requiredIds.includes('playwright-e2e'))
  assert.ok(!resolution.advisoryIds.includes('playwright-e2e'))
  const unrelated = resolveValidationRequirements(['.github/workflows/agp-workflow.yml'], registry)
  assert.ok(!unrelated.selected.some((entry) => entry.id === 'playwright-e2e'))
})

test('application change requires lint + unit-tests; playwright advisory', () => {
  const resolution = resolveValidationRequirements(['src/features/teams/TeamsPage.tsx'], registry)
  assert.ok(resolution.requiredIds.includes('lint'))
  assert.ok(resolution.requiredIds.includes('unit-tests'))
  assert.ok(resolution.advisoryIds.includes('playwright-e2e'))
  assert.ok(!resolution.requiredIds.includes('playwright-e2e'))
})

test('application, shared-config, academy, and Vite entry changes require the bundle build gate', () => {
  for (const file of [
    'src/features/teams/TeamsPage.tsx',
    'package.json',
    'app.vite.config.ts',
    'academy/content/courses.json',
    'src/domain/academy/catalog.ts',
    'index.html',
    'src/main.tsx',
  ]) {
    const resolution = resolveValidationRequirements([file], registry)
    assert.ok(
      resolution.requiredIds.includes('vite-build'),
      `expected vite-build required for ${file}`
    )
  }
})

test('index.html-only change requires the bundle gate without widening other validators', () => {
  const resolution = resolveValidationRequirements(['index.html'], registry)
  assert.deepEqual(resolution.requiredIds, [
    'cp-contracts',
    'dependency-audit',
    'dependency-policy',
    'vite-build',
  ])
  assert.ok(resolution.advisoryIds.includes('playwright-e2e'))
})

test('bundle build gate stays inactive for docs and planning-only changes', () => {
  for (const files of [['docs/agent-session-handoff.md'], ['planning/backlog.md']]) {
    const resolution = resolveValidationRequirements(files, registry)
    assert.ok(!resolution.selected.some((s) => s.id === 'vite-build'))
  }
})

test('bundle build gate is additive and does not replace the full tsc build', () => {
  const scripts = readPackageScripts()
  assert.match(scripts.build, /^tsc -b && vite build/)
  assert.equal(
    scripts['build:bundle'],
    'vite build --config app.vite.config.ts --configLoader native'
  )
  const entry = registry.validators.find((v) => v.id === 'vite-build')
  assert.ok(entry, 'vite-build must stay registered')
  assert.equal(entry.enforcement, 'required')
  assert.equal(entry.whenUnavailable, 'fail')
  assert.equal(entry.npmScript, 'build:bundle')
  assert.deepEqual(entry.activation.changeClasses, ['application', 'shared-config', 'academy'])
  assert.deepEqual(entry.activation.pathGlobs, ['index.html', 'src/main.ts', 'src/main.tsx'])
})

test('e2e harness change promotes playwright-e2e to required', () => {
  const resolution = resolveValidationRequirements(
    ['e2e/cp-smoke.spec.ts', 'playwright.config.ts'],
    registry
  )
  assert.ok(resolution.requiredIds.includes('playwright-e2e'))
  assert.ok(resolution.requiredIds.includes('lint'))
})

test('player-critical Front Desk / Advance Week / persist promote playwright-e2e to required', () => {
  for (const file of [
    'src/features/operations/FrontDeskPage.tsx',
    'src/features/operations/frontDeskView.ts',
    'src/components/layout/ShellStatusBar.tsx',
    'src/components/layout/shellStatusBarView.ts',
    'src/features/shared/shellStatusBarView.ts',
    'src/app/store/gameStore.ts',
  ]) {
    const resolution = resolveValidationRequirements([file], registry)
    assert.ok(
      resolution.requiredIds.includes('playwright-e2e'),
      `expected playwright-e2e required for ${file}`
    )
  }
})

test('smoke-path Cases / Agents / Recruitment / Agency / Containment promote playwright-e2e to required', () => {
  for (const file of [
    'src/features/cases/CasesPage.tsx',
    'src/features/cases/CaseDetailPage.tsx',
    'src/features/cases/caseView.ts',
    'src/app/AppShell.tsx',
    'src/features/agents/AgentsPage.tsx',
    'src/features/recruitment/RecruitmentPage.tsx',
    'src/features/recruitment/recruitmentView.ts',
    'src/features/agency/AgencyPage.tsx',
    'src/features/agency/facilityMaintenanceView.ts',
    'src/features/divisions/SystemBoundaryPage.tsx',
  ]) {
    const resolution = resolveValidationRequirements([file], registry)
    assert.ok(
      resolution.requiredIds.includes('playwright-e2e'),
      `expected playwright-e2e required for ${file}`
    )
  }
})

test('non-critical feature UI keeps playwright-e2e advisory', () => {
  const resolution = resolveValidationRequirements(
    ['src/features/factions/FactionsPage.tsx'],
    registry
  )
  assert.ok(resolution.advisoryIds.includes('playwright-e2e'))
  assert.ok(!resolution.requiredIds.includes('playwright-e2e'))
})

test('academy content change selects SPE-3304 owner without copying its rules', () => {
  const resolution = resolveValidationRequirements(
    ['academy/content/courses.json', 'src/domain/academy/catalog.ts'],
    registry
  )
  assert.ok(resolution.requiredIds.includes('academy-authored-content'))
  const academy = resolution.selected.find((s) => s.id === 'academy-authored-content')
  assert.equal(academy.ownerIssue, 'SPE-3304')
  assert.equal(academy.npmScript, 'verify:academy-authored-content')
})

test('mixed workstream change unions validators deterministically', () => {
  const files = [
    'src/domain/foo.ts',
    'planning/backlog.md',
    'docs/governance/authority-contract.v1.json',
    'e2e/cp-smoke.spec.ts',
  ]
  const a = resolveValidationRequirements(files, registry)
  const b = resolveValidationRequirements([...files].reverse(), registry)
  assert.deepEqual(a.requiredIds, b.requiredIds)
  assert.deepEqual(
    a.selected.map((s) => `${s.id}:${s.enforcement}`),
    b.selected.map((s) => `${s.id}:${s.enforcement}`)
  )
  assert.ok(a.requiredIds.includes('unit-tests'))
  assert.ok(a.requiredIds.includes('backlog-handoff'))
  assert.ok(a.requiredIds.includes('governance-contract'))
  assert.ok(a.requiredIds.includes('playwright-e2e'))
  assert.ok(a.requiredIds.includes('vite-build'))
})

test('explicit exception skips a selected validator', () => {
  const resolution = resolveValidationRequirements(['src/domain/foo.ts'], registry, {
    exceptions: [{ validatorId: 'lint', reason: 'test-exception' }],
  })
  assert.ok(resolution.skippedExceptionIds.includes('lint'))
  assert.ok(!resolution.requiredIds.includes('lint'))
})

test('unavailable required academy validator is detected as missing required validation', () => {
  const resolution = resolveValidationRequirements(['academy/content/x.json'], registry)
  assert.ok(resolution.requiredIds.includes('academy-authored-content'))
  const selected = resolution.selected.find((s) => s.id === 'academy-authored-content')
  const availability = probeValidatorAvailability(selected, {
    lint: 'eslint .',
    // deliberately omit verify:academy-authored-content
  })
  assert.equal(availability, 'unavailable')
  const results = resolution.requiredIds.map((id) =>
    id === 'academy-authored-content'
      ? {
          id,
          status: 'unavailable',
          whenUnavailable: 'fail',
          enforcement: 'required',
        }
      : {
          id,
          status: 'passed',
          whenUnavailable: 'fail',
          enforcement: 'required',
        }
  )
  const missing = detectMissingRequiredValidation(resolution, results)
  assert.equal(missing.length, 1)
  assert.equal(missing[0].id, 'academy-authored-content')
  assert.equal(missing[0].reason, 'required-validator-unavailable')
})

test('missing required detection when required validator never executed', () => {
  const resolution = resolveValidationRequirements(['src/domain/foo.ts'], registry)
  assert.ok(resolution.requiredIds.includes('lint'))
  const missing = detectMissingRequiredValidation(resolution, [
    { id: 'unit-tests', status: 'passed', whenUnavailable: 'fail', enforcement: 'required' },
  ])
  assert.ok(missing.some((m) => m.id === 'lint' && m.reason === 'required-validator-not-executed'))
})

test('classifyChangedFiles sorts files and classes stably', () => {
  const classification = classifyChangedFiles(
    ['planning/a.md', 'src/z.ts', 'docs/governance/c.json'],
    registry
  )
  assert.deepEqual(classification.files, ['docs/governance/c.json', 'planning/a.md', 'src/z.ts'])
  assert.ok(classification.activeClasses.includes('application'))
  assert.ok(classification.activeClasses.includes('governance'))
  assert.ok(classification.activeClasses.includes('planning'))
})

test('CLI accepts --exclude=id equals form used by npm/CI', async () => {
  const { spawnSync } = await import('node:child_process')
  const result = spawnSync(
    process.execPath,
    [
      'scripts/validation/run-requirements.mjs',
      '--resolve-only',
      '--files=e2e/cp-smoke.spec.ts',
      '--exclude=playwright-e2e',
    ],
    { encoding: 'utf8', cwd: process.cwd() }
  )
  assert.equal(result.status, 0, result.stderr || result.stdout)
  assert.match(result.stdout, /required:/)
  assert.doesNotMatch(result.stdout, /playwright-e2e/)
})

test('deleted application path still requires lint and unit-tests', () => {
  const resolution = resolveValidationRequirements(['src/domain/removedModule.ts'], registry)
  assert.ok(resolution.requiredIds.includes('lint'))
  assert.ok(resolution.requiredIds.includes('unit-tests'))
})

test('SPE mirror, checker, and checker tests each activate required theme-contracts', () => {
  for (const changedPath of [
    'docs/linear-external-documentation-follow-ups.md',
    'scripts/verify-external-theme-contracts.mjs',
    'scripts/verify-external-theme-contracts.test.mjs',
  ]) {
    const resolution = resolveValidationRequirements([changedPath], registry)
    assert.ok(resolution.requiredIds.includes('theme-contracts'), changedPath)
  }
})

test('win32 npm launch never spawns a .cmd shim', () => {
  const nodeExecPath = 'C:\\Program Files\\nodejs\\node.exe'
  const npmCli = 'C:\\Program Files\\nodejs\\node_modules\\npm\\bin\\npm-cli.js'
  const launch = resolveNpmLaunch({
    platform: 'win32',
    npmExecPath: 'C:\\Program Files\\nodejs\\npm.cmd',
    nodeExecPath,
    fileExists: (candidate) => candidate === npmCli,
  })
  assert.equal(launch.ok, true)
  assert.equal(launch.command, nodeExecPath)
  assert.deepEqual(launch.args, [npmCli])
  assert.ok(!launch.args.some((arg) => /\.cmd$/i.test(arg)))
})

test('win32 npm launch prefers npm_execpath JS entrypoint', () => {
  const npmCli = 'C:\\custom\\npm\\bin\\npm-cli.js'
  const launch = resolveNpmLaunch({
    platform: 'win32',
    npmExecPath: npmCli,
    nodeExecPath: 'C:\\Program Files\\nodejs\\node.exe',
    fileExists: (candidate) => candidate === npmCli,
  })
  assert.equal(launch.ok, true)
  assert.deepEqual(launch.args, [npmCli])
})

test('posix npm launch preserves the existing resolved command', () => {
  const launch = resolveNpmLaunch({
    platform: 'linux',
    npmExecPath: '/usr/lib/node_modules/npm/bin/npm-cli.js',
    nodeExecPath: '/usr/bin/node',
    fallbackCommand: '/usr/bin/npm',
    fileExists: () => false,
  })
  assert.deepEqual(launch, { ok: true, command: '/usr/bin/npm', args: [] })
})

test('POSIX npm launch uses the active npm entrypoint with the current Node', () => {
  for (const platform of ['linux', 'darwin']) {
    const npmCli = '/opt/npm-custom/bin/npm-cli.js'
    assert.deepEqual(
      resolveNpmLaunch({
        platform,
        npmExecPath: npmCli,
        nodeExecPath: '/opt/node/bin/node',
        fallbackCommand: 'npm',
        fileExists: (candidate) => candidate === npmCli,
      }),
      { ok: true, command: '/opt/node/bin/node', args: [npmCli] }
    )
  }
})

test('POSIX npm launch finds the global npm layout beside version-managed Node', () => {
  for (const platform of ['linux', 'darwin']) {
    const npmCli = '/opt/node/lib/node_modules/npm/bin/npm-cli.js'
    assert.deepEqual(
      resolveNpmLaunch({
        platform,
        npmExecPath: '/absent/npm-cli.js',
        nodeExecPath: '/opt/node/bin/node',
        fallbackCommand: 'npm',
        fileExists: (candidate) => candidate === npmCli,
      }),
      { ok: true, command: '/opt/node/bin/node', args: [npmCli] }
    )
  }
})

test('POSIX missing Node retains the existing fallback without spawning a script', () => {
  assert.deepEqual(
    resolveNpmLaunch({
      platform: 'linux',
      npmExecPath: '/opt/npm-cli.js',
      fallbackCommand: '/usr/bin/npm',
      fileExists: () => true,
    }),
    { ok: true, command: '/usr/bin/npm', args: [] }
  )
})

test('win32 without a resolvable npm CLI is unavailable, not a spawn error', () => {
  const launch = resolveNpmLaunch({
    platform: 'win32',
    nodeExecPath: 'C:\\Program Files\\nodejs\\node.exe',
    fileExists: () => false,
  })
  assert.equal(launch.ok, false)
  assert.match(launch.reason, /npm CLI/)
  assert.match(launch.reason, /npm_execpath/)
})

test('spawn failure detail reports the error code instead of a signal', () => {
  assert.equal(describeSpawnError(null), null)
  assert.equal(describeSpawnError({ code: 'EINVAL', message: 'spawn EINVAL' }), 'spawn EINVAL')
  assert.equal(describeSpawnError({ errno: -4071 }), 'spawn -4071')
  assert.equal(describeSpawnError({ message: 'bad' }), 'spawn failed: bad')
})

test('real spawn failure is described with its error code, not a signal', () => {
  const result = spawnSafe('cp-definitely-missing-binary', [])
  assert.ok(result.error, 'expected a spawn error for a missing binary')
  assert.equal(result.status, null)
  assert.match(describeSpawnError(result.error), /^spawn [A-Z]+$/)
})

test('typecheck is advisory for application and compiler-input changes', () => {
  for (const file of ['src/domain/foo.ts', 'tsconfig.app.json', 'docs/typecheck/budget.json']) {
    const resolution = resolveValidationRequirements([file], registry)
    const selected = resolution.selected.find((s) => s.id === 'typecheck')
    assert.ok(selected, `expected typecheck selected for ${file}`)
    assert.equal(selected.enforcement, 'advisory')
    assert.ok(resolution.advisoryIds.includes('typecheck'))
    assert.ok(!resolution.requiredIds.includes('typecheck'))
  }
  const docs = resolveValidationRequirements(['docs/agent-session-handoff.md'], registry)
  assert.ok(!docs.selected.some((s) => s.id === 'typecheck'))
})
