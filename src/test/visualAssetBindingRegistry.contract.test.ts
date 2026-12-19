import { describe, expect, it } from 'vitest'
import {
  isVisualRole,
  isAssetApprovalState,
  listVisualRoles,
  projectVisualBinding,
  validateVisualBindingInput,
  fallbackAssetIdForStep,
} from '../domain/visualAssetBindingRegistry'

describe('SPE-3535 runtime visual-asset binding registry', () => {
  it('exposes roles and rejects malformed', () => {
    expect(listVisualRoles()).toEqual(['portrait', 'icon', 'prop', 'video'])
    expect(isVisualRole('portrait')).toBe(true)
    expect(isVisualRole('banner')).toBe(false)
    expect(isAssetApprovalState('approved')).toBe(true)
    expect(isAssetApprovalState('pending')).toBe(false)
    expect(projectVisualBinding(null)).toBeUndefined()
    expect(validateVisualBindingInput({ key: { subjectId: '', role: 'portrait' } })).toBe(false)
  })

  it('rejects non-string variant IDs in keys and authored bindings', () => {
    const key = { subjectId: 'emf_sensors', role: 'icon' }
    const authored = { ...key, assetId: 'meter' }
    for (const variantId of [42, null, false, {}]) {
      expect(validateVisualBindingInput({ key: { ...key, variantId } })).toBe(false)
      expect(validateVisualBindingInput({ key, authored: [{ ...authored, variantId }] })).toBe(
        false
      )
    }
  })

  it('preserves explicit authored binding', () => {
    const projection = projectVisualBinding({
      key: { subjectId: 'op-1', role: 'portrait' },
      authored: [{ subjectId: 'op-1', role: 'portrait', assetId: 'art.op1.portrait' }],
    })
    expect(projection).toMatchObject({
      resolvedAssetId: 'art.op1.portrait',
      resolutionSource: 'authored',
      fallbackStep: null,
      rejectedUnapproved: false,
    })
  })

  it('selects deterministically from approved pool and ignores unapproved', () => {
    const projection = projectVisualBinding({
      key: { subjectId: 'op-2', role: 'portrait' },
      eligiblePool: [
        {
          assetId: 'art.draft',
          approvalState: 'draft',
          visualRole: 'portrait',
          selectorKey: 'a',
        },
        {
          assetId: 'art.b',
          approvalState: 'approved',
          visualRole: 'portrait',
          selectorKey: 'b',
        },
        {
          assetId: 'art.a',
          approvalState: 'approved',
          visualRole: 'portrait',
          selectorKey: 'a',
        },
      ],
    })
    expect(projection).toMatchObject({
      resolvedAssetId: 'art.a',
      resolutionSource: 'pool',
      rejectedUnapproved: true,
    })
  })

  it('preserves Academy reference and falls back when nothing matches', () => {
    const academy = projectVisualBinding({
      key: { subjectId: 'acad-1', role: 'portrait' },
      academyReference: 'academy.token.stable',
    })
    expect(academy?.resolutionSource).toBe('academy')
    expect(academy?.resolvedAssetId).toBe('academy.token.stable')

    const fallback = projectVisualBinding({
      key: { subjectId: 'equip-1', role: 'icon' },
    })
    expect(fallback?.resolutionSource).toBe('fallback')
    expect(fallback?.fallbackStep).toBe('generic_class')
    expect(fallback?.resolvedAssetId).toBe(fallbackAssetIdForStep('generic_class'))
  })

  it('is immutable and byte-stable', () => {
    const input = Object.freeze({
      key: Object.freeze({ subjectId: 's1', role: 'prop' as const }),
      eligiblePool: Object.freeze([
        Object.freeze({
          assetId: 'p1',
          approvalState: 'approved' as const,
          visualRole: 'prop' as const,
          selectorKey: 'k1',
        }),
      ]),
    })
    const first = projectVisualBinding(input)
    const second = projectVisualBinding(input)
    expect(first).toEqual(second)
    expect(Object.isFrozen(first)).toBe(true)
  })

  it('does not change selection when higher selector is added', () => {
    const base = projectVisualBinding({
      key: { subjectId: 's', role: 'icon' },
      eligiblePool: [
        {
          assetId: 'low',
          approvalState: 'approved',
          visualRole: 'icon',
          selectorKey: 'a',
        },
      ],
    })
    const expanded = projectVisualBinding({
      key: { subjectId: 's', role: 'icon' },
      eligiblePool: [
        {
          assetId: 'low',
          approvalState: 'approved',
          visualRole: 'icon',
          selectorKey: 'a',
        },
        {
          assetId: 'high',
          approvalState: 'approved',
          visualRole: 'icon',
          selectorKey: 'z',
        },
      ],
    })
    expect(base?.resolvedAssetId).toBe('low')
    expect(expanded?.resolvedAssetId).toBe('low')
  })
})
