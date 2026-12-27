import { COGNITIVE_HAZARD_TRIGGER_CHANNELS } from '../../domain/cognitiveHazardEngine'
import { COGNITIVE_HAZARD_SIMULATION_TRIGGER_KINDS } from '../../domain/cognitiveHazardSimulationTriggers'
import type { OperationEvent } from '../../domain/events/types'
import type {
  GameState,
  ReportNote,
  ReportNoteMetadata,
  ReportNoteType,
  WeeklyReport,
} from '../../domain/models'
import type { PatternSourceSeriesWeeklyTransitionKind } from '../../domain/patternSourceSeriesSurfacing'
import { POST_INCIDENT_CLOSEOUT_REWARD_BRANCHES } from '../../domain/postIncidentReviewCloseoutRewardBranch'
import { parseFollowOnRecommendationStubToken } from '../../domain/postIncidentReviewFollowOnRecommendationRegistry'
import { parseFollowOnTrainingRefToken } from '../../domain/postIncidentReviewFollowOnTrainingEnqueue'
import { AWARENESS_LEVELS } from '../../domain/publicDisclosureStateRegistry'
import { buildReportNoteTimestamp, createDeterministicReportNote } from '../../domain/reportNotes'

function uniqueRecord(events: GameState['events'], id: string) {
  return (
    typeof id === 'string' &&
    Boolean(id.trim()) &&
    events.filter((event) => event.id === id).length === 1
  )
}

function closeIndex(events: GameState['events'], week: number) {
  const matches = events.filter(
    (event) => event.type === 'intel.report_generated' && event.payload.week === week
  )
  const marker = matches[0]
  if (
    matches.length !== 1 ||
    marker?.sourceSystem !== 'intel' ||
    !uniqueRecord(events, marker.id)
  ) {
    return -1
  }
  return events.indexOf(marker)
}

function matchesReport(report: WeeklyReport, event: OperationEvent<'support.shortfall'>) {
  const { caseId, caseTitle, remainingSupport } = event.payload
  if (typeof caseId !== 'string' || typeof caseTitle !== 'string') return false
  const snapshot = report.caseSnapshots?.[caseId]
  const notes = report.notes.filter(
    (note) => note.type === 'support.shortfall' && note.metadata?.caseId === caseId
  )
  return (
    Boolean(caseId.trim() && caseTitle.trim()) &&
    snapshot?.caseId === caseId &&
    snapshot.title === caseTitle &&
    notes.length === 1 &&
    notes[0]?.metadata?.caseTitle === caseTitle &&
    // advanceWeek consumes a full unit whenever one is available.
    Number.isFinite(remainingSupport) &&
    remainingSupport >= 0 &&
    remainingSupport < 1 &&
    notes[0].metadata.remainingSupport === remainingSupport
  )
}

function hasText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isReviewNote(note: ReportNote) {
  return (
    note.type === 'post_incident_review.follow_on' ||
    note.type === 'post_incident_review.closeout_reward_payout'
  )
}

function matchesFollowOn(kind: unknown, token: unknown) {
  if (!hasText(token)) return false
  if (kind === 'training_ref') return parseFollowOnTrainingRefToken(token) !== undefined
  return kind === 'recommendation_stub' && parseFollowOnRecommendationStubToken(token) !== undefined
}

function hasRecordedPayoutKinds(kinds: unknown) {
  // The payout producer filters its ordered pair, so neither duplicates nor reversal are valid.
  if (!Array.isArray(kinds)) return false
  if (kinds.length === 1) return kinds[0] === 'funding_credit' || kinds[0] === 'training_credit'
  return kinds.length === 2 && kinds[0] === 'funding_credit' && kinds[1] === 'training_credit'
}

function hasReviewEvidence(note: ReportNote, week: number) {
  const meta = note.metadata
  if (meta?.week !== week + 1 || !hasText(meta.reviewRef) || !hasText(meta.reviewLabel)) {
    return false
  }
  if (note.type === 'post_incident_review.follow_on') {
    return matchesFollowOn(meta.followOnKind, meta.followOnToken)
  }
  return (
    note.type === 'post_incident_review.closeout_reward_payout' &&
    POST_INCIDENT_CLOSEOUT_REWARD_BRANCHES.some((branch) => branch === meta.rewardBranch) &&
    hasRecordedPayoutKinds(meta.payoutKinds)
  )
}

