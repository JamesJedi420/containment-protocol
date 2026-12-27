import { describe, expect, it } from 'vitest'
import { parseRunExport } from '../../app/store/runTransfer'
import { loadGameSave, serializeGameSave } from '../../app/store/saveSystem'
import { ABUSIVE_SURVEILLANCE_ISOLATION_PROTOCOL_FIXTURE as protocol } from '../../domain/coerciveContainedPersonProtocolRegistry'
import { COGNITIVE_HAZARD_MEMETIC_ESCALATION_FIXTURE as exposure } from '../../domain/cognitiveHazardEngine'
import {
  INTEGRATED_HEALTH_BUNDLE_SURVEILLANCE_TENSION_FIXTURE as bundle,
  INTEGRATED_HEALTH_BUNDLE_WITH_FIELD_LINKS_FIXTURE as linked,
} from '../../domain/containedPersonIntegratedHealthBundleRegistry'
import { DISCLOSURE_PROGRESSION_FIXTURE as disclosure } from '../../domain/publicDisclosureStateRegistry'
import { createDeterministicReportNote } from '../../domain/reportNotes'
import { COERCIVE_RESTRAINT_LEDGER_FIXTURE as debt } from '../../domain/welfareDebtAccountingRegistry'
import { advanceWeek } from '../../domain/sim/advanceWeek'
import {
  createMaintenanceCampaignFixture,
  createSupportShortfallCampaignFixture,
  exportSupportCampaignFixture,
} from '../../test/helpers/supportCampaignFixtures'
import { getWeeklySupportCoverage } from './weeklySupportCoverageView'

function closeWeek(support = 1) {
  const game = createSupportShortfallCampaignFixture()
  game.agency!.supportAvailable = support
  return advanceWeek(game)
}

function recordedShortage() {
  const game = closeWeek()
  const event = game.events.find((entry) => entry.type === 'support.shortfall')!
  const report = game.reports.at(-1)!
  const note = report.notes.find((entry) => entry.type === 'support.shortfall')!
  return { game, report, event, note }
}

const unavailable = { incomplete: true, count: 0, titles: [] }

function maintenanceClose() {
  const payload = exportSupportCampaignFixture(createMaintenanceCampaignFixture())
  const initial = loadGameSave(serializeGameSave(parseRunExport(payload)))
  const game = advanceWeek(initial)
  const report = game.reports.at(-1)!
  const marker = game.events.find((event) => event.type === 'intel.report_generated')!
  return { game, report, marker }
}

const quiet = { incomplete: false, count: 0, titles: [] }

function disclosureClose(maintenance: boolean) {
  const source = maintenance
    ? createMaintenanceCampaignFixture()
    : createSupportShortfallCampaignFixture()
  source.publicDisclosureRecords = { [disclosure.id]: disclosure }
  const initial = loadGameSave(
    serializeGameSave(parseRunExport(exportSupportCampaignFixture(source)))
  )
  if (maintenance) {
    // Same unqueued input as advanceWeek.patternSourceSeries.integration.test.ts.
    const id = 'pattern-series:advance-week-unqueued'
    initial.patternSourceSeriesRecords = {
      [id]: {
        id,
        slug: 'advance-week-unqueued',
        title: 'Advance week unqueued intake record',
        sourceFamily: 'meta_hub',
        publicationOrder: '2025-06-01',
        processingStatus: 'unqueued',
        readinessScore: 0.45,
      },
    }
    initial.cognitiveHazardExposureRecords = { [exposure.id]: exposure }
    initial.coerciveContainedPersonProtocolRecords = { [protocol.id]: protocol }
    initial.containedPersonIntegratedHealthBundles = {
      [bundle.subjectRef]: bundle,
      [linked.id]: linked,
    }
    initial.welfareDebtAccountingRecords = { [debt.id]: debt }
  }
  const game = advanceWeek(initial)
  const notes = game.reports.at(-1)!.notes
  const marker = game.events.find((event) => event.type === 'intel.report_generated')!
  return { game, notes, marker }
}

