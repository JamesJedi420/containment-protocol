/** SPE-2078 — read-only lookup over one caller-supplied mission grant. */
export interface MissionReadInGrant {
  readonly staffId: string
  readonly missionId: string
  readonly grantorId: string
  /** First campaign week in which the grant is no longer valid. */
  readonly expiresWeek: number
}

export interface MissionReadInRequest {
  readonly viewer: { readonly staffId: string; readonly clearanceCeiling: number }
  readonly missionId: string
  readonly minimumClearance: number
  readonly week: number
  /** The caller supplies an issued grant, if one is available. */
  readonly grant?: MissionReadInGrant
}

export type MissionReadInDecision =
  | { readonly outcome: 'allowed'; readonly clearanceLevel: number }
  | {
      readonly outcome: 'denied'
      readonly reasonCode:
        | 'invalid_mission_read_in'
        | 'insufficient_clearance'
        | 'mission_read_in_missing'
        | 'mission_read_in_expired'
    }

function isNonNegativeInteger(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0
}

export function evaluateMissionReadIn(request: MissionReadInRequest): MissionReadInDecision {
  const { viewer, missionId, minimumClearance, week, grant } = request
  if (
    !viewer.staffId.trim() ||
    !missionId.trim() ||
    !isNonNegativeInteger(viewer.clearanceCeiling) ||
    !isNonNegativeInteger(minimumClearance) ||
    !isNonNegativeInteger(week)
  ) {
    return { outcome: 'denied', reasonCode: 'invalid_mission_read_in' }
  }
  if (viewer.clearanceCeiling < minimumClearance) {
    return { outcome: 'denied', reasonCode: 'insufficient_clearance' }
  }
  if (!grant || grant.staffId !== viewer.staffId || grant.missionId !== missionId) {
    return { outcome: 'denied', reasonCode: 'mission_read_in_missing' }
  }
  if (!grant.grantorId.trim() || !isNonNegativeInteger(grant.expiresWeek)) {
    return { outcome: 'denied', reasonCode: 'invalid_mission_read_in' }
  }
  if (week >= grant.expiresWeek) {
    return { outcome: 'denied', reasonCode: 'mission_read_in_expired' }
  }
  return { outcome: 'allowed', clearanceLevel: viewer.clearanceCeiling }
}
