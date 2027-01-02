/**
 * SPE-849 slice 1: response authority and restrictive-order registry.
 *
 * Bounded records for restrictive response orders with explicit trigger,
 * enforcement ownership, and release conditions. Does not implement full
 * legal expert system or cross-system integration.
 */

export const RESTRICTIVE_ORDER_TRIGGERS = [
  'quarantine_breach',
  'public_health_emergency',
  'security_threat',
  'anomaly_exposure',
] as const
export type RestrictiveOrderTrigger = (typeof RESTRICTIVE_ORDER_TRIGGERS)[number]

export const ENFORCEMENT_OWNERS = [
  'public_health',
  'law_enforcement',
  'emergency_management',
  'joint_oversight',
] as const
export type EnforcementOwner = (typeof ENFORCEMENT_OWNERS)[number]

export interface RestrictiveOrderRecord {
  readonly id: string
  readonly planRef: string
  readonly trigger: RestrictiveOrderTrigger
  readonly enforcementOwner: EnforcementOwner
  readonly releaseConditions: readonly string[]
  readonly legalBasisRef: string
}

export interface RestrictiveOrderValidationIssue {
  readonly code: string
  readonly field: string
  readonly recordId?: string
}

export interface RestrictiveOrderValidationResult {
  readonly valid: boolean
  readonly issues: readonly RestrictiveOrderValidationIssue[]
}

const TRIGGER_SET: ReadonlySet<string> = new Set(RESTRICTIVE_ORDER_TRIGGERS)
const OWNER_SET: ReadonlySet<string> = new Set(ENFORCEMENT_OWNERS)
const RECORD_ID = /^order:[a-z0-9]+(?:-[a-z0-9]+)*$/
const PLAN_REF = /^plan:[a-z0-9]+(?:-[a-z0-9]+)*$/
const BASIS_REF = /^basis:[a-z0-9]+(?:-[a-z0-9]+)*$/

