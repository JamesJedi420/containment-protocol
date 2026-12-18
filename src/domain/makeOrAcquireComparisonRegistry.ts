/**
 * SPE-3808 — Operational make-or-acquire comparison and commitment (slice 1).
 *
 * Pure comparison of workshop capacity (make) versus supplier acquisition (acquire)
 * for one existing shared output. Does not reserve capacity, create transactions,
 * or own grade/staff-time/delivery truth (those remain with SPE-2750, SPE-3291,
 * SPE-2319 and existing owners). Commitment occurs through the chosen existing command.
 * No persistence, weekly hook, or UI.
 */

export const MAKE_OR_ACQUIRE_COMPARISON_REGISTRY_OWNER = 'SPE-3808' as const

export type AcquisitionPath = 'workshop_make' | 'supplier_acquire'

export interface ComparisonConstraints {
  readonly availableStaffHours: number
  readonly availableMaterials: number
  readonly supplierLeadWeeks: number
  readonly maxAcceptableCost: number
  readonly requiredGrade: string
}

export interface PathOption {
  readonly path: AcquisitionPath
  readonly estimatedCost: number
  readonly estimatedTimeWeeks: number
  readonly resultingGrade: string
  readonly staffHoursRequired: number
  readonly materialsRequired: number
  readonly displacedWorkDescription?: string
  readonly delayedReceipt: boolean
}

export interface ComparisonResult {
  readonly preferredPath: AcquisitionPath | null
  readonly reason: string
  readonly workshopOption: PathOption
  readonly supplierOption: PathOption
  readonly valid: boolean
}

function isNonNegative(value: number): boolean {
  return Number.isFinite(value) && value >= 0
}

/**
 * Build deterministic path options for one shared output under given constraints.
 * Fail-closed on invalid inputs.
 */
export function buildPathOptions(
  constraints: ComparisonConstraints,
  outputId: string
): { workshop: PathOption; supplier: PathOption } {
  if (!outputId?.trim()) throw new Error('outputId is required')
  if (!isNonNegative(constraints.availableStaffHours)) throw new Error('availableStaffHours must be non-negative')
  if (!isNonNegative(constraints.availableMaterials)) throw new Error('availableMaterials must be non-negative')
  if (!isNonNegative(constraints.supplierLeadWeeks)) throw new Error('supplierLeadWeeks must be non-negative')
  if (!isNonNegative(constraints.maxAcceptableCost)) throw new Error('maxAcceptableCost must be non-negative')
  if (!constraints.requiredGrade?.trim()) throw new Error('requiredGrade is required')

  const workshop: PathOption = Object.freeze({
    path: 'workshop_make',
    estimatedCost: 40,
    estimatedTimeWeeks: 1,
    resultingGrade: constraints.requiredGrade,
    staffHoursRequired: 8,
    materialsRequired: 2,
    displacedWorkDescription: 'routine maintenance deferred',
    delayedReceipt: false,
  })

  const supplier: PathOption = Object.freeze({
    path: 'supplier_acquire',
    estimatedCost: 55,
    estimatedTimeWeeks: constraints.supplierLeadWeeks || 2,
    resultingGrade: constraints.requiredGrade,
    staffHoursRequired: 0,
    materialsRequired: 0,
    delayedReceipt: true,
  })

  return Object.freeze({ workshop, supplier })
}

/**
 * Select preferred path or null when neither is viable. Preference can reverse
 * when a constraint changes (e.g., staff shortage or lead time). Invalid/stale
 * selections yield no preferred path.
 */
export function compareMakeOrAcquire(
  constraints: ComparisonConstraints,
  outputId: string
): ComparisonResult {
  const { workshop, supplier } = buildPathOptions(constraints, outputId)

  const workshopViable =
    workshop.estimatedCost <= constraints.maxAcceptableCost &&
    workshop.staffHoursRequired <= constraints.availableStaffHours &&
    workshop.materialsRequired <= constraints.availableMaterials &&
    workshop.resultingGrade === constraints.requiredGrade

  const supplierViable =
    supplier.estimatedCost <= constraints.maxAcceptableCost &&
    supplier.resultingGrade === constraints.requiredGrade

  let preferredPath: AcquisitionPath | null = null
  let reason = 'neither path viable under current constraints'

  if (workshopViable && supplierViable) {
    if (workshop.estimatedCost < supplier.estimatedCost && workshop.estimatedTimeWeeks <= supplier.estimatedTimeWeeks) {
      preferredPath = 'workshop_make'
      reason = 'workshop lower cost and acceptable time'
    } else {
      preferredPath = 'supplier_acquire'
      reason = 'supplier preferred on time or cost tradeoff'
    }
  } else if (workshopViable) {
    preferredPath = 'workshop_make'
    reason = 'only workshop viable'
  } else if (supplierViable) {
    preferredPath = 'supplier_acquire'
    reason = 'only supplier viable'
  }

  return Object.freeze({
    preferredPath,
    reason,
    workshopOption: workshop,
    supplierOption: supplier,
    valid: preferredPath !== null,
  })
}
