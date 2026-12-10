/**
 * SPE-1741 slice 1: deterministic contract dossier schema registry.
 *
 * Bounded intake package for operations. Official story, known context, fee/authorization,
 * and intentional gaps. Not a live mission record, GameState field, or debrief pipeline.
 */

export const DOSSIER_REWARD_KINDS = [
  'funding',
  'grant',
  'reimbursement',
  'political_favor',
  'facility_access',
  'off_book_support',
] as const
export type DossierRewardKind = (typeof DOSSIER_REWARD_KINDS)[number]

export interface ContractDossier {
  readonly id: string
  readonly objective: string
  readonly context: string
  readonly stakeholder: string
  readonly authorization: string
  readonly sourceConfidence: string
  readonly officialLie?: string
  readonly omittedFacts: readonly string[]
  readonly hiddenContextFlags: readonly string[]
  readonly likelyTrueRisk: string
  readonly constraints: readonly string[]
  readonly exposureConcerns: readonly string[]
  readonly briefingMetadata: Record<string, string>
  readonly rewardKind: DossierRewardKind
  readonly rewardDetail: string
}

export interface ContractDossierValidationIssue {
  readonly code: string
  readonly field: string
  readonly dossierId?: string
}

export interface ContractDossierValidationResult {
  readonly valid: boolean
  readonly issues: readonly ContractDossierValidationIssue[]
}

export type ContractDossierLookup =
  | { readonly status: 'found'; readonly dossier: ContractDossier }
  | { readonly status: 'unknown_dossier_id' }
  | { readonly status: 'ambiguous_dossier_id' }
  | { readonly status: 'invalid_dossier_id' }
  | { readonly status: 'invalid_dossier' }

const REWARD_SET: ReadonlySet<string> = new Set(DOSSIER_REWARD_KINDS)
const DOSSIER_ID = /^dossier:[a-z0-9]+(?:-[a-z0-9]+)*$/

function compareStrings(a: string, b: string): number {
  if (a < b) return -1
  if (a > b) return 1
  return 0
}

