/**
 * SPE-193 — structured language and literacy state (slice 1).
 *
 * Pure registry for actor language fluency. Distinguishes spoken, reading, and
 * writing fluency. Supports partial intelligibility without a full linguistics
 * simulator. Downstream consumers resolve channel-specific access.
 */

export const LANGUAGE_LITERACY_SCHEMA_VERSION = 'spe-193.v1' as const
export type LanguageLiteracySchemaVersion = typeof LANGUAGE_LITERACY_SCHEMA_VERSION

export type FluencyLevel = 'none' | 'partial' | 'fluent'

export interface LanguageFluency {
  readonly languageId: string
  readonly spoken: FluencyLevel
  readonly reading: FluencyLevel
  readonly writing: FluencyLevel
  readonly notes?: string
}

export interface ActorLanguageState {
  readonly actorId: string
  readonly primary: LanguageFluency
  readonly secondary?: LanguageFluency
}

export interface LanguageLiteracyRegistry {
  readonly schemaVersion: LanguageLiteracySchemaVersion
  readonly actors: Readonly<Record<string, ActorLanguageState>>
}

export type IntelligibilityChannel = 'spoken' | 'written'

export type IntelligibilityKind =
  | 'full'
  | 'partial'
  | 'none'
  | 'unknown_actor'
  | 'unknown_language'

export interface IntelligibilityResult {
  readonly kind: IntelligibilityKind
  readonly actorId: string
  readonly languageId: string
  readonly channel: IntelligibilityChannel
  readonly fluency: FluencyLevel | null
  readonly explanation: string
}

function compareStrings(left: string, right: string): number {
  if (left < right) return -1
  if (left > right) return 1
  return 0
}

export function createEmptyLanguageLiteracyRegistry(): LanguageLiteracyRegistry {
  return Object.freeze({
    schemaVersion: LANGUAGE_LITERACY_SCHEMA_VERSION,
    actors: Object.freeze(Object.create(null) as Record<string, ActorLanguageState>),
  })
}

function freezeFluency(fluency: LanguageFluency): LanguageFluency {
  return Object.freeze({
    languageId: fluency.languageId.trim(),
    spoken: fluency.spoken,
    reading: fluency.reading,
    writing: fluency.writing,
    notes: fluency.notes?.trim() || undefined,
  })
}

export function upsertActorLanguage(
  registry: LanguageLiteracyRegistry,
  state: ActorLanguageState,
): LanguageLiteracyRegistry {
  const actorId = state.actorId.trim()
  const next: Record<string, ActorLanguageState> = Object.create(null)
  for (const [id, entry] of Object.entries(registry.actors)) {
    next[id] = entry
  }
  next[actorId] = Object.freeze({
    actorId,
    primary: freezeFluency(state.primary),
    secondary: state.secondary ? freezeFluency(state.secondary) : undefined,
  })
  return Object.freeze({
    schemaVersion: LANGUAGE_LITERACY_SCHEMA_VERSION,
    actors: Object.freeze(next),
  })
}

function fluencyForChannel(fluency: LanguageFluency, channel: IntelligibilityChannel): FluencyLevel {
  return channel === 'spoken' ? fluency.spoken : fluency.reading
}

function levelToKind(level: FluencyLevel): IntelligibilityKind {
  if (level === 'fluent') return 'full'
  if (level === 'partial') return 'partial'
  return 'none'
}

/**
 * Resolve intelligibility for an actor receiving content in a language via a channel.
 * Prefers primary, falls back to secondary. Writing is not used for reception.
 */
export function resolveIntelligibility(input: {
  readonly registry: LanguageLiteracyRegistry
  readonly actorId: string
  readonly languageId: string
  readonly channel: IntelligibilityChannel
}): IntelligibilityResult {
  const actorId = input.actorId.trim()
  const languageId = input.languageId.trim()
  const actor = input.registry.actors[actorId]
  if (!actor) {
    return Object.freeze({
      kind: 'unknown_actor' as const,
      actorId,
      languageId,
      channel: input.channel,
      fluency: null,
      explanation: `Unknown actor ${actorId}`,
    })
  }

  const candidates = [actor.primary, actor.secondary].filter(
    (f): f is LanguageFluency => Boolean(f),
  )
  const match = candidates.find((f) => f.languageId === languageId)
  if (!match) {
    return Object.freeze({
      kind: 'unknown_language' as const,
      actorId,
      languageId,
      channel: input.channel,
      fluency: null,
      explanation: `Actor ${actorId} has no fluency record for ${languageId}`,
    })
  }

  const fluency = fluencyForChannel(match, input.channel)
  const kind = levelToKind(fluency)
  return Object.freeze({
    kind,
    actorId,
    languageId,
    channel: input.channel,
    fluency,
    explanation: `${actorId} ${input.channel} ${languageId} = ${fluency} (${kind})`,
  })
}

export function sanitizeLanguageLiteracyRegistry(input: unknown): LanguageLiteracyRegistry {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    return createEmptyLanguageLiteracyRegistry()
  }
  const record = input as Record<string, unknown>
  if (record.schemaVersion !== LANGUAGE_LITERACY_SCHEMA_VERSION) {
    return createEmptyLanguageLiteracyRegistry()
  }
  if (typeof record.actors !== 'object' || record.actors === null || Array.isArray(record.actors)) {
    return createEmptyLanguageLiteracyRegistry()
  }
  let registry = createEmptyLanguageLiteracyRegistry()
  for (const [id, value] of Object.entries(record.actors as Record<string, unknown>)) {
    if (typeof value !== 'object' || value === null) continue
    const entry = value as Record<string, unknown>
    if (typeof entry.actorId !== 'string' || entry.actorId.trim() !== id.trim()) continue
    if (typeof entry.primary !== 'object' || entry.primary === null) continue
    const primary = entry.primary as Record<string, unknown>
    if (
      typeof primary.languageId !== 'string' ||
      typeof primary.spoken !== 'string' ||
      typeof primary.reading !== 'string' ||
      typeof primary.writing !== 'string'
    ) {
      continue
    }
    const secondaryRaw = entry.secondary
    let secondary: LanguageFluency | undefined
    if (typeof secondaryRaw === 'object' && secondaryRaw !== null) {
      const sec = secondaryRaw as Record<string, unknown>
      if (
        typeof sec.languageId === 'string' &&
        typeof sec.spoken === 'string' &&
        typeof sec.reading === 'string' &&
        typeof sec.writing === 'string'
      ) {
        secondary = {
          languageId: sec.languageId,
          spoken: sec.spoken as FluencyLevel,
          reading: sec.reading as FluencyLevel,
          writing: sec.writing as FluencyLevel,
          notes: typeof sec.notes === 'string' ? sec.notes : undefined,
        }
      }
    }
    registry = upsertActorLanguage(registry, {
      actorId: entry.actorId,
      primary: {
        languageId: primary.languageId,
        spoken: primary.spoken as FluencyLevel,
        reading: primary.reading as FluencyLevel,
        writing: primary.writing as FluencyLevel,
        notes: typeof primary.notes === 'string' ? primary.notes : undefined,
      },
      secondary,
    })
  }
  return registry
}
