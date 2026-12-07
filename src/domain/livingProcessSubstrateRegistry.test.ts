import { describe, expect, it } from 'vitest'
import {
  createLivingProcessPacket,
  resolveContainmentConsequence,
  validateLivingProcessRegistry,
  type LivingProcessPacket,
} from './livingProcessSubstrateRegistry'

describe('livingProcessSubstrateRegistry (SPE-1112 slice 1)', () => {
  const digital: LivingProcessPacket = createLivingProcessPacket({
    processIdentityId: 'proc-digital-1',
    label: 'Signal pattern',
    substrateClass: 'digital',
    persistenceMode: 'copyable',
    activationMode: 'triggered',
    sensingMode: 'broadcast',
    resourceDependency: 'compute-cycles',
    replicationClass: 'unbounded',
    mutationClass: 'gradual',
    learningClass: 'adaptive',
    degradationPath: 'bit-rot',
    containmentVulnerabilities: ['air-gap', 'checksum-mismatch'],
    identityStableAcrossTransfer: true,
  })

  const biochemical: LivingProcessPacket = createLivingProcessPacket({
    processIdentityId: 'proc-bio-1',
    label: 'Synthetic organism',
    substrateClass: 'biochemical',
    persistenceMode: 'durable',
    activationMode: 'continuous',
    sensingMode: 'local',
    resourceDependency: 'nutrient-medium',
    replicationClass: 'limited',
    mutationClass: 'rapid',
    learningClass: 'none',
    degradationPath: 'lysis',
    containmentVulnerabilities: ['sterilization', 'quarantine-breach'],
    maturityState: 'immature',
    careBurden: 'high',
    identityStableAcrossTransfer: true,
  })

  it('creates packets with distinct substrate classes', () => {
    expect(digital.substrateClass).toBe('digital')
    expect(biochemical.substrateClass).toBe('biochemical')
    expect(digital.identityStableAcrossTransfer).toBe(true)
  })

  it('validates registry uniqueness', () => {
    expect(validateLivingProcessRegistry([digital, biochemical])).toEqual([])
    expect(validateLivingProcessRegistry([digital, digital])).toContain(
      'duplicate processIdentityId: proc-digital-1',
    )
  })

  it('resolves substrate-specific containment consequences', () => {
    const digitalAir = resolveContainmentConsequence(digital, 'air-gap-isolation')
    const bioAir = resolveContainmentConsequence(biochemical, 'air-gap-isolation')
    expect(digitalAir.legal).toBe(true)
    expect(bioAir.legal).toBe(false)
  })

  it('preserves maturity and care burden when supplied', () => {
    expect(biochemical.maturityState).toBe('immature')
    expect(biochemical.careBurden).toBe('high')
  })

  it('rejects empty identity', () => {
    expect(() =>
      createLivingProcessPacket({
        ...digital,
        processIdentityId: '   ',
      }),
    ).toThrow(/processIdentityId is required/)
  })
})
