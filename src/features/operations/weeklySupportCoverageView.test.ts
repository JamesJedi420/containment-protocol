import { describe, expect, it } from 'vitest'
import { parseRunExport } from '../../app/store/runTransfer'
import { loadGameSave, serializeGameSave } from '../../app/store/saveSystem'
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
      report.notes.push({ ...note, id: caseId, metadata: { ...note.metadata, caseId, caseTitle } })
      game.events.splice(game.events.indexOf(marker), 0, {
        ...event,
        id: caseId,
        payload: { ...event.payload, caseId, caseTitle },
      })
    }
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