describe('Support coverage across post-marker producers', () => {
  it('keeps the recorded shortage when trust is appended without any review', () => {
    const { game, notes, marker } = disclosureClose(false)
    expect(notes.slice(marker.payload.noteCount).map((note) => note.type)).toEqual([
      'public_disclosure.trust_outcome',
    ])
    const shortage = game.events.find((event) => event.type === 'support.shortfall')!
    const expected = { incomplete: false, count: 1, titles: [shortage.payload.caseTitle] }
    expect(getWeeklySupportCoverage(game)).toEqual(expected)
    expect(getWeeklySupportCoverage(loadGameSave(serializeGameSave(game)))).toEqual(expected)
  })

  it('keeps quiet through mixed appends and the real payout/disclosure ID collision on reload', () => {
    const { game, notes, marker } = disclosureClose(true)
    expect(
      notes.slice(marker.payload.noteCount - 2, marker.payload.noteCount).map((note) => note.type)
    ).toEqual(['pattern_source_series.weekly_transition', 'agency.status_upkeep_display'])
    expect(notes.slice(marker.payload.noteCount).map((note) => note.type)).toEqual([
      'coercive_protocol.integrated_health_reconciliation',
      'cognitive_hazard.simulation_trigger',
      'welfare_debt.accounting_cross_link',
      'welfare_debt.accounting_cross_link',
      'post_incident_review.follow_on',
      'post_incident_review.closeout_reward_payout',
      'public_disclosure.trust_outcome',
      'public_disclosure.segment_trust_divergence',
    ])
    expect(notes[marker.payload.noteCount - 2].metadata?.transitionKinds).toEqual([
      'processing_status_advanced',
      'readiness_score_changed',
    ])
    expect(notes[marker.payload.noteCount + 1].metadata?.activeTriggerChannels).toEqual([
      'direct_perception',
      'reference_description',
    ])
    const payout = notes.at(-3)!
    expect(notes.at(-2)!.id).toBe(payout.id)
    expect(getWeeklySupportCoverage(game)).toEqual(quiet)
    const restored = loadGameSave(serializeGameSave(game))
    expect(restored.reports.at(-1)!.notes.at(-2)!.id).toBe(`${payout.id}-dup-${notes.length - 1}`)
    expect(getWeeklySupportCoverage(restored)).toEqual(quiet)
  })

  it.each([
    [-2, 'transitionKinds', []],
    [-2, 'transitionKinds', ['unknown']],
    [-2, 'transitionKinds', ['processing_status_advanced', 'processing_status_advanced']],
    [-2, 'transitionKinds', ['readiness_score_changed', 'processing_status_advanced']],
    [1, 'activeTriggerChannels', []],
    [1, 'activeTriggerChannels', ['unknown']],
    [1, 'activeTriggerChannels', ['direct_perception', 'direct_perception']],
    [1, 'activeTriggerChannels', ['reference_description', 'direct_perception']],
  ] as const)('rejects append %i with %s = %j through reload', (offset, key, value) => {
    const { game, notes, marker } = disclosureClose(true)
    const index = marker.payload.noteCount + offset
    notes[index].metadata![key] = value
    expect(getWeeklySupportCoverage(game)).toEqual(unavailable)
    const restored = loadGameSave(serializeGameSave(game))
    expect(restored.reports.at(-1)!.notes[index].metadata?.[key]).toEqual(
      value.length === 0 ? undefined : value
    )
    expect(getWeeklySupportCoverage(restored)).toEqual(unavailable)
  })

  it.each([
    [-2, 'recordId', ''],
    [0, 'linkedProtocolCount', 0],
    [1, 'triggerKinds', ['unknown']],
    [2, 'debtRef', ''],
    [4, 'followOnKind', 'unknown'],
    [5, 'payoutKinds', ['unknown']],
    [6, 'activeCampaignCount', 0],
    [6, 'week', 1],
    [6, 'dominantAwarenessLevel', 'secrecy_intact'],
    [6, 'cooperationBand', 'invented'],
    [7, 'activeCampaignCount', 2],
    [7, 'hasDivergence', false],
  ] as const)('rejects malformed append %i field %s on both counts', (index, key, value) => {
    const { game, notes, marker } = disclosureClose(true)
    notes[marker.payload.noteCount + index].metadata![key] = value
    expect(getWeeklySupportCoverage(game)).toEqual(unavailable)
    expect(getWeeklySupportCoverage(loadGameSave(serializeGameSave(game)))).toEqual(unavailable)
  })

  it.each([
    'unrelated id',
    'duplicate source',
    'wrong order',
    'unexpected note',
    'missing aggregate',
  ])('withholds quiet for %s even after recount', (failure) => {
    const { game, notes, marker } = disclosureClose(true)
    const start = marker.payload.noteCount
    switch (failure) {
      case 'unrelated id':
        notes.at(-2)!.id = notes[start].id
        break
      case 'duplicate source':
        notes[start + 3].metadata!.debtRef = notes[start + 2].metadata!.debtRef
        break
      case 'wrong order':
        notes.splice(start, 2, notes[start + 1], notes[start])
        break
      case 'unexpected note':
        notes.at(-1)!.type = 'market.shifted'
        break
      case 'missing aggregate':
        notes.splice(-2, 1)
        break
    }
    expect(getWeeklySupportCoverage(game)).toEqual(unavailable)
    expect(getWeeklySupportCoverage(loadGameSave(serializeGameSave(game)))).toEqual(unavailable)
  })
})

