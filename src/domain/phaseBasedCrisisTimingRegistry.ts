/**
 * SPE-1485 Phase-based crisis timing registry (slice 1)
 *
 * Pure deterministic contract for ordered crisis phases within one incident cycle.
 * Supports distinct actor/hazard family timing and bounded multi-phase pressure.
 * Does not implement a tactical turn engine, GameState persistence, or live scheduling.
 */

export const CRISIS_PHASE_IDS = [
  'onset',
  'escalation',
  'peak',
  'containment',
  'aftermath',
] as const

export type CrisisPhaseId = (typeof CRISIS_PHASE_IDS)[number]

export const ACTOR_FAMILY_IDS = [
  'hazard',
  'staff',
  'civilian',
  'hostile',
  'system',
] as const

export type ActorFamilyId = (typeof ACTOR_FAMILY_IDS)[number]

export interface CrisisPhaseWindow {
  phaseId: CrisisPhaseId
  order: number
  label: string
  description?: string
}

export interface ActorFamilyPhaseBinding {
  familyId: ActorFamilyId
  phaseIds: readonly CrisisPhaseId[]
  multiPhaseAllowed: boolean
}

export interface PhaseBasedCrisisTimingRecord {
  incidentTemplateId: string
  phases: readonly CrisisPhaseWindow[]
  bindings: readonly ActorFamilyPhaseBinding[]
}

export interface PhaseTimingValidationIssue {
  code: 'malformed' | 'duplicate_phase' | 'invalid_order' | 'unknown_phase' | 'empty_binding'
  field?: string
  message: string
}

export interface PhaseTimingValidationResult {
  ok: boolean
  issues: PhaseTimingValidationIssue[]
  record?: PhaseBasedCrisisTimingRecord
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isCrisisPhaseId(value: unknown): value is CrisisPhaseId {
  return typeof value === 'string' && (CRISIS_PHASE_IDS as readonly string[]).includes(value)
}

function isActorFamilyId(value: unknown): value is ActorFamilyId {
  return typeof value === 'string' && (ACTOR_FAMILY_IDS as readonly string[]).includes(value)
}

export function validatePhaseBasedCrisisTiming(
  input: unknown,
): PhaseTimingValidationResult {
  if (!isRecord(input)) {
    return { ok: false, issues: [{ code: 'malformed', message: 'Record required' }] }
  }

  const issues: PhaseTimingValidationIssue[] = []

  if (typeof input.incidentTemplateId !== 'string' || input.incidentTemplateId.length === 0) {
    issues.push({ code: 'malformed', field: 'incidentTemplateId', message: 'Non-empty string required' })
  }

  if (!Array.isArray(input.phases) || input.phases.length === 0) {
    issues.push({ code: 'malformed', field: 'phases', message: 'Non-empty phases array required' })
  }

  if (!Array.isArray(input.bindings)) {
    issues.push({ code: 'malformed', field: 'bindings', message: 'Bindings array required' })
  }

  if (issues.length > 0) {
    return { ok: false, issues }
  }

  const phases: CrisisPhaseWindow[] = []
  const seenPhaseIds = new Set<string>()
  const seenOrders = new Set<number>()

  for (const [index, raw] of (input.phases as unknown[]).entries()) {
    if (!isRecord(raw) || !isCrisisPhaseId(raw.phaseId) || typeof raw.order !== 'number' || typeof raw.label !== 'string') {
      issues.push({
        code: 'malformed',
        field: `phases[${index}]`,
        message: 'Invalid phase window',
      })
      continue
    }

    if (seenPhaseIds.has(raw.phaseId)) {
      issues.push({
        code: 'duplicate_phase',
        field: `phases[${index}].phaseId`,
        message: `Duplicate phase ${raw.phaseId}`,
      })
    }
    seenPhaseIds.add(raw.phaseId)

    if (seenOrders.has(raw.order)) {
      issues.push({
        code: 'invalid_order',
        field: `phases[${index}].order`,
        message: `Duplicate order ${raw.order}`,
      })
    }
    seenOrders.add(raw.order)

    phases.push({
      phaseId: raw.phaseId,
      order: raw.order,
      label: raw.label,
      description: typeof raw.description === 'string' ? raw.description : undefined,
    })
  }

  const bindings: ActorFamilyPhaseBinding[] = []
  if (Array.isArray(input.bindings)) {
    for (const [index, raw] of (input.bindings as unknown[]).entries()) {
      if (!isRecord(raw) || !isActorFamilyId(raw.familyId) || !Array.isArray(raw.phaseIds)) {
        issues.push({
          code: 'malformed',
          field: `bindings[${index}]`,
          message: 'Invalid binding',
        })
        continue
      }

      const phaseIds: CrisisPhaseId[] = []
      for (const pid of raw.phaseIds) {
        if (!isCrisisPhaseId(pid) || !seenPhaseIds.has(pid)) {
          issues.push({
            code: 'unknown_phase',
            field: `bindings[${index}].phaseIds`,
            message: `Unknown or undeclared phase ${String(pid)}`,
          })
        } else {
          phaseIds.push(pid)
        }
      }

      if (phaseIds.length === 0) {
        issues.push({
          code: 'empty_binding',
          field: `bindings[${index}]`,
          message: 'Binding must reference at least one valid phase',
        })
      }

      bindings.push({
        familyId: raw.familyId,
        phaseIds,
        multiPhaseAllowed: raw.multiPhaseAllowed === true,
      })
    }
  }

  if (issues.length > 0) {
    return { ok: false, issues }
  }

  const sortedPhases = [...phases].sort((a, b) => a.order - b.order)

  return {
    ok: true,
    issues: [],
    record: {
      incidentTemplateId: input.incidentTemplateId as string,
      phases: sortedPhases,
      bindings,
    },
  }
}

export function getPhasesForFamily(
  record: PhaseBasedCrisisTimingRecord,
  familyId: ActorFamilyId,
): readonly CrisisPhaseId[] {
  const binding = record.bindings.find((b) => b.familyId === familyId)
  return binding ? binding.phaseIds : []
}

export function isMultiPhasePressure(
  record: PhaseBasedCrisisTimingRecord,
  familyId: ActorFamilyId,
): boolean {
  const binding = record.bindings.find((b) => b.familyId === familyId)
  return Boolean(binding && binding.multiPhaseAllowed && binding.phaseIds.length > 1)
}
