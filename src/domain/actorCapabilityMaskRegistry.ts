// SPE-783 slice 1: pure actor capability mask and exception registry.
// Deterministic declarations only; no GameState, persistence, or runtime mutation.

export type CapabilityKind =
  | 'movement'
  | 'speech'
  | 'gesture'
  | 'perception'
  | 'manipulation'
  | 'resistance'
  | 'disbelief'
  | 'casting'
  | 'command'
  | 'maintenance'
  | 'targetability'

export type MaskState = 'allowed' | 'blocked' | 'exception'

export interface CapabilityMaskEntry {
  id: string
  label: string
  capability: CapabilityKind
  defaultState: MaskState
  exceptionReasons?: string[]
  requiresAnatomySupport?: boolean
  hardGate?: boolean
}

export interface CapabilityException {
  maskId: string
  preservedCapability: CapabilityKind
  condition: string
  explicitDeclarationRequired: boolean
}

const REGISTRY: Record<string, CapabilityMaskEntry> = {
  'mask-movement-frozen': {
    id: 'mask-movement-frozen',
    label: 'Frozen movement',
    capability: 'movement',
    defaultState: 'blocked',
    exceptionReasons: ['frozen-but-aware'],
    requiresAnatomySupport: true,
  },
  'mask-speech-silenced': {
    id: 'mask-speech-silenced',
    label: 'Silenced speech',
    capability: 'speech',
    defaultState: 'blocked',
  },
  'mask-perception-concealed': {
    id: 'mask-perception-concealed',
    label: 'Visually concealed',
    capability: 'perception',
    defaultState: 'exception',
    exceptionReasons: ['invisible-but-audible'],
  },
  'mask-casting-summoned': {
    id: 'mask-casting-summoned',
    label: 'Summoned non-casting',
    capability: 'casting',
    defaultState: 'blocked',
    hardGate: true,
  },
  'mask-disbelief-created': {
    id: 'mask-disbelief-created',
    label: 'Created actor no disbelief',
    capability: 'disbelief',
    defaultState: 'blocked',
  },
}

const EXCEPTIONS: CapabilityException[] = [
  {
    maskId: 'mask-movement-frozen',
    preservedCapability: 'perception',
    condition: 'frozen-but-aware',
    explicitDeclarationRequired: true,
  },
  {
    maskId: 'mask-perception-concealed',
    preservedCapability: 'perception',
    condition: 'invisible-but-audible',
    explicitDeclarationRequired: true,
  },
]

export function listCapabilityMasks(): CapabilityMaskEntry[] {
  return Object.values(REGISTRY)
}

export function getCapabilityMask(id: string): CapabilityMaskEntry | undefined {
  return REGISTRY[id]
}

export function getExceptionsForMask(maskId: string): CapabilityException[] {
  return EXCEPTIONS.filter((e) => e.maskId === maskId)
}

export function isCapabilityAllowed(
  maskId: string,
  hasExplicitException = false
): boolean {
  const mask = REGISTRY[maskId]
  if (!mask) return false
  if (mask.defaultState === 'allowed') return true
  if (mask.defaultState === 'exception' && hasExplicitException) return true
  if (mask.hardGate) return false
  return mask.defaultState !== 'blocked'
}