describe('Operational support during a maintenance week', () => {
  it('recognizes the complete upkeep boundary and the reconciled count after reload', () => {
    const { game, report, marker } = maintenanceClose()
    const count = marker.payload.noteCount
    expect(report.notes[count - 1].type).toBe('agency.status_upkeep_display')
    expect(report.notes.slice(count).map((note) => note.type)).toEqual([
      'post_incident_review.follow_on',
      'post_incident_review.closeout_reward_payout',
    ])
    expect(game.events.some((event) => event.type === 'support.shortfall')).toBe(false)
    expect(getWeeklySupportCoverage(game)).toEqual(quiet)

    const loaded = loadGameSave(serializeGameSave(game))
    const restored = loaded.events.find((event) => event.type === 'intel.report_generated')!
    expect(restored.payload.noteCount).toBe(report.notes.length)
    expect(getWeeklySupportCoverage(loaded)).toEqual(quiet)
  })

  it.each([
    { kinds: ['unknown'], valid: false },
    { kinds: ['funding_credit', 'unknown'], valid: false },
    { kinds: ['training_credit', 'funding_credit'], valid: false },
    { kinds: ['funding_credit', 'funding_credit'], valid: false },
    { kinds: ['funding_credit'], valid: true },
    { kinds: ['training_credit'], valid: true },
    { kinds: ['funding_credit', 'training_credit'], valid: true },
  ])('checks payout sequence $kinds before and after reconciliation', ({ kinds, valid }) => {
    const { game, report, marker } = maintenanceClose()
    const payout = report.notes[marker.payload.noteCount + 1]
    expect(payout.type).toBe('post_incident_review.closeout_reward_payout')
    payout.metadata!.payoutKinds = kinds
    const expected = valid ? quiet : unavailable
    expect(getWeeklySupportCoverage(game)).toEqual(expected)
    const loaded = loadGameSave(serializeGameSave(game))
    expect(loaded.reports.at(-1)!.notes.at(-1)!.metadata?.payoutKinds).toEqual(kinds)
    expect(getWeeklySupportCoverage(loaded)).toEqual(expected)
  })

  it.each([
    ['training_ref', 'follow_on:training-ref:threat-assessment', true],
    ['recommendation_stub', 'follow_on:recommendation-stub:near-catastrophe-case-002', true],
    ['recommendation_stub', 'follow_on:training-ref:threat-assessment', false],
    ['training_ref', 'follow_on:recommendation-stub:near-catastrophe-case-002', false],
    ['training_ref', 'follow_on:training-ref:', false],
    ['recommendation_stub', 'unrecognized', false],
    ['unknown', 'follow_on:training-ref:threat-assessment', false],
  ] as const)('checks %s against %s through reload', (kind, token, valid) => {
    const { game, report, marker } = maintenanceClose()
    const followOn = report.notes[marker.payload.noteCount]
    expect(followOn.type).toBe('post_incident_review.follow_on')
    followOn.metadata!.followOnKind = kind
    followOn.metadata!.followOnToken = token
    const expected = valid ? quiet : unavailable
    expect(getWeeklySupportCoverage(game)).toEqual(expected)
    const loaded = loadGameSave(serializeGameSave(game))
    expect(loaded.reports.at(-1)!.notes.at(-2)!.metadata).toMatchObject({
      followOnKind: kind,
      followOnToken: token,
    })
    expect(getWeeklySupportCoverage(loaded)).toEqual(expected)
  })

  it('rejects a payout with an unknown reward branch on both marker counts', () => {
    const { game, report } = maintenanceClose()
    report.notes.at(-1)!.metadata!.rewardBranch = 'unknown'
    expect(getWeeklySupportCoverage(game)).toEqual(unavailable)
    expect(getWeeklySupportCoverage(loadGameSave(serializeGameSave(game)))).toEqual(unavailable)
  })

  it.each([-1, 1, 3, 0.5])('rejects a marker count offset by %s', (offset) => {
    const { game, marker } = maintenanceClose()
    game.events[game.events.indexOf(marker)] = {
      ...marker,
      payload: { ...marker.payload, noteCount: marker.payload.noteCount + offset },
    }
    expect(getWeeklySupportCoverage(game)).toEqual(unavailable)
  })

  it('withholds quiet when the marker is duplicated or the review evidence is malformed', () => {
    const { game, marker, report } = maintenanceClose()
    game.events.push({ ...marker, id: 'other-close' })
    expect(getWeeklySupportCoverage(game)).toEqual(unavailable)
    game.events.pop()
    const review = report.notes[marker.payload.noteCount]
    review.metadata!.week = report.week
    expect(getWeeklySupportCoverage(game)).toEqual(unavailable)
    review.metadata!.week = game.week
    review.type = 'support.shortfall'
    expect(getWeeklySupportCoverage(game)).toEqual(unavailable)
    review.type = undefined
    expect(getWeeklySupportCoverage(game)).toEqual(unavailable)
  })

  it('requires the referenced snapshots even when there is no shortage event', () => {
    const { game, report } = maintenanceClose()
    const id = report.unresolvedTriggers[0]
    expect(report.caseSnapshots![id].caseId).toBe(id)
    delete report.caseSnapshots![id]
    expect(getWeeklySupportCoverage(game)).toEqual(unavailable)
    report.caseSnapshots = undefined
    expect(getWeeklySupportCoverage(game)).toEqual(unavailable)
  })
})