function isCount(value: unknown, minimum = 0): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= minimum
}

function labels(value: unknown, allowed?: readonly string[]) {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((item) => hasText(item) && (!allowed || allowed.includes(item)))
  )
}

const patternTransitionKinds: readonly PatternSourceSeriesWeeklyTransitionKind[] = [
  'processing_status_advanced',
  'readiness_score_changed',
]

// Both producers emit strictly increasing lists. Checking adjacent values also rejects duplicates.
function hasOrderedLabels(value: unknown, allowed: readonly string[]) {
  if (!Array.isArray(value) || value.length === 0) return false
  let previous: string | undefined
  for (const item of value) {
    if (!hasText(item) || !allowed.includes(item)) return false
    if (previous !== undefined && previous.localeCompare(item) >= 0) return false
    previous = item
  }
  return true
}

function trustOutcome(meta: ReportNoteMetadata) {
  return (
    isCount(meta.activeCampaignCount, 1) &&
    AWARENESS_LEVELS.some(
      (level) => level !== 'secrecy_intact' && level === meta.dominantAwarenessLevel
    ) &&
    [null, 'low', 'moderate', 'high'].some((band) => band === meta.aggregateRegionalTrustBand) &&
    ['aligned', 'watchful', 'opposed'].some((band) => band === meta.cooperationBand)
  )
}

function cognitiveTrigger(meta: ReportNoteMetadata) {
  return (
    hasText(meta.subjectRef) &&
    isCount(meta.linkedRecordCount, 1) &&
    ['stable', 'elevated', 'critical'].some((band) => band === meta.exposureReviewBand) &&
    labels(meta.triggerKinds, COGNITIVE_HAZARD_SIMULATION_TRIGGER_KINDS) &&
    hasOrderedLabels(meta.activeTriggerChannels, COGNITIVE_HAZARD_TRIGGER_CHANNELS) &&
    labels(meta.structuredReasons)
  )
}

function transition(meta: ReportNoteMetadata) {
  return labels(meta.transitionKinds) && meta.recordId
}

function intakeLink(meta: ReportNoteMetadata) {
  return isCount(meta.linkedReportCount, 1) && labels(meta.structuredReasons) && meta.topicRef
}

const interferenceKinds = [
  'funding_theft',
  'research_rollback',
  'panic_amplification',
  'infrastructure_compromise',
  'covert_cell_growth',
]

