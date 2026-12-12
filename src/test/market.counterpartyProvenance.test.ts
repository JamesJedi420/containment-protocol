import { describe, expect, it } from 'vitest'
import { validateOperationEventPayload } from '../domain/events/eventValidation'

describe('SPE-3049 market transaction counterparty provenance', () => {
  const basePayload = {
    week: 1,
    marketWeek: 1,
    transactionId: 'tx-1',
    action: 'buy' as const,
    listingId: 'listing-1',
    itemId: 'item-1',
    itemName: 'Item',
    category: 'material' as const,
    quantity: 1,
    bundleCount: 1,
    unitPrice: 10,
    totalPrice: 10,
    remainingAvailability: 9,
  }

  it('accepts known_organization provenance', () => {
    const result = validateOperationEventPayload('market.transaction_recorded', {
      ...basePayload,
      counterpartyProvenance: {
        kind: 'known_organization',
        organizationId: 'faction-a',
        organizationLabel: 'Faction A',
        knownToAgency: true,
      },
    })
    expect(result.success).toBe(true)
  })

  it('accepts open_market and intermediary_unknown', () => {
    expect(
      validateOperationEventPayload('market.transaction_recorded', {
        ...basePayload,
        action: 'sell',
        counterpartyProvenance: { kind: 'open_market' },
      }).success
    ).toBe(true)
    expect(
      validateOperationEventPayload('market.transaction_recorded', {
        ...basePayload,
        counterpartyProvenance: { kind: 'intermediary_unknown', knownToAgency: false },
      }).success
    ).toBe(true)
  })

  it('accepts legacy transactions without the field', () => {
    expect(validateOperationEventPayload('market.transaction_recorded', basePayload).success).toBe(true)
  })

  it('rejects invalid kind', () => {
    const result = validateOperationEventPayload('market.transaction_recorded', {
      ...basePayload,
      counterpartyProvenance: { kind: 'invalid' as any },
    })
    expect(result.success).toBe(false)
  })
})