describe('Latest Report operational support', () => {
  it('preserves the actual uncovered operation after reload and ignores current capacity', () => {
    const { game, report, event } = recordedShortage()
    const { caseId, caseTitle } = event.payload
    expect(report.partialCases).toContain(caseId)
    const expected = { incomplete: false, count: 1, titles: [caseTitle] }
    expect(getWeeklySupportCoverage(game)).toEqual(expected)
    const loaded = loadGameSave(serializeGameSave(game))
    loaded.agency!.supportAvailable = 9
    expect(getWeeklySupportCoverage(loaded)).toEqual(expected)
  })

  it.each([1, 2])(
    'rejects matching records with %s full support units through reload',
    (remainingSupport) => {
      const { game, event, note } = recordedShortage()
      game.events[game.events.indexOf(event)] = {
        ...event,
        payload: { ...event.payload, remainingSupport },
      }
      note.metadata!.remainingSupport = remainingSupport
      expect(getWeeklySupportCoverage(game)).toEqual(unavailable)
      const loaded = loadGameSave(serializeGameSave(game))
      expect(
        loaded.events.find((entry) => entry.type === 'support.shortfall')?.payload.remainingSupport
      ).toBe(remainingSupport)
      expect(
        loaded.reports.at(-1)!.notes.find((entry) => entry.type === 'support.shortfall')?.metadata
          ?.remainingSupport
      ).toBe(remainingSupport)
      expect(getWeeklySupportCoverage(loaded)).toEqual(unavailable)
    }
  )

  it('keeps a valid operation when a different case claims a shortage with a full unit', () => {
    const game = closeWeek(0)
    const [disputed, valid] = game.events.filter((entry) => entry.type === 'support.shortfall')
    const note = game.reports
      .at(-1)!
      .notes.find(
        (entry) =>
          entry.type === 'support.shortfall' && entry.metadata?.caseId === disputed.payload.caseId
      )!
    game.events[game.events.indexOf(disputed)] = {
      ...disputed,
      payload: { ...disputed.payload, remainingSupport: 1 },
    }
    note.metadata!.remainingSupport = 1
    const expected = { incomplete: true, count: 1, titles: [valid.payload.caseTitle] }
    expect(getWeeklySupportCoverage(game)).toEqual(expected)
    expect(getWeeklySupportCoverage(loadGameSave(serializeGameSave(game)))).toEqual(expected)
  })

  it('accepts a fractional remainder only while the event and note still agree', () => {
    const game = closeWeek(1.5)
    const event = game.events.find((entry) => entry.type === 'support.shortfall')!
    expect(event.payload.remainingSupport).toBe(0.5)
    expect(getWeeklySupportCoverage(game)).toEqual({
      incomplete: false,
      count: 1,
      titles: [event.payload.caseTitle],
    })
    // The loader truncates the event remainder but preserves the note's decimal.
    const loaded = loadGameSave(serializeGameSave(game))
    expect(
      loaded.events.find((entry) => entry.type === 'support.shortfall')?.payload.remainingSupport
    ).toBe(0)
    expect(getWeeklySupportCoverage(loaded)).toEqual(unavailable)
  })

  it('distinguishes adequately supported operations from missing history', () => {
    expect(getWeeklySupportCoverage(closeWeek(2))).toEqual({
      incomplete: false,
      count: 0,
      titles: [],
    })
    expect(getWeeklySupportCoverage(createSupportShortfallCampaignFixture())).toEqual(unavailable)
  })

  it('does not carry a shortage into the next report', () => {
    const next = advanceWeek(closeWeek())
    expect(getWeeklySupportCoverage(next).titles).toEqual([])
    next.events = next.events.filter(
      (event) => event.type !== 'intel.report_generated' || event.payload.week !== 1
    )
    expect(getWeeklySupportCoverage(next)).toEqual(unavailable)
  })

  it('rejects a record after close or without a matching close', () => {
    const { game, event } = recordedShortage()
    game.events = [...game.events.filter((entry) => entry !== event), event]
    expect(getWeeklySupportCoverage(game)).toEqual(unavailable)
    game.events = game.events.filter((entry) => entry.type !== 'intel.report_generated')
    expect(getWeeklySupportCoverage(game)).toEqual(unavailable)
  })

  it('withholds a disputed case but keeps the independent operation', () => {
    const game = closeWeek(0)
    const shortages = game.events.filter((entry) => entry.type === 'support.shortfall')
    expect(shortages).toHaveLength(2)
    game.events.push({ ...shortages[0], id: 'contradictory-copy' })
    expect(getWeeklySupportCoverage(game)).toEqual({
      incomplete: true,
      count: 1,
      titles: [shortages[1].payload.caseTitle],
    })
  })

  it('rejects duplicate provenance and missing or inconsistent evidence', () => {
    const { game, report, event, note } = recordedShortage()
    game.events.push(event)
    expect(getWeeklySupportCoverage(game)).toEqual(unavailable)
    game.events.pop()
    note.metadata!.caseTitle = 'Other case'
    expect(getWeeklySupportCoverage(game)).toEqual(unavailable)
    note.metadata!.caseTitle = event.payload.caseTitle
    report.caseSnapshots = undefined
    expect(getWeeklySupportCoverage(game)).toEqual(unavailable)
  })

  it('bounds the displayed cases while retaining the total in a constructed overflow', () => {
    const { game, event, report, note } = recordedShortage()
    const marker = game.events.find((entry) => entry.type === 'intel.report_generated')!
    const snapshot = report.caseSnapshots![event.payload.caseId]
    for (let index = 1; index <= 3; index++) {
      const caseId = `extra-${index}`
      const caseTitle = `Additional operation ${index}`
      report.caseSnapshots![caseId] = { ...snapshot, caseId, title: caseTitle }
      report.notes.splice(report.notes.indexOf(note) + index, 0, {
        ...note,
        id: caseId,
        metadata: { ...note.metadata, caseId, caseTitle },
      })
      game.events.splice(game.events.indexOf(marker), 0, {
        ...event,
        id: caseId,
        payload: { ...event.payload, caseId, caseTitle },
      })
    }
    // Constructed shortages belong before upkeep. Match its shifted producer position.
    const upkeep = report.notes.at(-1)!
    expect(upkeep.type).toBe('agency.status_upkeep_display')
    report.notes[report.notes.length - 1] = createDeterministicReportNote(
      upkeep.content,
      report.week,
      report.notes.length,
      undefined,
      upkeep.type,
      upkeep.metadata
    )
    game.events[game.events.indexOf(marker)] = {
      ...marker,
      payload: { ...marker.payload, noteCount: report.notes.length },
    }
    expect(getWeeklySupportCoverage(game)).toEqual({
      incomplete: false,
      count: 4,
      titles: [event.payload.caseTitle, 'Additional operation 1', 'Additional operation 2'],
    })
  })
})