// In advanceWeek order. Each producer supplies the recorded week offset and
// an identity within its own group. No live campaign state is substituted.
type AppendRule = [ReportNoteType, 0 | 1, (meta: ReportNoteMetadata) => unknown]
const appends: AppendRule[] = [
  [
    'information_intake.verification',
    0,
    (m) =>
      hasText(m.reportId) &&
      (m.eventKind === 'corroboration' || m.eventKind === 'contradiction') &&
      `${m.reportId}/${m.eventKind}`,
  ],
  [
    'pattern_source_series.weekly_transition',
    1,
    (m) => hasOrderedLabels(m.transitionKinds, patternTransitionKinds) && m.recordId,
  ],
  [
    'contribution_release.modifiable_data_pack_governance',
    1,
    (m) => hasText(m.outcome) && m.packId,
  ],
  [
    'contribution_release.modifiable_data_pack_publish_enqueue',
    1,
    (m) => hasText(m.outcome) && m.packId,
  ],
  ['contribution_release.publish_queue_execution', 1, (m) => hasText(m.outcome) && m.recordId],
  ['entity_welfare_reclassification.weekly_transition', 1, transition],
  ['affiliation_person_status.weekly_progression', 1, transition],
  ['visual_trigger_hazard.weekly_transition', 1, transition],
  [
    'spe956_participatory_channel.weekly_transition',
    1,
    (m) => hasText(m.channelKind) && hasText(transition(m)) && `${m.channelKind}/${m.recordId}`,
  ],
  [
    'spe947_evaluator.weekly_transition',
    1,
    (m) => hasText(m.entityKind) && hasText(transition(m)) && `${m.entityKind}/${m.recordId}`,
  ],
  [
    'information_intake.naming_hazard_cross_link',
    1,
    (m) => isCount(m.linkedDescriptorCount, 1) && intakeLink(m),
  ],
  [
    'information_intake.extranormal_cross_link',
    1,
    (m) => isCount(m.linkedEventCount, 1) && intakeLink(m),
  ],
  [
    'information_intake.minor_anomaly_cross_link',
    1,
    (m) => isCount(m.linkedItemCount, 1) && intakeLink(m),
  ],
  [
    'information_intake.unexplained_location_cross_link',
    1,
    (m) => isCount(m.linkedLocationCount, 1) && intakeLink(m),
  ],
  ['agency.cross_jurisdiction_coordination', 1, (m) => hasText(m.intakeReportId) && m.packetId],
  [
    'agency.hidden_cell_interference',
    0,
    (m) => interferenceKinds.some((kind) => kind === m.kind) && m.kind,
  ],
  [
    'agency.status_upkeep_display',
    0,
    (m) => (m.band === 'maintained' || m.band === 'underfunded') && 'upkeep',
  ],
  [
    'coercive_protocol.integrated_health_reconciliation',
    1,
    (m) =>
      isCount(m.linkedProtocolCount, 1) &&
      m.linkedBundleCount === 1 &&
      labels(m.structuredReasons) &&
      m.subjectRef,
  ],
  ['cognitive_hazard.simulation_trigger', 1, (m) => cognitiveTrigger(m) && m.subjectRef],
  [
    'welfare_debt.accounting_cross_link',
    1,
    (m) =>
      hasText(m.subjectRef) &&
      isCount(m.integratedHealthLinkCount) &&
      isCount(m.coerciveProtocolLinkCount) &&
      labels(m.crossLinkLabels) &&
      m.debtRef,
  ],
  ['post_incident_review.follow_on', 1, (m) => m.reviewRef],
  ['post_incident_review.closeout_reward_payout', 1, (m) => m.reviewRef],
  ['public_disclosure.trust_outcome', 1, (m) => trustOutcome(m) && 'aggregate'],
  [
    'public_disclosure.segment_trust_divergence',
    1,
    (m) => m.hasDivergence === true && isCount(m.visibleSegmentCount, 2) && 'segments',
  ],
]

function appendRank(note: ReportNote) {
  return appends.findIndex(([type]) => type === note.type)
}

function hasAppendEvidence(
  note: ReportNote,
  previous: ReportNote,
  rule: AppendRule,
  week: number,
  sources: Set<string>
) {
  const [type, offset, identity] = rule
  const meta = note.metadata
  if (meta?.week !== week + offset) return false
  const key = identity(meta)
  if (!hasText(key) || sources.has(key)) return false
  sources.add(key)
  if (isReviewNote(note)) return hasReviewEvidence(note, week)
  if (type === 'public_disclosure.segment_trust_divergence') {
    return (
      previous.type === 'public_disclosure.trust_outcome' &&
      previous.metadata?.activeCampaignCount === meta.activeCampaignCount
    )
  }
  if (type === 'agency.hidden_cell_interference' && previous.type === type) {
    return (
      interferenceKinds.indexOf(key) >
      interferenceKinds.findIndex((kind) => kind === previous.metadata?.kind)
    )
  }
  return true
}

// Payouts count the follow-ons twice in sequenceStart (advanceWeek). This can
// give a later disclosure the same ID. Loading suffixes the later ID with -dup-N.
function hasAppendId(
  note: ReportNote,
  index: number,
  followOns: number,
  clock: number | undefined,
  ids: Map<string, ReportNote['type']>
) {
  const payout = note.type === 'post_incident_review.closeout_reward_payout'
  const sequence = index + 1 + (payout ? followOns : 0)
  const { id } = createDeterministicReportNote(
    note.content,
    Number(note.metadata?.week),
    sequence,
    clock
  )
  if (!ids.has(id)) return note.id === id
  return (
    ids.get(id) === 'post_incident_review.closeout_reward_payout' &&
    (note.type === 'public_disclosure.trust_outcome' ||
      note.type === 'public_disclosure.segment_trust_divergence') &&
    (note.id === id || note.id === `${id}-dup-${index + 1}`)
  )
}

