import { describe, expect, it } from 'vitest'
import {
  createSharedCapabilityGrant,
  evaluateGrantAccess,
  revokeGrant,
  type SharedCapabilityGrant,
} from './teamSharedCapabilityRegistry'

describe('SPE-2199 team-shared capability registry', () => {
  const specialistGrant: SharedCapabilityGrant = createSharedCapabilityGrant({
    grantId: 'grant-specialist-procedure',
    sourceActorOrAssetId: 'actor-medic-1',
    capabilityRef: 'procedure:field-triage',
    eligibleRecipientIds: ['actor-ally-1', 'actor-ally-2'],
    mechanism: 'specialist_supervision',
    requiresProximityOrLink: true,
    actionCost: 1,
    durationWeeks: 4,
    concurrentUseLimit: 1,
    lossConditions: ['source_unavailable', 'link_broken'],
  })

  it('grants temporary access to eligible ally under specialist supervision', () => {
    const result = evaluateGrantAccess({
      grant: specialistGrant,
      recipientId: 'actor-ally-1',
      sourceAvailable: true,
      linkIntact: true,
      withinProximity: true,
      currentConcurrentUses: 0,
      actionEconomyAvailable: true,
      weeksElapsed: 1,
    })
    expect(result.hasAccess).toBe(true)
    expect(result.reasonCodes).toContain('grant_eligible')
  })

  it('denies ineligible ally with stable reason code', () => {
    const result = evaluateGrantAccess({
      grant: specialistGrant,
      recipientId: 'actor-outsider',
      sourceAvailable: true,
      linkIntact: true,
      withinProximity: true,
      currentConcurrentUses: 0,
      actionEconomyAvailable: true,
      weeksElapsed: 0,
    })
    expect(result.hasAccess).toBe(false)
    expect(result.reasonCodes).toContain('denied_ineligible_recipient')
  })

  it('revokes when source unavailable or link broken', () => {
    const unavailable = evaluateGrantAccess({
      grant: specialistGrant,
      recipientId: 'actor-ally-1',
      sourceAvailable: false,
      linkIntact: true,
      withinProximity: true,
      currentConcurrentUses: 0,
      actionEconomyAvailable: true,
      weeksElapsed: 0,
    })
    expect(unavailable.hasAccess).toBe(false)
    expect(unavailable.reasonCodes).toContain('denied_source_unavailable')

    const broken = evaluateGrantAccess({
      grant: specialistGrant,
      recipientId: 'actor-ally-1',
      sourceAvailable: true,
      linkIntact: false,
      withinProximity: true,
      currentConcurrentUses: 0,
      actionEconomyAvailable: true,
      weeksElapsed: 0,
    })
    expect(broken.hasAccess).toBe(false)
    expect(broken.reasonCodes).toContain('denied_link_broken')
  })

  it('enforces concurrent-use and action-cost limits', () => {
    const concurrent = evaluateGrantAccess({
      grant: specialistGrant,
      recipientId: 'actor-ally-1',
      sourceAvailable: true,
      linkIntact: true,
      withinProximity: true,
      currentConcurrentUses: 1,
      actionEconomyAvailable: true,
      weeksElapsed: 0,
    })
    expect(concurrent.hasAccess).toBe(false)
    expect(concurrent.reasonCodes).toContain('denied_concurrent_limit')

    const noAction = evaluateGrantAccess({
      grant: specialistGrant,
      recipientId: 'actor-ally-1',
      sourceAvailable: true,
      linkIntact: true,
      withinProximity: true,
      currentConcurrentUses: 0,
      actionEconomyAvailable: false,
      weeksElapsed: 0,
    })
    expect(noAction.hasAccess).toBe(false)
    expect(noAction.reasonCodes).toContain('denied_action_cost')
  })

  it('does not persist after expiry and supports linked-equipment mechanism', () => {
    const expired = evaluateGrantAccess({
      grant: specialistGrant,
      recipientId: 'actor-ally-1',
      sourceAvailable: true,
      linkIntact: true,
      withinProximity: true,
      currentConcurrentUses: 0,
      actionEconomyAvailable: true,
      weeksElapsed: 5,
    })
    expect(expired.hasAccess).toBe(false)
    expect(expired.reasonCodes).toContain('revoked_expired')

    const equipmentGrant = createSharedCapabilityGrant({
      grantId: 'grant-linked-equipment',
      sourceActorOrAssetId: 'asset-sensor-array',
      capabilityRef: 'capability:shared-scan',
      eligibleRecipientIds: ['actor-ally-1'],
      mechanism: 'linked_equipment',
      requiresProximityOrLink: true,
      actionCost: 0,
      durationWeeks: 2,
      concurrentUseLimit: 2,
      lossConditions: ['equipment_failed'],
    })
    const access = evaluateGrantAccess({
      grant: equipmentGrant,
      recipientId: 'actor-ally-1',
      sourceAvailable: true,
      linkIntact: true,
      withinProximity: true,
      currentConcurrentUses: 0,
      actionEconomyAvailable: true,
      weeksElapsed: 0,
    })
    expect(access.hasAccess).toBe(true)
    expect(equipmentGrant.mechanism).toBe('linked_equipment')
  })

  it('exposes stable revocation helper', () => {
    const result = revokeGrant({ grant: specialistGrant, reason: 'revoked_source_unavailable' })
    expect(result.revoked).toBe(true)
    expect(result.reasonCode).toBe('revoked_source_unavailable')
  })
})