function token(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function freezeDossier(input: ContractDossier): ContractDossier {
  return Object.freeze({
    id: input.id,
    objective: input.objective,
    context: input.context,
    stakeholder: input.stakeholder,
    authorization: input.authorization,
    sourceConfidence: input.sourceConfidence,
    officialLie: input.officialLie,
    omittedFacts: Object.freeze([...input.omittedFacts]),
    hiddenContextFlags: Object.freeze([...input.hiddenContextFlags]),
    likelyTrueRisk: input.likelyTrueRisk,
    constraints: Object.freeze([...input.constraints]),
    exposureConcerns: Object.freeze([...input.exposureConcerns]),
    briefingMetadata: Object.freeze({ ...input.briefingMetadata }),
    rewardKind: input.rewardKind,
    rewardDetail: input.rewardDetail,
  })
}

function issuesResult(
  issues: ContractDossierValidationIssue[]
): ContractDossierValidationResult {
  const ordered = issues
    .slice()
    .sort(
      (a, b) =>
        compareStrings(a.code, b.code) ||
        compareStrings(a.field, b.field) ||
        compareStrings(a.dossierId ?? '', b.dossierId ?? '')
    )
  return Object.freeze({
    valid: ordered.length === 0,
    issues: Object.freeze(ordered.map((issue) => Object.freeze({ ...issue }))),
  })
}

function validateDossier(
  input: unknown,
  index: number,
  issues: ContractDossierValidationIssue[]
): ContractDossier | null {
  const field = `dossiers[${index}]`
  if (!isPlainRecord(input)) {
    issues.push({ code: 'invalid_dossier', field })
    return null
  }

  const id = token(input.id)
  const objective = token(input.objective)
  const context = token(input.context)
  const stakeholder = token(input.stakeholder)
  const authorization = token(input.authorization)
  const sourceConfidence = token(input.sourceConfidence)
  const likelyTrueRisk = token(input.likelyTrueRisk)
  const rewardKind = token(input.rewardKind)
  const rewardDetail = token(input.rewardDetail)
  let legal = true

  if (!DOSSIER_ID.test(id)) {
    issues.push({
      code: 'invalid_dossier_id',
      field: `${field}.id`,
      ...(id ? { dossierId: id } : {}),
    })
    legal = false
  }
  if (!objective) {
    issues.push({ code: 'missing_objective', field: `${field}.objective`, ...(id ? { dossierId: id } : {}) })
    legal = false
  }
  if (!context) {
    issues.push({ code: 'missing_context', field: `${field}.context`, ...(id ? { dossierId: id } : {}) })
    legal = false
  }
  if (!stakeholder) {
    issues.push({ code: 'missing_stakeholder', field: `${field}.stakeholder`, ...(id ? { dossierId: id } : {}) })
    legal = false
  }
  if (!authorization) {
    issues.push({ code: 'missing_authorization', field: `${field}.authorization`, ...(id ? { dossierId: id } : {}) })
    legal = false
  }
  if (!sourceConfidence) {
    issues.push({ code: 'missing_source_confidence', field: `${field}.sourceConfidence`, ...(id ? { dossierId: id } : {}) })
    legal = false
  }
  if (!likelyTrueRisk) {
    issues.push({ code: 'missing_likely_true_risk', field: `${field}.likelyTrueRisk`, ...(id ? { dossierId: id } : {}) })
    legal = false
  }
  if (!REWARD_SET.has(rewardKind)) {
    issues.push({
      code: 'unknown_reward_kind',
      field: `${field}.rewardKind`,
      ...(id ? { dossierId: id } : {}),
    })
    legal = false
  }
  if (!rewardDetail) {
    issues.push({ code: 'missing_reward_detail', field: `${field}.rewardDetail`, ...(id ? { dossierId: id } : {}) })
    legal = false
  }

  if (!Array.isArray(input.omittedFacts)) {
    issues.push({ code: 'invalid_omitted_facts', field: `${field}.omittedFacts`, ...(id ? { dossierId: id } : {}) })
    legal = false
  }
  if (!Array.isArray(input.hiddenContextFlags)) {
    issues.push({ code: 'invalid_hidden_context_flags', field: `${field}.hiddenContextFlags`, ...(id ? { dossierId: id } : {}) })
    legal = false
  }
  if (!Array.isArray(input.constraints)) {
    issues.push({ code: 'invalid_constraints', field: `${field}.constraints`, ...(id ? { dossierId: id } : {}) })
    legal = false
  }
  if (!Array.isArray(input.exposureConcerns)) {
    issues.push({ code: 'invalid_exposure_concerns', field: `${field}.exposureConcerns`, ...(id ? { dossierId: id } : {}) })
    legal = false
  }
  if (!isPlainRecord(input.briefingMetadata)) {
    issues.push({ code: 'invalid_briefing_metadata', field: `${field}.briefingMetadata`, ...(id ? { dossierId: id } : {}) })
    legal = false
  }

  if (!legal) return null

  return freezeDossier({
    id,
    objective,
    context,
    stakeholder,
    authorization,
    sourceConfidence,
    officialLie: token(input.officialLie) || undefined,
    omittedFacts: (input.omittedFacts as unknown[]).map(token).filter(Boolean),
    hiddenContextFlags: (input.hiddenContextFlags as unknown[]).map(token).filter(Boolean),
    likelyTrueRisk,
    constraints: (input.constraints as unknown[]).map(token).filter(Boolean),
    exposureConcerns: (input.exposureConcerns as unknown[]).map(token).filter(Boolean),
    briefingMetadata: Object.fromEntries(
      Object.entries(input.briefingMetadata as Record<string, unknown>)
        .map(([k, v]) => [token(k), token(v)])
        .filter(([k, v]) => k && v)
    ),
    rewardKind: rewardKind as DossierRewardKind,
    rewardDetail,
  })
}

/**
 * Accept a list of contract dossiers. Exactly one per id. Malformed fields fail closed.
 * Input order is not significant.
 */
export function validateContractDossiers(input: unknown): ContractDossierValidationResult {
  if (!Array.isArray(input)) {
    return issuesResult([{ code: 'invalid_registry', field: 'dossiers' }])
  }

  const issues: ContractDossierValidationIssue[] = []
  const seenIds = new Set<string>()

  for (let index = 0; index < input.length; index += 1) {
    const dossier = validateDossier(input[index], index, issues)
    if (!dossier) continue
    if (seenIds.has(dossier.id)) {
      issues.push({
        code: 'duplicate_dossier_id',
        field: `dossiers[${index}].id`,
        dossierId: dossier.id,
      })
    }
    seenIds.add(dossier.id)
  }

  return issuesResult(issues)
}

/** Frozen copy sorted by id. Returns null when validation fails. */
export function normalizeContractDossiers(
  input: readonly ContractDossier[]
): readonly ContractDossier[] | null {
  const validation = validateContractDossiers(input)
  if (!validation.valid) return null
  const ordered = input
    .map((dossier, index) => validateDossier(dossier, index, [])!)
    .sort((a, b) => compareStrings(a.id, b.id))
  return Object.freeze(ordered)
}

export function lookupContractDossier(
  dossiers: readonly ContractDossier[],
  dossierId: string
): ContractDossierLookup {
  const id = token(dossierId)
  if (!DOSSIER_ID.test(id)) {
    return Object.freeze({ status: 'invalid_dossier_id' })
  }
  const matches = dossiers.filter((dossier) => token(dossier.id) === id)
  if (matches.length === 0) return Object.freeze({ status: 'unknown_dossier_id' })
  if (matches.length > 1) return Object.freeze({ status: 'ambiguous_dossier_id' })
  const dossier = validateDossier(matches[0], 0, [])
  if (!dossier) return Object.freeze({ status: 'invalid_dossier' })
  return Object.freeze({ status: 'found', dossier })
}

/** Authored slice-1 fixtures. Not live contracts. */
export const CONTRACT_DOSSIER_FIXTURE_DOSSIERS: readonly ContractDossier[] = Object.freeze([
  Object.freeze({
    id: 'dossier:site-survey-alpha',
    objective: 'Survey abandoned facility for residual anomalies',
    context: 'Prior incident left structural damage and unverified reports',
    stakeholder: 'Regional containment liaison',
    authorization: 'Standing facility access grant',
    sourceConfidence: 'medium',
    officialLie: 'Routine structural inspection',
    omittedFacts: ['Prior unexplained equipment failures'],
    hiddenContextFlags: ['possible_residual_hazard'],
    likelyTrueRisk: 'low-to-moderate residual effect',
    constraints: ['daylight-only', 'no heavy equipment'],
    exposureConcerns: ['local press interest'],
    briefingMetadata: { period: 'post-incident', authority: 'regional' },
    rewardKind: 'facility_access',
    rewardDetail: 'Continued site access for 90 days',
  }),
  Object.freeze({
    id: 'dossier:witness-followup',
    objective: 'Follow up on civilian witness statement',
    context: 'Initial report described unusual lights; no physical evidence recovered',
    stakeholder: 'Local authorities liaison',
    authorization: 'Courtesy interview clearance',
    sourceConfidence: 'low',
    omittedFacts: ['Witness prior unreliability noted in private file'],
    hiddenContextFlags: ['source_reliability_unverified'],
    likelyTrueRisk: 'minimal operational risk',
    constraints: ['no media contact'],
    exposureConcerns: ['public rumor amplification'],
    briefingMetadata: { type: 'civilian-interface' },
    rewardKind: 'political_favor',
    rewardDetail: 'Improved local cooperation standing',
  }),
])