function token(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function compareStrings(a: string, b: string): number {
  if (a < b) return -1
  if (a > b) return 1
  return 0
}

function freezeRecord(input: RestrictiveOrderRecord): RestrictiveOrderRecord {
  return Object.freeze({
    id: input.id,
    planRef: input.planRef,
    trigger: input.trigger,
    enforcementOwner: input.enforcementOwner,
    releaseConditions: Object.freeze([...input.releaseConditions]),
    legalBasisRef: input.legalBasisRef,
  })
}

function issuesResult(
  issues: RestrictiveOrderValidationIssue[]
): RestrictiveOrderValidationResult {
  const ordered = issues
    .slice()
    .sort(
      (a, b) =>
        compareStrings(a.code, b.code) ||
        compareStrings(a.field, b.field) ||
        compareStrings(a.recordId ?? '', b.recordId ?? '')
    )
  return Object.freeze({
    valid: ordered.length === 0,
    issues: Object.freeze(ordered.map((issue) => Object.freeze({ ...issue }))),
  })
}

function validateRecord(
  input: unknown,
  index: number,
  issues: RestrictiveOrderValidationIssue[],
  seenIds: Set<string>
): RestrictiveOrderRecord | null {
  const field = `records[${index}]`
  if (!isPlainRecord(input)) {
    issues.push({ code: 'invalid_record', field })
    return null
  }

  const id = token(input.id)
  const planRef = token(input.planRef)
  const trigger = token(input.trigger)
  const owner = token(input.enforcementOwner)
  const basis = token(input.legalBasisRef)
  let legal = true

  if (!RECORD_ID.test(id)) {
    issues.push({
      code: 'invalid_record_id',
      field: `${field}.id`,
      ...(id ? { recordId: id } : {}),
    })
    legal = false
  } else {
    if (seenIds.has(id)) {
      issues.push({ code: 'duplicate_record_id', field: `${field}.id`, recordId: id })
    }
    seenIds.add(id)
  }
  if (!PLAN_REF.test(planRef)) {
    issues.push({
      code: 'invalid_plan_ref',
      field: `${field}.planRef`,
      ...(id ? { recordId: id } : {}),
    })
    legal = false
  }
  if (!TRIGGER_SET.has(trigger)) {
    issues.push({
      code: 'unknown_trigger',
      field: `${field}.trigger`,
      ...(id ? { recordId: id } : {}),
    })
    legal = false
  }
  if (!OWNER_SET.has(owner)) {
    issues.push({
      code: 'unknown_enforcement_owner',
      field: `${field}.enforcementOwner`,
      ...(id ? { recordId: id } : {}),
    })
    legal = false
  }
  if (!BASIS_REF.test(basis)) {
    issues.push({
      code: 'invalid_legal_basis_ref',
      field: `${field}.legalBasisRef`,
      ...(id ? { recordId: id } : {}),
    })
    legal = false
  }

  const conditions = input.releaseConditions
  const releaseConditions: string[] = []
  if (conditions !== undefined) {
    if (!Array.isArray(conditions)) {
      issues.push({
        code: 'invalid_release_conditions',
        field: `${field}.releaseConditions`,
        ...(id ? { recordId: id } : {}),
      })
      legal = false
    } else {
      for (let cIndex = 0; cIndex < conditions.length; cIndex += 1) {
        const cond = token(conditions[cIndex])
        if (!cond) {
          issues.push({
            code: 'invalid_release_condition',
            field: `${field}.releaseConditions[${cIndex}]`,
            ...(id ? { recordId: id } : {}),
          })
          legal = false
          continue
        }
        releaseConditions.push(cond)
      }
    }
  }

  if (!legal) return null

  return freezeRecord({
    id,
    planRef,
    trigger: trigger as RestrictiveOrderTrigger,
    enforcementOwner: owner as EnforcementOwner,
    releaseConditions,
    legalBasisRef: basis,
  })
}

function parseRegistry(input: unknown): {
  records: RestrictiveOrderRecord[]
  validation: RestrictiveOrderValidationResult
} {
  const records: RestrictiveOrderRecord[] = []
  if (!Array.isArray(input)) {
    return { records, validation: issuesResult([{ code: 'invalid_registry', field: 'records' }]) }
  }

  const issues: RestrictiveOrderValidationIssue[] = []
  const seenIds = new Set<string>()

  for (let index = 0; index < input.length; index += 1) {
    const record = validateRecord(input[index], index, issues, seenIds)
    if (!record) continue
    records.push(record)
  }

  return { records, validation: issuesResult(issues) }
}

export function validateRestrictiveOrderRecords(
  input: unknown
): RestrictiveOrderValidationResult {
  return parseRegistry(input).validation
}

export function normalizeRestrictiveOrderRecords(
  input: readonly RestrictiveOrderRecord[]
): readonly RestrictiveOrderRecord[] | null {
  const { validation, records } = parseRegistry(input)
  if (!validation.valid) return null
  const ordered = records.sort((a, b) => compareStrings(a.id, b.id))
  return Object.freeze(ordered)
}

/** Authored slice-1 fixtures. Not live campaign state. */
export const RESTRICTIVE_ORDER_FIXTURE_RECORDS: readonly RestrictiveOrderRecord[] =
  Object.freeze([
    Object.freeze({
      id: 'order:quarantine-01',
      planRef: 'plan:response-alpha',
      trigger: 'quarantine_breach',
      enforcementOwner: 'public_health',
      releaseConditions: Object.freeze(['clearance_confirmed', 'no_active_cases']),
      legalBasisRef: 'basis:ph-statute-42',
    }),
    Object.freeze({
      id: 'order:security-02',
      planRef: 'plan:response-beta',
      trigger: 'security_threat',
      enforcementOwner: 'law_enforcement',
      releaseConditions: Object.freeze(['threat_neutralized']),
      legalBasisRef: 'basis:emergency-powers',
    }),
  ])
