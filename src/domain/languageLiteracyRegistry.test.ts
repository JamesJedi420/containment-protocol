import { describe, expect, it } from 'vitest'
import {
  createEmptyLanguageLiteracyRegistry,
  resolveIntelligibility,
  sanitizeLanguageLiteracyRegistry,
  upsertActorLanguage,
} from './languageLiteracyRegistry'

describe('SPE-193 language literacy registry', () => {
  it('distinguishes spoken and written fluency for one actor', () => {
    let registry = createEmptyLanguageLiteracyRegistry()
    registry = upsertActorLanguage(registry, {
      actorId: 'actor:liaison',
      primary: {
        languageId: 'lang:en',
        spoken: 'fluent',
        reading: 'partial',
        writing: 'partial',
        notes: 'operational English',
      },
    })

    const spoken = resolveIntelligibility({
      registry,
      actorId: 'actor:liaison',
      languageId: 'lang:en',
      channel: 'spoken',
    })
    const written = resolveIntelligibility({
      registry,
      actorId: 'actor:liaison',
      languageId: 'lang:en',
      channel: 'written',
    })

    expect(spoken.kind).toBe('full')
    expect(spoken.fluency).toBe('fluent')
    expect(written.kind).toBe('partial')
    expect(written.fluency).toBe('partial')
  })

  it('supports secondary language and partial intelligibility', () => {
    let registry = createEmptyLanguageLiteracyRegistry()
    registry = upsertActorLanguage(registry, {
      actorId: 'actor:analyst',
      primary: {
        languageId: 'lang:en',
        spoken: 'fluent',
        reading: 'fluent',
        writing: 'fluent',
      },
      secondary: {
        languageId: 'lang:es',
        spoken: 'partial',
        reading: 'none',
        writing: 'none',
        notes: 'field Spanish',
      },
    })

    const secondarySpoken = resolveIntelligibility({
      registry,
      actorId: 'actor:analyst',
      languageId: 'lang:es',
      channel: 'spoken',
    })
    const secondaryWritten = resolveIntelligibility({
      registry,
      actorId: 'actor:analyst',
      languageId: 'lang:es',
      channel: 'written',
    })
    const missing = resolveIntelligibility({
      registry,
      actorId: 'actor:analyst',
      languageId: 'lang:fr',
      channel: 'spoken',
    })

    expect(secondarySpoken.kind).toBe('partial')
    expect(secondaryWritten.kind).toBe('none')
    expect(missing.kind).toBe('unknown_language')
  })

  it('is deterministic for identical inputs', () => {
    let registry = createEmptyLanguageLiteracyRegistry()
    registry = upsertActorLanguage(registry, {
      actorId: 'actor:stable',
      primary: {
        languageId: 'lang:en',
        spoken: 'fluent',
        reading: 'fluent',
        writing: 'fluent',
      },
    })
    const first = resolveIntelligibility({
      registry,
      actorId: 'actor:stable',
      languageId: 'lang:en',
      channel: 'spoken',
    })
    const second = resolveIntelligibility({
      registry,
      actorId: 'actor:stable',
      languageId: 'lang:en',
      channel: 'spoken',
    })
    expect(first).toEqual(second)
    expect(JSON.stringify(first)).toBe(JSON.stringify(second))
  })

  it('sanitizes malformed input to empty', () => {
    expect(sanitizeLanguageLiteracyRegistry(null).actors).toEqual({})
    expect(sanitizeLanguageLiteracyRegistry({ schemaVersion: 'bad' }).actors).toEqual({})
  })
})
