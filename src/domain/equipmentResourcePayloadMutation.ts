/**
 * SPE-3169: bounded pure mutation seam for ordinary-equipment resource payload
 * spend and recharge. Consumes existing EquipmentInstanceConsumablePayload from
 * SPE-2828. Does not invent energy taxonomy; caller provides compatibility and
 * supply (to be sourced from SPE-1057 when that seam exists). Field location
 * remains with SPE-3142.
 */
import type { EquipmentInstance, EquipmentInstanceConsumablePayload } from './equipmentInstance'

export type ResourcePayloadMutationFailureCode =
  | 'missing_payload'
  | 'invalid_amount'
  | 'insufficient_remaining'
  | 'depleted'
  | 'incompatible_provider'
  | 'insufficient_supply'
  | 'over_capacity'
  | 'stale_instance'
  | 'malformed_provider'

export interface SpendResult {
  ok: true
  instance: EquipmentInstance
  remaining: number
  depleted: boolean
}

export interface RechargeResult {
  ok: true
  instance: EquipmentInstance
  remaining: number
}

export type MutationResult =
  | SpendResult
  | RechargeResult
  | { ok: false; code: ResourcePayloadMutationFailureCode }

function isValidAmount(amount: number): boolean {
  return Number.isSafeInteger(amount) && amount > 0
}

export function spendResourcePayload(
  instance: EquipmentInstance,
  amount: number
): MutationResult {
  if (!instance.payload) {
    return { ok: false, code: 'missing_payload' }
  }
  if (!isValidAmount(amount)) {
    return { ok: false, code: 'invalid_amount' }
  }
  const payload = instance.payload
  if (payload.remaining < amount) {
    return { ok: false, code: 'insufficient_remaining' }
  }
  const newRemaining = payload.remaining - amount
  const newPayload: EquipmentInstanceConsumablePayload = {
    ...payload,
    remaining: newRemaining,
  }
  return {
    ok: true,
    instance: { ...instance, payload: newPayload },
    remaining: newRemaining,
    depleted: newRemaining === 0,
  }
}

export function rechargeResourcePayload(
  instance: EquipmentInstance,
  amount: number,
  providerCompatible: boolean,
  providerSupply: number
): MutationResult {
  if (!instance.payload) {
    return { ok: false, code: 'missing_payload' }
  }
  if (!isValidAmount(amount)) {
    return { ok: false, code: 'invalid_amount' }
  }
  if (!providerCompatible) {
    return { ok: false, code: 'incompatible_provider' }
  }
  if (!Number.isSafeInteger(providerSupply) || providerSupply < 0) {
    return { ok: false, code: 'malformed_provider' }
  }
  if (providerSupply < amount) {
    return { ok: false, code: 'insufficient_supply' }
  }
  const payload = instance.payload
  const headroom = payload.capacity - payload.remaining
  if (amount > headroom) {
    return { ok: false, code: 'over_capacity' }
  }
  const newRemaining = payload.remaining + amount
  const newPayload: EquipmentInstanceConsumablePayload = {
    ...payload,
    remaining: newRemaining,
  }
  return {
    ok: true,
    instance: { ...instance, payload: newPayload },
    remaining: newRemaining,
  }
}
