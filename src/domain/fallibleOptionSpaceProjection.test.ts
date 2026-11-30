import { describe, expect, it } from 'vitest'
import {
  projectOption,
  projectOptionSpace,
  validateProjectedOption,
  type AuthoritativeOptionAvailability,
  type OptionVisibilityContext,
} from './fallibleOptionSpaceProjection'

const available: AuthoritativeOptionAvailability = {
  optionId: 'negotiate',
  label: 'Negotiate containment',
  actuallyAvailable: true,
}

const burned: AuthoritativeOptionAvailability = {
  optionId: 'isolate',
  label: 'Isolate site',
  actuallyAvailable: false,
  burnedOrExhausted: true,
  hiddenCause: 'procedure exhausted',
}

describe('fallible option-space projection', () => {
  it('projects full-knowledge available option as perceived', () => {
    const ctx: OptionVisibilityContext = { knowledgeLevel: 'full', misinformationPresent: false }
    const projected = projectOption(available, ctx)
    expect(projected.projection).toBe('perceived')
    expect(projected.actualAvailabilityHidden).toBe(true)
    expect(projected.explanation).toContain('available')
  })

  it('projects burned option as blocked under full knowledge without leaking cause', () => {
    const ctx: OptionVisibilityContext = { knowledgeLevel: 'full', misinformationPresent: false }
    const projected = projectOption(burned, ctx)
    expect(projected.projection).toBe('blocked')
    expect(projected.explanation).toBe('currently blocked')
    expect(JSON.stringify(projected)).not.toContain('exhausted')
    expect(JSON.stringify(projected)).not.toContain('procedure')
  })

  it('projects unknown under no knowledge', () => {
    const ctx: OptionVisibilityContext = { knowledgeLevel: 'none', misinformationPresent: false }
    const projected = projectOption(available, ctx)
    expect(projected.projection).toBe('unknown')
  })

  it('projects false under misinformation for available option', () => {
    const ctx: OptionVisibilityContext = { knowledgeLevel: 'partial', misinformationPresent: true }
    const projected = projectOption(available, ctx)
    expect(projected.projection).toBe('false')
  })

  it('projects multiple options deterministically', () => {
    const ctx: OptionVisibilityContext = { knowledgeLevel: 'full', misinformationPresent: false }
    const projected = projectOptionSpace([available, burned], ctx)
    expect(projected.map((p) => p.projection)).toEqual(['perceived', 'blocked'])
  })

  it('validates projected records', () => {
    const ctx: OptionVisibilityContext = { knowledgeLevel: 'full', misinformationPresent: false }
    const projected = projectOption(available, ctx)
    expect(validateProjectedOption(projected)).toEqual([])
  })

  it('fear pressure can suppress perceived to blocked', () => {
    const ctx: OptionVisibilityContext = {
      knowledgeLevel: 'full',
      misinformationPresent: false,
      fearOrCoercionPressure: true,
    }
    const projected = projectOption(available, ctx)
    expect(projected.projection).toBe('blocked')
  })
})
