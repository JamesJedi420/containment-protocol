import type { OperationEvent } from '../../domain/events/types'
import type { GameState, ReportNote, WeeklyReport } from '../../domain/models'
import { POST_INCIDENT_CLOSEOUT_REWARD_BRANCHES } from '../../domain/postIncidentReviewCloseoutRewardBranch'
import { parseFollowOnRecommendationStubToken } from '../../domain/postIncidentReviewFollowOnRecommendationRegistry'
import { parseFollowOnTrainingRefToken } from '../../domain/postIncidentReviewFollowOnTrainingEnqueue'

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

function hasCompleteNotes({ notes, week }: WeeklyReport, count: number) {
  if (
    !Array.isArray(notes) ||
    notes.some((note) => !note?.type || !hasText(note.id) || !hasText(note.content))
  )
    return false
  if (!Number.isSafeInteger(count) || count < 1 || count > notes.length) return false
  if (new Set(notes.map((note) => note.id)).size !== notes.length) return false

  // advanceWeek counts through status upkeep before appending next-week review notes.
  // Hydration can instead reconcile the marker to the final list length.
  const firstReview = notes.findIndex(isReviewNote)
  if (firstReview < 0) return count === notes.length
  const reviews = notes.filter(isReviewNote)
  if (!reviews.every((note) => hasReviewEvidence(note, week))) return false
  const sources = new Set(reviews.map((note) => `${note.type}/${note.metadata?.reviewRef}`))
  if (sources.size !== reviews.length) return false
  if (count === notes.length) return true
  const upkeep = notes[count - 1]
  return (
    firstReview === count &&
    upkeep.type === 'agency.status_upkeep_display' &&
    upkeep.metadata?.week === week &&
    notes.slice(count).every(isReviewNote)
  )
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