function validAppends(notes: ReportNote[], week: number, start: number) {
  const ids = new Map(notes.slice(0, start).map((note) => [note.id, note.type]))
  if (ids.size !== start) return false
  // The loader may normalize timestamps to the closed week. The first reflected
  // ID retains sequence zero and the original clock, including an explicit override.
  const base = Number(/^note-(-?\d+)-0$/.exec(notes[0].id)?.[1])
  const clock =
    base === buildReportNoteTimestamp(week, 0) || !Number.isSafeInteger(base) ? undefined : base
  const sources = new Set<string>()
  let rank = -1
  let followOns = 0
  for (let i = start; i < notes.length; i++) {
    const note = notes[i]
    const next = appendRank(note)
    if (next < 0 || next < rank) return false
    if (next !== rank) sources.clear()
    rank = next
    if (!hasAppendEvidence(note, notes[i - 1], appends[rank], week, sources)) return false
    if (!hasAppendId(note, i, followOns, clock, ids)) return false
    ids.set(note.id, note.type)
    if (note.type === 'post_incident_review.follow_on') followOns++
  }
  return true
}

function hasCompleteNotes({ notes, week }: WeeklyReport, count: number) {
  if (
    !Array.isArray(notes) ||
    notes.some((note) => !note?.type || !hasText(note.id) || !hasText(note.content))
  )
    return false
  if (!Number.isSafeInteger(count) || count < 1 || count > notes.length) return false
  const start = notes.findIndex((note) => appendRank(note) >= 0)
  if (start < 0)
    return count === notes.length && new Set(notes.map((note) => note.id)).size === notes.length
  if (start === 0 || !validAppends(notes, week, start)) return false
  // Upkeep rewrites the initial marker. Maintenance and hydration recount all notes.
  if (count === notes.length) return true
  if (notes.some((note) => note.metadata?.source === 'facility_maintenance')) return false
  const upkeep = notes.findIndex((note) => note.type === 'agency.status_upkeep_display')
  return count === (upkeep < 0 ? start : upkeep + 1)
}

function hasQuietSnapshots(report: WeeklyReport) {
  const snapshots = report.caseSnapshots
  if (!snapshots || !Object.keys(snapshots).length) return false
  const groups = [
    report.progressedCases,
    report.resolvedCases,
    report.failedCases,
    report.partialCases,
    report.unresolvedTriggers,
    report.newCases,
    report.spawnedCases,
  ]
  if (!groups.every(Array.isArray)) return false
  return (
    groups.flat().every((id) => hasText(id) && snapshots[id]?.caseId === id) &&
    Object.entries(snapshots).every(
      ([id, snapshot]) => hasText(id) && snapshot?.caseId === id && hasText(snapshot.title)
    )
  )
}

// Only attribute coverage to recorded shortages. Outcomes and forecasts have separate evidence.
export function getWeeklySupportCoverage(game: GameState) {
  const unavailable = { titles: [], count: 0, incomplete: true }
  const report = game.reports.at(-1)
  if (!report || report.week !== game.week - 1 || report.week < 1) return unavailable
  const { week } = report
  if (game.reports.filter((entry) => entry.week === week).length !== 1) return unavailable

  const end = closeIndex(game.events, week)
  const start = week === 1 ? -1 : closeIndex(game.events, week - 1)
  const marker = game.events[end]
  if (
    (week > 1 && start < 0) ||
    start >= end ||
    marker?.type !== 'intel.report_generated' ||
    !hasCompleteNotes(report, marker.payload.noteCount)
  )
    return unavailable

  const records = game.events.filter(
    (event, index): event is OperationEvent<'support.shortfall'> =>
      event.type === 'support.shortfall' &&
      (event.payload.week === week || (index > start && index < end))
  )
  const confirmed = records.filter((event) => {
    const index = game.events.indexOf(event)
    return (
      index > start &&
      index < end &&
      event.sourceSystem === 'system' &&
      event.payload.week === week &&
      uniqueRecord(game.events, event.id) &&
      records.filter((other) => other.payload.caseId === event.payload.caseId).length === 1 &&
      matchesReport(report, event)
    )
  })
  const noteCount = report.notes.filter((note) => note.type === 'support.shortfall').length
  return {
    titles: confirmed.slice(0, 3).map((event) => event.payload.caseTitle),
    count: confirmed.length,
    incomplete:
      confirmed.length !== records.length ||
      confirmed.length !== noteCount ||
      (records.length === 0 && !hasQuietSnapshots(report)),
  }
}
