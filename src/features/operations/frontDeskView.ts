import { selectAgencyEstablishmentFirstDossier } from '../../domain/agencyEstablishmentProjection'
import {
  getFrontDeskAuthoredState,
  type FrontDeskDirectorRouteId,
} from '../../domain/frontDeskAuthored'
import { APP_ROUTES } from '../../app/routes'
import { OVERDRIVE_RECOVERY_DEBT_DURATION } from '../../domain/agentFatigueChannels'
import {
  COMBAT_STIM_CAPACITY,
  isSafeEquipmentInstanceId,
  isEquipmentInstanceClaimedForRecovery,
} from '../../domain/equipmentInstance'
import { operationEventPayloadSchemas } from '../../domain/events/eventValidation'
import { buildShellStatusBarView, type ShellStatusSignalView } from '../shared/shellStatusBarView'
import { EXACT_POTENTIAL_TIERS } from '../../domain/agentPotential'
import {
  type Candidate,
  getCandidateFunnelStage,
  getCandidatePool,
  isCandidateScoutable,
} from '../../domain/recruitment'
import { buildAgencySummary } from '../../domain/agency'
import { buildAcademyOverview } from '../../domain/academy'
import { deriveOperationalStaffCapacity } from '../../domain/operationalStaffCapacity'
import { assessAttritionPressure } from '../../domain/agent/attrition'
import { buildCourierNetworkCapacityGapReport } from '../../domain/capabilityGap'
import type { CapabilityGapReport } from '../../domain/capabilityGap'
import type { AuthoredChoiceDefinition } from '../../domain/choiceSystem'
import { buildFactionStates } from '../../domain/factions'
import {
  assessFundingPressure,
  getCanonicalFundingState,
  getProcurementBacklog,
} from '../../domain/funding'
import { buildCampaignRulesSummary } from '../../domain/campaignLedger'
import { generateHubState } from '../../domain/hub/hubState'
import { EXPEDITION_RECOVERY_MODE_LABELS } from '../../data/expeditionRecoveryCopy'
import type {
  FatigueBand,
  GameState,
  OperationEvent,
  WeeklyReport,
  WeeklyReportCaseSnapshot,
} from '../../domain/models'
import { STATUS_LABELS } from '../../data/copy'
import { isOperationalMajorIncidentCase } from '../../domain/majorIncidentOperations'
import { getProcurementListings } from '../../domain/market'
import { isMissionTriageDispositionActive } from '../../domain/missionIntakeRouting'
import { clamp } from '../../domain/math'
import { getProductionRecipe } from '../../data/production'
import { hasInventoryCapacity, sanitizeInventoryQuantity } from '../../domain/inventoryQuantity'
import { isSafeProductionQueueId } from '../../domain/sim/production'
import { getTrainingProgram } from '../../data/training'
import { getLevelForXp } from '../../domain/progression'
import { buildDeployedRecoveryLegibilityForCase } from '../../domain/sim/expeditionRecoveryNode'
import { getReportFatigueBand } from '../../domain/sim/reportTeamStatus'
import { isTeamBlockedByTraining } from '../../domain/sim/training'
import { getTeamMemberIds } from '../../domain/teamSimulation'
import { starterTeamTemplates } from '../../domain/templates/starterRoster'
import {
  getDashboardMetrics,
  getFieldStatusViews,
  getGlobalStateMetrics,
  getLatestReportSummary,
} from '../shared/dashboardView'
import { buildEventFeedView } from '../shared/eventFeedView'
import {
  getContractDebriefView,
  getDeploymentReadinessReportView,
  getMissionRoutingReportView,
  getWeakestLinkOutcomeReportView,
  getWeeklyOperationsSummaryView,
  type WeakestLinkOutcomeReportItemView,
} from '../shared/operationsReportView'
import { getPublicDisclosureCampaignView } from './publicDisclosureCampaignView'
import { projectPublicDisclosureTrustOutcomeFromGame } from '../../domain/publicDisclosureTrustOutcomeProjection'
import { projectPublicDisclosureSegmentedTrustOutcomeFromGame } from '../../domain/publicDisclosureSegmentedTrustOutcomeProjection'
import { projectConcealmentPendingActivationAttention } from '../../domain/concealmentPendingActivationAttention'
import { projectInfiltrationPendingEncounterAttention } from '../../domain/infiltrationPendingEncounterAttention'
import { projectStrategicActionBudget } from '../../domain/strategicActionBudgetProjection'

export type FrontDeskNoticeTone = 'info' | 'warning' | 'danger' | 'success'
export type FrontDeskNoticeActionTarget =
  'report' | 'cases' | 'recruitment' | 'factions' | 'disclosure'

const MAX_QUEUE_DETAILS = 3
const MAX_RECENT_ITEMS = 3
const MAX_ATTENTION_ITEMS = 4
const MAX_TEAM_STATUS = 4
const MAX_PRESSURE_DETAILS = 4
const STARTER_TEAM_IDS = new Set(starterTeamTemplates.map(({ id }) => id))

export interface FrontDeskNoticeView {
  id: string
  title: string
  body: string
  tone: FrontDeskNoticeTone
  actionTarget?: FrontDeskNoticeActionTarget
  actionLabel?: string
  choices?: AuthoredChoiceDefinition[]
}

export interface FrontDeskBriefingView {
  directorMessage: string
  notices: FrontDeskNoticeView[]
  debug: {
    directorMessageRouteId?: string
    noticeRouteIds: string[]
    choiceIds: string[]
  }
}

export interface FrontDeskQuickLinkView {
  label: string
  href: string
  description: string
}

export interface FrontDeskStatCardView {
  label: string
  value: string
  href: string
  tone: FrontDeskNoticeTone | 'neutral'
}

export interface FrontDeskQueueCardView {
  id: 'recon' | 'training' | 'procurement' | 'blockers'
  title: string
  summary: string
  countLabel: string
  href: string
  actionLabel: string
  tone: FrontDeskNoticeTone | 'neutral'
  details: string[]
}

export interface FrontDeskRecentItemView {
  id: string
  title: string
  detail: string
  meta: string
  tone: FrontDeskNoticeTone
  href?: string
}

export interface FrontDeskAttentionItemView {
  id: string
  title: string
  summary: string
  tone: FrontDeskNoticeTone
  href?: string
}

export interface FrontDeskTeamStatusView {
  teamId: string
  teamName: string
  href: string
  statusLabel: string
  summary: string
  members: string[]
  tags: string[]
  assignedCaseHref?: string
  /** SPE-99: deployed recovery-mode legibility for in-progress field deployments. */
  recoverySummary?: string
}

export interface FrontDeskProcurementSnapshotView {
  summary: string
  details: string[]
  primaryHref: string
  secondaryHref: string
}

export interface FrontDeskStandingSummaryView {
  summary: string
  details: string[]
  links: FrontDeskQuickLinkView[]
}

interface FrontDeskStaffInjury {
  eventId: string
  agentName: string
  severity: string
  agentHref: string | null
}

export interface FrontDeskLatestReportView {
  week: number
  href: string
  score: number
  summary: string
  detail: string
  containment:
    | { status: 'incomplete' | 'quiet' }
    | { status: 'changed'; before: number; after: number; eventId: string }
  clearance:
    | { status: 'initial'; after: number }
    | { status: 'steady'; after: number }
    | { status: 'changed'; before: number; after: number; eventId: string }
    | null
  funding:
    | { status: 'incomplete' | 'unchanged' }
    | { status: 'changed'; before: number; after: number; eventId: string }
  fieldAgentHires: {
    historyAvailable: boolean
    hireCount: number
    hires: { eventId: string; agentName: string; agentHref: string }[]
  }
  instructorHires: {
    historyAvailable: boolean
    hireCount: number
    hires: { eventId: string; instructorName: string }[]
  }
  supportHires: {
    historyAvailable: boolean
    hireCount: number
    hires: { eventId: string; recordedName: string }[]
  }
  resignations: {
    historyAvailable: boolean
    count: number
    departures: { eventId: string; agentName: string }[]
  }
  stimRecovery: { eventId: string; agentName: string; agentHref: string; ticks: number }[]
  staffInjuries: {
    historyAvailable: boolean
    injuries: FrontDeskStaffInjury[]
    additionalInjuries: FrontDeskStaffInjury[]
    equipmentLosses: { eventId: string; name: string }[]
  }
  staffTraining: {
    historyAvailable: boolean
    completionCount: number
    completions: {
      eventId: string
      agentName: string
      trainingName: string
      advancement: string | null
      agentHref: string | null
    }[]
  }
  coachingAssignments: {
    historyAvailable: boolean
    instructorCount: number
    assignments: { eventId: string; instructorName: string; agentName: string }[]
  }
  teamFatigue: {
    historyAvailable: boolean
    affectedCount: number
    uncertainTeams: string[]
    teams: {
      id: string
      name: string
      band: FatigueBand
      average: number
      previousAverage: number | null
      currentHref: string | null
    }[]
  }
  relationships: {
    historyAvailable: boolean
    directionCount: number
    changes: {
      directionId: string
      label: string
      comparison: string
      cause: string
      eventId: string
    }[]
  }
  unresolvedCaseCount: number
  unresolvedCases: {
    id: string
    title: string
    status: string
    timing: string | null
    change: string
    href: string
    action: string
  }[]
}

/** SPE-31a: player-facing projection of the SPE-823a courier network capacity gap (presentation only). */
export interface FrontDeskCourierCapacityOpportunityView {
  id: 'courier-network-capacity-gap'
  title: string
  summary: string
  capacityLine: string
  gapKindLabel: string
  tone: FrontDeskNoticeTone
  mitigationLabels: string[]
  primaryHref: string
  primaryLinkLabel: string
  secondaryHref: string
  secondaryLinkLabel: string
  guidanceNote: string
}

/** SPE-31: deterministic hub opportunity derived from canonical procurement pressure only. */
export interface FrontDeskProcurementPressureOpportunityView {
  id: 'procurement-pressure'
  title: string
  summary: string
  severityLabel: string
  tone: FrontDeskNoticeTone
  details: string[]
  primaryHref: string
  primaryLinkLabel: string
  secondaryHref?: string
  secondaryLinkLabel?: string
}

/** SPE-31: deterministic hub opportunity derived from existing staffing/readiness pressure only. */
export interface FrontDeskStaffingReadinessOpportunityView {
  id: 'staffing-readiness-pressure'
  title: string
  summary: string
  tone: FrontDeskNoticeTone
  details: string[]
  href: string
  linkLabel: string
  secondaryHref?: string
  secondaryLinkLabel?: string
  deferredTriage?: { href: string; title: string }
}

/** SPE-31: deterministic hub opportunity lead from existing hub simulation state. */
export interface FrontDeskHubOpportunityLeadView {
  id: string
  title: string
  summary: string
  tone: FrontDeskNoticeTone
  factionId: string
  confidenceLabel: string
  statusLabel?: string
  statusDetail?: string
  misleading: boolean
  details: string[]
  primaryHref: string
  primaryLinkLabel: string
  secondaryHref: string
  secondaryLinkLabel: string
}

/** SPE-31: deterministic hub rumor lead from existing hub simulation state. */
export interface FrontDeskHubRumorLeadView {
  id: string
  title: string
  summary: string
  tone: FrontDeskNoticeTone
  confidenceLabel: string
  misleading: boolean
  filtered: boolean
  details: string[]
  primaryHref: string
  primaryLinkLabel: string
  secondaryHref: string
  secondaryLinkLabel: string
}

/** SPE-31: deterministic hub opportunity derived from strategic-turn support/action capacity. */
export interface FrontDeskStrategicActionBudgetOpportunityView {
  id: 'strategic-action-budget'
  title: string
  summary: string
  pressureLaneLabel: string
  budgetLine: string
  severityLabel: string
  tone: FrontDeskNoticeTone
  details: string[]
  primaryHref: string
  primaryLinkLabel: string
  secondaryHref: string
  secondaryLinkLabel: string
}

/** SPE-31: deterministic hub opportunity derived from existing case region tags and value-stream hints. */
export interface FrontDeskTagConflictValueStreamOpportunityView {
  id: 'tag-conflict-value-stream'
  title: string
  summary: string
  tone: FrontDeskNoticeTone
  conflictLabel: string
  valueStreamLabel: string
  details: string[]
  primaryHref: string
  primaryLinkLabel: string
  secondaryHref: string
  secondaryLinkLabel: string
}

/** SPE-1734: Bounded player-facing readout of the canonical campaign ledger. */
export interface FrontDeskCampaignRulesSummaryView {
  title: string
  headline: string
  lines: readonly string[]
  compatibilitySummary: string
  activeModuleLabels: readonly string[]
}

export interface FrontDeskHubView {
  weekLabel: string
  cycleLabel: string
  campaignSummary: string
  campaignDetailLines: string[]
  quickLinks: FrontDeskQuickLinkView[]
  statCards: FrontDeskStatCardView[]
  briefing: FrontDeskBriefingView
  activePressureSummary: string
  dominantPressureLabel: string
  activePressureDetails: string[]
  signals: ShellStatusSignalView[]
  queueCards: FrontDeskQueueCardView[]
  recentItems: FrontDeskRecentItemView[]
  recentOutcomes: WeakestLinkOutcomeReportItemView[]
  firstDossier: { title: string; summary: string; intelSummary: string; href: string } | null
  attentionItems: FrontDeskAttentionItemView[]
  teamStatus: FrontDeskTeamStatusView[]
  procurementSnapshot: FrontDeskProcurementSnapshotView
  standingSummary: FrontDeskStandingSummaryView
  latestReport: FrontDeskLatestReportView | null
  courierCapacityOpportunity: FrontDeskCourierCapacityOpportunityView | null
  procurementPressureOpportunity: FrontDeskProcurementPressureOpportunityView | null
  staffingReadinessOpportunity: FrontDeskStaffingReadinessOpportunityView | null
  strategicActionBudgetOpportunity: FrontDeskStrategicActionBudgetOpportunityView | null
  tagConflictValueStreamOpportunity: FrontDeskTagConflictValueStreamOpportunityView | null
  hubOpportunityLead: FrontDeskHubOpportunityLeadView | null
  hubRumorLead: FrontDeskHubRumorLeadView | null
  campaignRulesSummary: FrontDeskCampaignRulesSummaryView
}

function buildNoticePresentation(
  title: string,
  body: string,
  tone: FrontDeskNoticeTone,
  actionTarget?: FrontDeskNoticeActionTarget,
  actionLabel?: string
): Omit<FrontDeskNoticeView, 'id' | 'choices'> {
  return {
    title,
    body,
    tone,
    ...(actionTarget ? { actionTarget } : {}),
    ...(actionLabel ? { actionLabel } : {}),
  }
}

function buildReportNotice(title: string, body: string, actionLabel: string) {
  return buildNoticePresentation(title, body, 'info', 'report', actionLabel)
}

function buildCaseNotice(
  title: string,
  body: string,
  tone: FrontDeskNoticeTone,
  actionLabel: string
) {
  return buildNoticePresentation(title, body, tone, 'cases', actionLabel)
}

const DIRECTOR_MESSAGES: Record<FrontDeskDirectorRouteId, string> = {
  'hostile-faction-pressure':
    'Hostile external actors are actively probing this cycle. Keep counter-intel posture tight and avoid avoidable escalation.',
  'breach-posture-escalated':
    'Breach follow-up posture is escalating. Prioritize teams with stable recovery profiles and preserve surge capacity.',
  'critical-pressure':
    'Threat posture is elevated across active incidents. Prioritize rapid containment and keep reserve teams flexible.',
  'clean-resolution-week':
    'Containment tempo is holding. Maintain momentum, but do not overextend fatigued units.',
  'recent-failure-week':
    'Recent failures shifted confidence. Tighten assignment discipline and stabilize high-stage operations before expansion.',
  'routine-even-week':
    'Routine systems are stable this cycle. Keep recon, training, and fabrication queues synchronized.',
  'routine-odd-week':
    'Signals are mixed this week. Keep eyes on deadline risk and preserve mission-ready reserves.',
}

function hasStandingNote(
  report: WeeklyReport,
  change: OperationEvent<'faction.standing_changed'>['payload']
) {
  const notes = report.notes.filter(
    (note) =>
      note.type === 'faction.standing_changed' && note.metadata?.factionId === change.factionId
  )
  const note = notes[0]
  const fields = [
    'factionName',
    'caseId',
    'caseTitle',
    'reason',
    'delta',
    'standingBefore',
    'standingAfter',
  ] as const
  return (
    notes.length === 1 &&
    note &&
    hasUniqueReportNoteId(report, note.id) &&
    fields.every((key) => note.metadata?.[key] === change[key])
  )
}

function hasExclusiveUnresolvedOutcome(report: WeeklyReport, caseId: string) {
  return (
    Array.isArray(report.unresolvedTriggers) &&
    report.unresolvedTriggers.filter((id) => id === caseId).length === 1 &&
    [report.resolvedCases, report.failedCases, report.partialCases].every(
      (bucket) => Array.isArray(bucket) && !bucket.includes(caseId)
    )
  )
}

function matchesEscalationLoss(
  report: WeeklyReport,
  incident: OperationEvent<'case.escalated'>,
  change: OperationEvent<'faction.standing_changed'>['payload']
) {
  const { caseId, caseTitle, rewardBreakdown, toStage } = incident.payload
  const snapshot = report.caseSnapshots?.[caseId]
  const result = snapshot?.missionResult
  if (
    typeof caseId !== 'string' ||
    !caseId.trim() ||
    typeof caseTitle !== 'string' ||
    !caseTitle.trim() ||
    caseTitle !== change.caseTitle ||
    !hasExclusiveUnresolvedOutcome(report, caseId) ||
    snapshot?.caseId !== caseId ||
    snapshot.title !== caseTitle ||
    (snapshot.status !== 'open' && snapshot.status !== 'in_progress') ||
    snapshot.stage !== toStage ||
    result?.caseId !== caseId ||
    result.caseTitle !== caseTitle ||
    result.outcome !== 'unresolved'
  )
    return false

  return [rewardBreakdown, snapshot.rewardBreakdown, result.rewards].every((reward) => {
    if (reward?.outcome !== 'unresolved' || !Array.isArray(reward.factionStanding)) return false
    const entries = reward.factionStanding.filter((entry) => entry?.factionId === change.factionId)
    return (
      entries.length === 1 &&
      entries[0].delta === change.delta &&
      entries[0].label === change.factionName
    )
  })
}

function hasOrderedFactionEvidence(
  game: GameState,
  events: OperationEvent[],
  incident: OperationEvent,
  change: OperationEvent,
  previous: number,
  close: number
) {
  const start = canonicalEventSequence(incident.id)
  const end = canonicalEventSequence(change.id)
  // The completed window is newest first. Both retained order and producer IDs must agree.
  return (
    start !== undefined &&
    end !== undefined &&
    previous < start &&
    start < end &&
    end < close &&
    events.indexOf(change) >= 0 &&
    events.indexOf(incident) > events.indexOf(change) &&
    hasUniqueEventId(game, incident.id) &&
    hasUniqueEventId(game, change.id)
  )
}

function latestFactionReportWindow(game: GameState) {
  const week = game.week - 1
  const reports = game.reports.filter((report) => report.week === week)
  const report = reports[0]
  if (
    !Number.isSafeInteger(week) ||
    week < 1 ||
    reports.length !== 1 ||
    !report ||
    report !== game.reports.at(-1)
  )
    return null
  const previous = week === 1 ? 0 : reportMarkerSequence(game, week - 1)
  const close = reportMarkerSequence(game, week)
  const events = getCompletedReportEventWindow(game, week)
  if (
    previous === undefined ||
    !close ||
    !events ||
    events.some((event) => event.type === 'intel.report_generated')
  )
    return null

  return { report, events, previous, close }
}

// Only connect a single recorded escalation loss to the offered response. Hostility has other causes.
function factionResponseContext(
  game: GameState,
  faction: ReturnType<typeof buildFactionStates>[number]
) {
  const window = latestFactionReportWindow(game)
  if (!window) return ''
  const { report, events, previous, close } = window
  const { week } = report
  const retained = new Set(events)

  // Include same-week conflicts outside the markers, but only display evidence inside them.
  const changes = game.events.filter(
    (event) =>
      event.type === 'faction.standing_changed' &&
      event.payload.factionId === faction.id &&
      (event.payload.week === week || retained.has(event))
  )
  const change = changes[0]
  if (
    changes.length !== 1 ||
    change?.type !== 'faction.standing_changed' ||
    change.sourceSystem !== 'faction'
  )
    return ''
  const data = change.payload
  if (
    data.week !== week ||
    data.factionName !== faction.label ||
    data.reason !== 'case.escalated' ||
    data.standingAfter >= data.standingBefore ||
    data.standingAfter !== faction.standing ||
    !operationEventPayloadSchemas['faction.standing_changed'].safeParse(data).success ||
    !hasStandingNote(report, data)
  )
    return ''

  // The week-close producer assigns one outcome per case across these four event types.
  const outcomes = game.events.filter(
    (event) =>
      (event.type === 'case.escalated' ||
        event.type === 'case.resolved' ||
        event.type === 'case.failed' ||
        event.type === 'case.partially_resolved') &&
      event.payload.caseId === data.caseId &&
      (event.payload.week === week || retained.has(event))
  )
  const incident = outcomes[0]
  if (
    outcomes.length !== 1 ||
    incident?.type !== 'case.escalated' ||
    incident.sourceSystem !== 'incident' ||
    incident.payload.week !== week ||
    !matchesEscalationLoss(report, incident, data)
  )
    return ''

  if (!hasOrderedFactionEvidence(game, events, incident, change, previous, close)) return ''
  return `Week ${week} report · Standing fell from ${data.standingBefore} to ${data.standingAfter} after ${data.caseTitle} escalated. `
}

/** Project canonical authored selections into operations notice copy and navigation. */
export function getFrontDeskBriefingView(game: GameState): FrontDeskBriefingView {
  const authored = getFrontDeskAuthoredState(game)
  const { hostileFaction, specialRecruit } = authored
  const notices = authored.notices.map((notice): FrontDeskNoticeView => {
    const pending = authored.pendingDisclosure.find(
      (item) => notice.id === `disclosure-posture-${item.recordId}`
    )
    let presentation: Omit<FrontDeskNoticeView, 'id' | 'choices'>
    switch (notice.presentationKey) {
      case 'weekly-report-tutorial':
        presentation = buildReportNotice(
          'Weekly report orientation',
          'The weekly report is your canonical after-action ledger. Review it first, then set assignments and supply priorities from the same picture.',
          'Open report'
        )
        break
      case 'weekly-report-consumed':
        presentation = buildReportNotice(
          'Weekly report on quiet cadence',
          'Tutorial prompts are now retired. Keep a steady report-review rhythm to catch drift before it compounds.',
          'Open report'
        )
        break
      case 'weekly-report-follow-up':
        presentation = buildReportNotice(
          'Weekly report ready',
          'A queued front-desk follow-up is pending. Review the latest dossier first to anchor your response in current state changes.',
          'Review dossier'
        )
        break
      case 'weekly-report-returning':
        presentation = buildReportNotice(
          'Weekly report ready',
          "The latest dossier is ready for review. Check it before you commit teams so you can react to last week's fatigue, fallout, and unlocked follow-ups.",
          'Review dossier'
        )
        break
      case 'weekly-report-fallback':
        presentation = buildNoticePresentation(
          'Weekly report ready',
          'The latest dossier is ready for review.',
          'info'
        )
        break
      case 'breach-follow-up-queued':
        presentation = buildCaseNotice(
          'Breach follow-up queued for command review',
          'A command-selected breach brief is queued. Review cases and execute before threat momentum shifts again.',
          'warning',
          'Review queued follow-up'
        )
        break
      case 'breach-follow-up-cautious':
        presentation = buildCaseNotice(
          'Cautious breach posture logged',
          'The follow-up plan is now weighted toward containment discipline, recovery tempo, and reducing avoidable exposure.',
          'warning',
          'Review cases'
        )
        break
      case 'breach-follow-up-aggressive':
        presentation = buildCaseNotice(
          'Aggressive breach posture logged',
          'A high-tempo response has been authorized. Expect faster movement, sharper exposure risk, and tighter recovery margins.',
          'danger',
          'Review cases'
        )
        break
      case 'breach-follow-up-open':
        presentation = buildCaseNotice(
          'Containment breach follow-up available',
          'A follow-up operation is now authorized. Review open cases before the lead cools and the breach window closes.',
          'warning',
          'Inspect cases'
        )
        break
      case 'hostile-faction-response':
        presentation = buildNoticePresentation(
          `${hostileFaction!.label} response posture set`,
          'Counter-intelligence posture is active. Keep watch for retaliation pressure, infiltration signals, and supply-line friction.',
          'warning',
          'factions',
          'Review standing'
        )
        break
      case 'hostile-faction-alert':
        presentation = buildNoticePresentation(
          `${hostileFaction!.label} pressure rising`,
          factionResponseContext(game, hostileFaction!) + hostileFaction!.feedback,
          'warning',
          'factions',
          'Review standing'
        )
        break
      case 'special-recruit-opportunity':
        presentation = buildNoticePresentation(
          `Special recruit opportunity: ${specialRecruit!.name}`,
          specialRecruit!.sourceSummary ??
            `${specialRecruit!.name} arrived through a trusted outside channel and may not stay in the pool for long.`,
          'success',
          'recruitment',
          'Open recruitment'
        )
        break
      case 'disclosure-posture':
        presentation = buildNoticePresentation(
          'Disclosure posture decision required',
          `${pending!.label} is active but has no command posture on file. Set messaging posture from the desk or open the campaign briefing for regional band context.`,
          'warning',
          'disclosure',
          'Open campaign briefing'
        )
        break
      default:
        throw new Error(`Unknown front-desk authored presentation: ${notice.presentationKey}`)
    }
    return {
      id: notice.id,
      ...presentation,
      ...(notice.choices ? { choices: notice.choices } : {}),
    }
  })
  return {
    directorMessage: authored.directorRouteId ? DIRECTOR_MESSAGES[authored.directorRouteId] : '',
    notices,
    debug: authored.debug,
  }
}

export function getFrontDeskNoticeActionHref(target?: FrontDeskNoticeActionTarget) {
  if (target === 'cases') {
    return APP_ROUTES.cases
  }

  if (target === 'recruitment') {
    return APP_ROUTES.recruitment
  }

  if (target === 'factions') {
    return APP_ROUTES.factions
  }

  if (target === 'disclosure') {
    return APP_ROUTES.publicDisclosureCampaign
  }

  return APP_ROUTES.report
}

function uniqueBounded(values: string[], limit: number) {
  return [...new Set(values.filter((value) => value.trim().length > 0))].slice(0, limit)
}

function pluralize(count: number, singular: string, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`
}

function capitalize(value: string) {
  return value.length > 0 ? `${value[0]!.toUpperCase()}${value.slice(1)}` : value
}

function mapShellSignalTone(tone: ShellStatusSignalView['tone']): FrontDeskNoticeTone {
  if (tone === 'danger') {
    return 'danger'
  }

  if (tone === 'warning') {
    return 'warning'
  }

  return 'info'
}

function mapEventTone(tone: ReturnType<typeof buildEventFeedView>['tone']): FrontDeskNoticeTone {
  if (tone === 'danger') {
    return 'danger'
  }

  if (tone === 'warning') {
    return 'warning'
  }

  if (tone === 'success') {
    return 'success'
  }

  return 'info'
}

function getAttentionPriority(tone: FrontDeskNoticeTone) {
  if (tone === 'danger') {
    return 3
  }

  if (tone === 'warning') {
    return 2
  }

  if (tone === 'success') {
    return 1
  }

  return 0
}

function buildQuickLinks(game: GameState): FrontDeskQuickLinkView[] {
  const shell = buildShellStatusBarView(game)
  const disclosureCampaign = getPublicDisclosureCampaignView(game)

  const links: FrontDeskQuickLinkView[] = [
    {
      label: 'Open contracts',
      href: APP_ROUTES.contracts,
      description: 'Review active mission pressure and contract routing.',
    },
    {
      label: 'Open readiness',
      href: APP_ROUTES.teams,
      description: 'Inspect team readiness, coverage, and deployment posture.',
    },
    {
      label: 'Open intel',
      href: APP_ROUTES.intel,
      description: 'Check current intel posture and template pressure.',
    },
    {
      label: 'Open staffing',
      href: APP_ROUTES.recruitment,
      description: 'Respond to replacement pressure and candidate flow.',
    },
    {
      label: 'Open procurement',
      href: APP_ROUTES.marketsSuppliers,
      description: 'Open supplier channels and budget pressure surfaces.',
    },
    {
      label: 'Weekly reports',
      href: shell.weeklyReportHref,
      description: 'Open the current or latest weekly report.',
    },
  ]

  if (!disclosureCampaign.isEmpty) {
    links.push({
      label: 'Open disclosure campaign briefing',
      href: APP_ROUTES.publicDisclosureCampaign,
      description: 'Review post-secrecy awareness posture and regional public-trust bands.',
    })
  }

  links.push(
    {
      label: 'Open series intake mirror',
      href: APP_ROUTES.patternSourceSeries,
      description: 'Review pattern source series queue rank and processing posture.',
    },
    {
      label: 'Open publish queue mirror',
      href: APP_ROUTES.publishQueue,
      description: 'Review publish-queue records and persisted execution receipts.',
    },
    {
      label: 'Open department workshops',
      href: APP_ROUTES.departmentWorkshop,
      description:
        'Submit case research, prioritize queued work, and review capacity and completion outcomes.',
    },
    {
      label: 'Open modifiable data-pack mirror',
      href: APP_ROUTES.modifiableDataPacks,
      description: 'Review persisted modifiable data-pack records and import validation posture.',
    },
    {
      label: 'Open self-censoring information mirror',
      href: APP_ROUTES.selfCensoringInformation,
      description: 'Review retention timers, rediscovery loops, and negative-fact posture.',
    },
    {
      label: 'Open public disclosure mirror',
      href: APP_ROUTES.publicDisclosureState,
      description: 'Review awareness levels, fallout phases, and regional trust projections.',
    },
    {
      label: 'Open truth-layer mirror',
      href: APP_ROUTES.truthLayerRecords,
      description:
        'Review separate claim, doctrine, and verification layers plus myth infrastructure ops flags.',
    },
    {
      label: 'Open cover-story mirror',
      href: APP_ROUTES.coverStoryRecords,
      description:
        'Review cover-story lifecycle phases, contradiction pressure, and weekly projection snapshots.',
    },
    {
      label: 'Open population emergence mirror',
      href: APP_ROUTES.massAnomalousPopulationEmergence,
      description: 'Review registration backlog, triage lanes, and governance-surge projections.',
    },
    {
      label: 'Open visual trigger hazard mirror',
      href: APP_ROUTES.visualTriggerHazard,
      description:
        'Review disposal compliance, exposure-chain risk, and awareness escalation projections.',
    },
    {
      label: 'Open hazardous content propagation mirror',
      href: APP_ROUTES.hazardousContentPropagation,
      description:
        'Review persisted SPE-947 platforms, counter-memetic plans, content owners, and post-case media cases.',
    },
    {
      label: 'Open propagation graph mirror',
      href: APP_ROUTES.propagationGraph,
      description:
        'Review persisted SPE-956 propagation graph structure, nodes, edges, and week-close orchestration fields.',
    },
    {
      label: 'Open participatory channel mirror',
      href: APP_ROUTES.participatoryChannels,
      description:
        'Review persisted SPE-956 survivor registries, memory channels, hotlines, async surfaces, and advisory bodies.',
    },
    {
      label: 'Open entity welfare reclassification mirror',
      href: APP_ROUTES.entityWelfareReclassification,
      description:
        'Review disposition review posture, reclassification pressure forecasts, and pending vs terminal states.',
    },
    {
      label: 'Open affiliation person-status mirror',
      href: APP_ROUTES.affiliationPersonStatus,
      description:
        'Review durable person-status evidence, status permissions, and composed clearance outcomes.',
    },
    {
      label: 'Open contained person therapeutic care mirror',
      href: APP_ROUTES.containedPersonTherapeuticCare,
      description:
        'Review care cadence, channel posture, missed-session streaks, and compliance risk projections.',
    },
    {
      label: 'Open coercive contained-person protocol mirror',
      href: APP_ROUTES.coerciveContainedPersonProtocol,
      description:
        'Review handling modes, containment-care tradeoffs, coercion-risk flags, and owner refs.',
    },
    {
      label: 'Open psychological resilience mirror',
      href: APP_ROUTES.psychologicalResilience,
      description:
        'Review depletion bands, exposure posture, treatment gating, and duty-reliability projections.',
    },
    {
      label: 'Open surveillance intervention tuning mirror',
      href: APP_ROUTES.surveillanceInterventionTuning,
      description:
        'Review intervention levels, surveillance/contact signal separation, horizon outcomes, and collateral-strain projections.',
    },
    {
      label: 'Open naming-hazard descriptor mirror',
      href: APP_ROUTES.namingHazardDescriptor,
      description:
        'Review substitution policy, confidence erosion markers, and intake cross-link labels.',
    },
    {
      label: 'Open contained person integrated health bundle mirror',
      href: APP_ROUTES.containedPersonIntegratedHealthBundle,
      description:
        'Review mental-state bands, humane-care risk, and wired therapeutic care schedule links.',
    },
    {
      label: 'Open welfare debt accounting mirror',
      href: APP_ROUTES.welfareDebtAccounting,
      description:
        'Review coercive-procedure welfare debt severity, mitigation state, and containment benefit projections.',
    },
    {
      label: 'Open rule document compliance mirror',
      href: APP_ROUTES.ruleDocumentCompliance,
      description:
        'Review written-conduct binding posture, compliance decay bands, and revision audit symptoms.',
    },
    {
      label: 'Open recurrent catastrophe amelioration mirror',
      href: APP_ROUTES.recurrentCatastropheAmelioration,
      description:
        'Review recurrence cadence, prevention ceilings, amelioration posture, and next-recurrence risk projections.',
    },
    {
      label: 'Open post-incident review mirror',
      href: APP_ROUTES.postIncidentReview,
      description:
        'Review retrospective routes, closure outcomes, milestone spans, procedure adherence, and recurrence flags.',
    },
    {
      label: 'Open post-incident recommendation mirror',
      href: APP_ROUTES.postIncidentReviewRecommendations,
      description:
        'Review follow-on recommendation stubs linked to orchestration-created post-incident reviews.',
    },
    {
      label: 'Open post-incident recommendation action mirror',
      href: APP_ROUTES.postIncidentReviewRecommendationActions,
      description:
        'Review follow-on action stubs linked to persisted recommendation and qualifying review records.',
    }
  )

  return links
}

function buildStatCards(game: GameState): FrontDeskStatCardView[] {
  const metrics = getDashboardMetrics(game)

  return [
    {
      label: 'Pending Operations',
      value: String(metrics.open),
      href: APP_ROUTES.cases,
      tone: metrics.open > 0 ? 'warning' : 'neutral',
    },
    {
      label: 'Active Deployments',
      value: String(metrics.inProgress),
      href: APP_ROUTES.teams,
      tone: metrics.inProgress > 0 ? 'info' : 'neutral',
    },
    {
      label: 'Team Fatigue / Avg Fatigue',
      value: String(metrics.avgFatigue),
      href: APP_ROUTES.teams,
      tone: metrics.avgFatigue >= 30 ? 'warning' : 'neutral',
    },
    {
      label: 'Highest Stage',
      value: String(metrics.maxStage),
      href: APP_ROUTES.cases,
      tone: metrics.maxStage >= 4 ? 'danger' : metrics.maxStage >= 3 ? 'warning' : 'neutral',
    },
  ]
}

// Week close allocates space in queue order, even for a retained zero-week order.
// Check each close against today's stock independently. Later stock is unknown.
function fabricationOrdersWithCapacity(game: GameState) {
  const counts = new Map<string, number>()
  for (const { id } of game.productionQueue) counts.set(id, (counts.get(id) ?? 0) + 1)

  const stockByClose = new Map<string, number>()
  const uncertainOutputs = new Set<string>()
  return game.productionQueue.filter(({ id, outputItemId, remainingWeeks, outputQuantity }) => {
    if (!isSafeProductionQueueId(id) || Object.hasOwn(game.fabricatedEquipmentLots ?? {}, id)) {
      return false
    }
    if (
      counts.get(id) !== 1 ||
      !Number.isFinite(remainingWeeks) ||
      !Number.isSafeInteger(outputQuantity) ||
      outputQuantity <= 0
    ) {
      // An ambiguous earlier claim can invalidate later estimates for this output only.
      uncertainOutputs.add(outputItemId)
      return false
    }
    if (uncertainOutputs.has(outputItemId)) return false

    const close = Math.max(1, Math.ceil(remainingWeeks))
    const key = `${close}:${outputItemId}`
    const stock = stockByClose.get(key) ?? sanitizeInventoryQuantity(game.inventory[outputItemId])
    if (!hasInventoryCapacity(stock, outputQuantity)) return false
    stockByClose.set(key, stock + outputQuantity)
    return true
  })
}

function fabricationEstimates(game: GameState): string[] {
  const queue = game.productionQueue
  if (!queue.length) return []

  const timed = fabricationOrdersWithCapacity(game).filter((entry) => {
    const recipe = getProductionRecipe(entry.recipeId)
    return (
      recipe !== undefined &&
      recipe.outputItemId === entry.outputItemId &&
      recipe.outputItemName === entry.outputItemName &&
      Number.isSafeInteger(entry.durationWeeks) &&
      Number.isSafeInteger(entry.remainingWeeks) &&
      entry.remainingWeeks > 0 &&
      entry.remainingWeeks <= entry.durationWeeks
    )
  })
  if (!timed.length) return ['Fabrication timing unavailable. Review active orders.']

  timed.sort((a, b) => a.remainingWeeks - b.remainingWeeks)
  const partial = timed.length < queue.length ? ' Other timing unavailable.' : ''
  return timed.slice(0, 2).map(({ outputItemName, remainingWeeks }, index) => {
    const tied = timed.filter((order) => order.remainingWeeks === remainingWeeks).length
    const tie = tied > 1 ? ` (${tied} orders tied)` : ''
    const condition = remainingWeeks > 1 ? ', subject to inventory space' : ''
    return `Fabrication estimate for ${outputItemName}: ${pluralize(remainingWeeks, 'week')}${tie}${condition}.${index === 0 ? partial : ''}`
  })
}

function partialScoutReport(candidate: Candidate, week: number) {
  const report = candidate.scoutReport
  if (
    !report ||
    report.exactKnown !== false ||
    report.confirmedTier !== undefined ||
    !EXACT_POTENTIAL_TIERS.includes(report.projectedTier) ||
    (report.stage !== 1 && report.stage !== 2) ||
    !['low', 'medium', 'high'].includes(report.confidence)
  )
    return undefined

  if (
    report.scoutedWeek !== undefined &&
    (!Number.isSafeInteger(report.scoutedWeek) ||
      report.scoutedWeek < 1 ||
      report.scoutedWeek > week)
  )
    return undefined
  return report
}

function isActiveScoutingLead(candidate: Candidate, week: number) {
  const { id, name, expiryWeek, availabilityWindow } = candidate
  if (
    typeof id !== 'string' ||
    !id.trim() ||
    typeof name !== 'string' ||
    !name.trim() ||
    !candidate.agentData ||
    !isCandidateScoutable(candidate) ||
    (candidate.funnelStage !== undefined &&
      candidate.funnelStage !== getCandidateFunnelStage(candidate)) ||
    ['hired', 'lost'].includes(getCandidateFunnelStage(candidate)) ||
    !Number.isSafeInteger(expiryWeek) ||
    expiryWeek < week
  )
    return false

  // Recruitment uses candidate status for scouting. A valid imported window can start later.
  if (availabilityWindow === undefined) return true
  if (!availabilityWindow) return false
  const { opensWeek, closesWeek } = availabilityWindow
  return (
    Number.isSafeInteger(opensWeek) &&
    opensWeek >= 1 &&
    Number.isSafeInteger(closesWeek) &&
    closesWeek >= opensWeek &&
    closesWeek <= expiryWeek
  )
}

function buildScoutingLeads(game: GameState) {
  if (!Number.isSafeInteger(game.week) || game.week < 1) return []
  const expiring: string[] = []
  const other: string[] = []
  const pool = getCandidatePool(game)
  const counts = new Map<string, number>()
  for (const { id } of pool) counts.set(id, (counts.get(id) ?? 0) + 1)

  for (const candidate of pool) {
    const { id, name, expiryWeek, availabilityWindow } = candidate
    const report = partialScoutReport(candidate, game.week)
    if (!report || counts.get(id) !== 1 || !isActiveScoutingLead(candidate, game.week)) continue

    // Legacy saves can default an absent expiry to this week. Require a window for urgency.
    const due = expiryWeek === game.week && availabilityWindow !== undefined
    const intel = `${report.projectedTier} / ${report.confidence} confidence`
    const detail =
      report.stage === 2
        ? `refined ${intel} / deep recon confirms exact caps.`
        : `projected ${intel} / follow-up scouting tightens ceiling bands.`
    if (due) expiring.push(`${name}: expires this week / ${detail}`)
    else other.push(`${name}: ${detail}`)
  }

  return [...expiring, ...other]
}

// Queue rows use their displayed text as React keys. Distinct candidates can share every visible field.
function visibleScoutingDetails(leads: string[]) {
  const visible = leads.slice(0, MAX_QUEUE_DETAILS)
  const seen = new Map<string, number>()
  return visible.map((detail) => {
    const total = visible.filter((row) => row === detail).length
    if (total === 1) return detail
    const occurrence = (seen.get(detail) ?? 0) + 1
    seen.set(detail, occurrence)
    return `${detail} (Lead ${occurrence} of ${total})`
  })
}

function getFrontDeskReport(game: GameState) {
  // The report page caps its previews before filtering. A later mission can be the only blocker.
  return {
    missionRouting: getMissionRoutingReportView(game, Infinity),
    deploymentReadiness: getDeploymentReadinessReportView(game, Infinity),
    recentOutcomes: getWeakestLinkOutcomeReportView(game),
    weeklySummary: getWeeklyOperationsSummaryView(game),
    contractDebrief: getContractDebriefView(game),
  }
}

type FrontDeskReport = ReturnType<typeof getFrontDeskReport>

function buildQueueCards(
  game: GameState,
  briefing: FrontDeskBriefingView,
  estimates: string[],
  operationsReport: FrontDeskReport
): FrontDeskQueueCardView[] {
  const fundingPressure = assessFundingPressure(game)
  const fundingState = getCanonicalFundingState(game)
  const attritionPressure = assessAttritionPressure(game)

  const reconLeads = buildScoutingLeads(game)

  const blockedReadinessCount = operationsReport.deploymentReadiness.filter(
    (entry) => entry.hardBlockers.length > 0
  ).length
  const blockedMissionCount = operationsReport.missionRouting.filter(
    (entry) => entry.routingStateLabel === 'Blocked' || entry.routingStateLabel === 'Deferred'
  ).length
  const pendingBacklog = fundingState.procurementBacklog.filter(
    (entry) => entry.status === 'pending'
  )

  return [
    {
      id: 'recon',
      title: 'Recon / scouting',
      summary:
        reconLeads.length === 0
          ? 'No active scouting leads need follow-through this week.'
          : `${pluralize(reconLeads.length, 'candidate lead')} awaiting follow-up scouting.`,
      countLabel: reconLeads.length === 0 ? 'Queue clear' : pluralize(reconLeads.length, 'lead'),
      href: APP_ROUTES.recruitment,
      actionLabel: 'Open recruitment',
      tone: reconLeads.length > 0 ? 'info' : 'neutral',
      details:
        reconLeads.length > 0
          ? visibleScoutingDetails(reconLeads)
          : ['No unresolved scouting assignments are queued.'],
    },
    {
      id: 'training',
      title: 'Training queue',
      summary:
        game.trainingQueue.length === 0
          ? 'No training programs are running right now.'
          : `${pluralize(buildAcademyOverview(game).activeQueue, 'program')} in the academy queue.`,
      countLabel:
        game.trainingQueue.length === 0
          ? 'Idle'
          : pluralize(
              new Set(game.trainingQueue.map((entry) => entry.agentId)).size,
              'participant'
            ),
      href: APP_ROUTES.trainingDivision,
      actionLabel: 'Open academy',
      tone: game.trainingQueue.length > 0 ? 'info' : 'neutral',
      details:
        game.trainingQueue.length > 0
          ? game.trainingQueue
              .slice(0, MAX_QUEUE_DETAILS)
              .map(
                (entry) => `${entry.agentName}: ${entry.trainingName} / ${entry.remainingWeeks}w`
              )
          : ['No academy queue entries are active.'],
    },
    {
      id: 'procurement',
      title: 'Procurement / fabrication',
      summary:
        pendingBacklog.length === 0 && game.productionQueue.length === 0
          ? 'Supplier channels and fabrication are both clear.'
          : `${pluralize(pendingBacklog.length, 'supplier request')} pending, ${pluralize(
              game.productionQueue.length,
              'fabrication order'
            )} active.`,
      countLabel:
        fundingPressure.staleProcurementRequestIds.length > 0
          ? 'Escalated'
          : pendingBacklog.length > 0 || game.productionQueue.length > 0
            ? 'Queued'
            : 'Stable',
      href: APP_ROUTES.marketsSuppliers,
      actionLabel: 'Open procurement',
      tone:
        fundingPressure.staleProcurementRequestIds.length > 0
          ? 'danger'
          : pendingBacklog.length > 0 || game.productionQueue.length > 0
            ? 'warning'
            : 'neutral',
      details: uniqueBounded(
        [
          ...pendingBacklog
            .slice(0, 2)
            .map(
              (entry) =>
                `${entry.itemId}: supplier handoff pending from week ${entry.requestedWeek}`
            ),
          ...estimates,
          fundingPressure.staleProcurementRequestIds.length > 0
            ? `${pluralize(
                fundingPressure.staleProcurementRequestIds.length,
                'request'
              )} in the backlog are stale.`
            : '',
        ],
        MAX_QUEUE_DETAILS
      ),
    },
    {
      id: 'blockers',
      title: 'Staffing / readiness blockers',
      summary:
        attritionPressure.staffingGap === 0 &&
        blockedReadinessCount === 0 &&
        blockedMissionCount === 0 &&
        briefing.notices.length === 0
          ? 'No active staffing or readiness blockers need intervention.'
          : `${pluralize(attritionPressure.staffingGap, 'staffing gap')}, ${pluralize(
              blockedReadinessCount,
              'blocked team pairing'
            )}, ${pluralize(blockedMissionCount, 'mission routing issue')}.`,
      countLabel:
        attritionPressure.severeConstraint || blockedReadinessCount > 0 || blockedMissionCount > 0
          ? 'Needs action'
          : 'Monitoring',
      href: APP_ROUTES.teams,
      actionLabel: 'Open readiness',
      tone:
        attritionPressure.severeConstraint || blockedReadinessCount > 0 || blockedMissionCount > 0
          ? 'danger'
          : attritionPressure.constrained || briefing.notices.length > 0
            ? 'warning'
            : 'neutral',
      details: uniqueBounded(
        [
          attritionPressure.staffingGap > 0
            ? `${pluralize(attritionPressure.staffingGap, 'operative')} need replacement coverage.`
            : '',
          blockedReadinessCount > 0
            ? `${pluralize(blockedReadinessCount, 'team pairing')} are hard blocked for deployment.`
            : '',
          blockedMissionCount > 0
            ? `${pluralize(blockedMissionCount, 'mission')} are blocked or deferred in routing.`
            : '',
          briefing.notices[0]?.title ?? '',
        ],
        MAX_QUEUE_DETAILS
      ),
    },
  ]
}

function buildRecentItems(game: GameState): FrontDeskRecentItemView[] {
  return game.events
    .slice()
    .sort((left, right) => right.timestamp.localeCompare(left.timestamp))
    .map((event) => buildEventFeedView(event))
    .slice(0, MAX_RECENT_ITEMS)
    .map((view) => ({
      id: view.event.id,
      title: view.title,
      detail: view.detail,
      meta: `${view.typeLabel} / ${view.sourceLabel}`,
      tone: mapEventTone(view.tone),
      ...(view.href ? { href: view.href } : {}),
    }))
}

function buildAttentionItems(
  game: GameState,
  briefing: FrontDeskBriefingView,
  operationsReport: FrontDeskReport
): FrontDeskAttentionItemView[] {
  const shell = buildShellStatusBarView(game)

  const noticeItems = briefing.notices
    .filter((notice) => notice.tone === 'danger' || notice.tone === 'warning')
    .map((notice) => ({
      id: `notice:${notice.id}`,
      title: notice.title,
      summary: notice.body,
      tone: notice.tone,
      ...(notice.actionTarget ? { href: getFrontDeskNoticeActionHref(notice.actionTarget) } : {}),
    }))

  const debriefAttention =
    operationsReport.contractDebrief.attentionSummary &&
    operationsReport.contractDebrief.records.length > 0
      ? [
          {
            id: 'debrief:latest',
            title: 'Post-contract debrief',
            summary: operationsReport.contractDebrief.attentionSummary,
            tone: ((): FrontDeskNoticeTone => {
              const lead = operationsReport.contractDebrief.records[0]!
              if (lead.outcomeLabel === 'Fail' || lead.outcomeLabel === 'Unresolved') {
                return 'danger'
              }
              if (
                lead.outcomeLabel === 'Partial' ||
                lead.unresolvedClocks.length > 0 ||
                operationsReport.contractDebrief.selectedIntent === null
              ) {
                return 'warning'
              }
              return 'info'
            })(),
            href: APP_ROUTES.report,
          } as const,
        ]
      : []

  const signalItems = shell.signals
    .filter((signal) => signal.tone === 'danger' || signal.tone === 'warning')
    .map((signal) => ({
      id: `signal:${signal.id}`,
      title: `${signal.label}: ${signal.value}`,
      summary: signal.detail,
      tone: mapShellSignalTone(signal.tone),
      ...(signal.href ? { href: signal.href } : {}),
    }))

  const routingItems = operationsReport.missionRouting
    .filter(
      (entry) => entry.routingStateLabel === 'Blocked' || entry.routingStateLabel === 'Deferred'
    )
    .map((entry) => ({
      id: `routing:${entry.missionId}`,
      title: `${entry.routingStateLabel}: ${entry.missionTitle}`,
      summary: entry.summary,
      tone: entry.routingStateLabel === 'Blocked' ? ('danger' as const) : ('warning' as const),
      href: APP_ROUTES.caseDetail(entry.missionId),
    }))

  const readinessItems = operationsReport.deploymentReadiness
    .filter((entry) => entry.hardBlockers.length > 0)
    .map((entry) => ({
      id: `readiness:${entry.teamId}:${entry.missionId}`,
      title: `Readiness blocked: ${entry.teamName}`,
      summary: entry.summary,
      tone: 'danger' as const,
      href: APP_ROUTES.teamDetail(entry.teamId),
    }))

  const disclosureTrustOutcome = projectPublicDisclosureTrustOutcomeFromGame(game)
  const disclosureSegmentedTrust = projectPublicDisclosureSegmentedTrustOutcomeFromGame(game)
  const disclosureAttentionSummary = disclosureSegmentedTrust.frontDeskDivergenceSummary
    ? `${disclosureTrustOutcome.frontDeskAttentionSummary} ${disclosureSegmentedTrust.frontDeskDivergenceSummary}`
    : disclosureTrustOutcome.frontDeskAttentionSummary
  const disclosureAttentionTone =
    disclosureSegmentedTrust.frontDeskDivergenceTone ??
    disclosureTrustOutcome.frontDeskAttentionTone
  const disclosureAttention =
    disclosureTrustOutcome.activeCampaignCount > 0
      ? [
          {
            id: 'disclosure:campaign-briefing',
            title: 'Disclosure campaign posture requires review',
            summary: disclosureAttentionSummary,
            tone: disclosureAttentionTone,
            href: APP_ROUTES.publicDisclosureCampaign,
          } as const,
        ]
      : []

  const concealmentPendingActivation = projectConcealmentPendingActivationAttention(game)
  const concealmentAttention =
    concealmentPendingActivation.pendingCount > 0
      ? [
          {
            id: 'concealment:pending-activation',
            title:
              concealmentPendingActivation.pendingCount === 1
                ? 'Covert activation pending on next weekly tick'
                : `${concealmentPendingActivation.pendingCount} covert activations pending on next weekly tick`,
            summary: concealmentPendingActivation.frontDeskAttentionSummary,
            tone: concealmentPendingActivation.frontDeskAttentionTone,
            href:
              concealmentPendingActivation.frontDeskAttentionCaseId !== null
                ? APP_ROUTES.caseDetail(concealmentPendingActivation.frontDeskAttentionCaseId)
                : APP_ROUTES.cases,
          } as const,
        ]
      : []

  const infiltrationPendingEncounter = projectInfiltrationPendingEncounterAttention(game)
  const infiltrationAttention =
    infiltrationPendingEncounter.pendingCount > 0
      ? [
          {
            id: 'infiltration:pending-encounter',
            title:
              infiltrationPendingEncounter.pendingCount === 1
                ? 'Infiltration encounter pending on next weekly tick'
                : `${infiltrationPendingEncounter.pendingCount} infiltration encounters pending on next weekly tick`,
            summary: infiltrationPendingEncounter.frontDeskAttentionSummary,
            tone: infiltrationPendingEncounter.frontDeskAttentionTone,
            href:
              infiltrationPendingEncounter.frontDeskAttentionCaseId !== null
                ? APP_ROUTES.caseDetail(infiltrationPendingEncounter.frontDeskAttentionCaseId)
                : APP_ROUTES.cases,
          } as const,
        ]
      : []

  return [
    ...noticeItems,
    ...debriefAttention,
    ...disclosureAttention,
    ...concealmentAttention,
    ...infiltrationAttention,
    ...signalItems,
    ...routingItems,
    ...readinessItems,
  ]
    .sort((left, right) => {
      const priorityDelta = getAttentionPriority(right.tone) - getAttentionPriority(left.tone)

      if (priorityDelta !== 0) {
        return priorityDelta
      }

      return left.title.localeCompare(right.title)
    })
    .slice(0, MAX_ATTENTION_ITEMS)
}

const fieldStatusLabels = {
  idle: 'Ready',
  deploying: 'Deploying',
  recovering: 'Recovering',
  overstretched: 'Overstretched',
}

function buildTeamStatusViews(game: GameState): FrontDeskTeamStatusView[] {
  return getFieldStatusViews(game)
    .slice(0, MAX_TEAM_STATUS)
    .map((entry) => {
      const recovery =
        entry.assignedCase?.status === 'in_progress'
          ? buildDeployedRecoveryLegibilityForCase(entry.assignedCase)
          : null
      const recoveryModeLabel = recovery?.deployedRecoveryMode
        ? EXPEDITION_RECOVERY_MODE_LABELS[recovery.deployedRecoveryMode]
        : ''

      const trainingBlocked =
        entry.status === 'idle' && isTeamBlockedByTraining(entry.team, game.agents)
      const unassignedSummary = trainingBlocked
        ? 'Training blocks deployment. Review the Academy queue or choose another team.'
        : 'Awaiting tasking from the contract board.'

      return {
        teamId: entry.team.id,
        teamName: entry.team.name,
        href: APP_ROUTES.teamDetail(entry.team.id),
        statusLabel: trainingBlocked ? 'In training' : fieldStatusLabels[entry.status],
        summary: entry.assignedCase
          ? `${entry.assignedCase.title} / ${entry.remainingWeeks ?? 0}w remaining / ${entry.progressPercent}% complete`
          : unassignedSummary,
        members: getTeamMemberIds(entry.team)
          .map((agentId) => game.agents[agentId]?.name)
          .filter((name): name is string => Boolean(name))
          .slice(0, 4),
        tags: uniqueBounded(
          [
            recoveryModeLabel,
            entry.signals.deadlineRisk ? 'Deadline risk' : '',
            entry.signals.criticalStage ? 'Critical stage' : '',
            entry.signals.raidUnderstaffed ? 'Raid understaffed' : '',
          ],
          4
        ),
        ...(recovery?.recoveryLegibility ? { recoverySummary: recovery.recoveryLegibility } : {}),
        ...(entry.assignedCase
          ? { assignedCaseHref: APP_ROUTES.caseDetail(entry.assignedCase.id) }
          : {}),
      }
    })
}

function buildProcurementSnapshot(
  game: GameState,
  estimate: string
): FrontDeskProcurementSnapshotView {
  const fundingPressure = assessFundingPressure(game)
  const fundingState = getCanonicalFundingState(game)
  const pendingBacklog = fundingState.procurementBacklog.filter(
    (entry) => entry.status === 'pending'
  )

  return {
    summary:
      pendingBacklog.length === 0 && game.productionQueue.length === 0
        ? `Budget pressure ${fundingPressure.budgetPressure}/4. Procurement lanes are currently clear.`
        : `Budget pressure ${fundingPressure.budgetPressure}/4 with ${pluralize(
            pendingBacklog.length,
            'pending supplier request'
          )} and ${pluralize(game.productionQueue.length, 'active fabrication order')}.`,
    details: uniqueBounded(
      [
        fundingPressure.staleProcurementRequestIds.length > 0
          ? `${pluralize(
              fundingPressure.staleProcurementRequestIds.length,
              'request'
            )} are stale and may block upgrades.`
          : '',
        pendingBacklog.length > 0
          ? `${pendingBacklog
              .slice(0, 2)
              .map((entry) => entry.itemId)
              .join(', ')} remain in supplier handoff.`
          : '',
        estimate,
        fundingPressure.severeConstraint
          ? 'Budget pressure is high enough to constrain facility progression.'
          : '',
      ],
      MAX_PRESSURE_DETAILS
    ),
    primaryHref: APP_ROUTES.marketsSuppliers,
    secondaryHref: APP_ROUTES.fabrication,
  }
}

function buildStandingSummary(game: GameState): FrontDeskStandingSummaryView {
  const agency = buildAgencySummary(game)
  const global = getGlobalStateMetrics(game)
  const factions = buildFactionStates(game)
  const hostileFaction = factions.find(
    (faction) => faction.stance === 'hostile' || faction.reputationTier === 'hostile'
  )
  const supportiveFaction = factions.find(
    (faction) =>
      faction.stance === 'supportive' ||
      faction.reputationTier === 'friendly' ||
      faction.reputationTier === 'allied'
  )
  const activeContacts = factions.reduce(
    (sum, faction) =>
      sum + faction.contacts.filter((contact) => contact.status === 'active').length,
    0
  )
  const hiddenEffects = factions.reduce((sum, faction) => sum + faction.hiddenModifierCount, 0)
  const supportiveModifier = supportiveFaction?.knownModifiers[0]?.label
  const hostileModifier = hostileFaction?.knownModifiers[0]?.label

  return {
    summary: `${agency.name} is operating at tier ${agency.ranking.tier} with rank ${agency.ranking.score} and reputation ${agency.reputation}.${hostileFaction ? ` ${hostileFaction.label} is the current hostile external actor.` : supportiveFaction ? ` ${supportiveFaction.label} is the cleanest cooperative channel.` : ' External faction posture is mixed.'}`,
    details: [
      `Containment ${agency.containmentRating} / Clearance ${agency.clearanceLevel} / Stability ${agency.stability.level}.`,
      `Pressure ${agency.pressure.level} (${agency.pressure.score}) / ${pluralize(
        agency.activeOperations.majorIncidents,
        'major incident'
      )} active.`,
      `Year ${global.year} / Week ${global.weekOfYear} / ${pluralize(
        agency.activeOperations.activeTeams,
        'active team'
      )}.`,
      supportiveFaction
        ? `Supportive contract channel: ${supportiveFaction.label} / ${capitalize(
            supportiveFaction.reputationTier
          )} / ${supportiveModifier ?? 'no confirmed modifier yet'}.`
        : 'No supportive faction channel is currently strong enough to shape contract choices.',
      hostileFaction
        ? `Hostile pressure: ${hostileFaction.label} / ${capitalize(
            hostileFaction.reputationTier
          )} / ${hostileModifier ?? hostileFaction.feedback}.`
        : `Faction posture: ${factions[0]?.label ?? 'No tracked actor'} / ${
            factions[0]?.stance ?? 'stable'
          } / ${pluralize(activeContacts, 'active contact channel')}.`,
      `${pluralize(hiddenEffects, 'hidden faction effect')} remain unresolved across tracked dossiers.`,
    ],
    links: [
      {
        label: 'View Agency',
        href: APP_ROUTES.agency,
        description: 'Open the agency posture screen.',
      },
      {
        label: 'View Factions',
        href: APP_ROUTES.factions,
        description: 'Review faction standing, contacts, and known effects.',
      },
      {
        label: 'View Rankings',
        href: APP_ROUTES.rankings,
        description: 'Review agency standing and ranking context.',
      },
      {
        label: 'Open Reports',
        href: APP_ROUTES.report,
        description: 'Open the weekly report archive.',
      },
    ],
  }
}

function describeDeadlineExpiry(
  caseId: string,
  report: WeeklyReport,
  closed: WeeklyReportCaseSnapshot,
  hasPrevious: boolean,
  events: ReturnType<typeof getCompletedReportEventWindow>
): string {
  if (!report.unresolvedTriggers.includes(caseId)) return ''

  // An expired deadline can reset to the same time left, even at the stage cap.
  const deadline = events?.find(
    (event) =>
      event.type === 'case.escalated' &&
      event.payload.caseId === caseId &&
      event.payload.week === report.week &&
      event.payload.trigger === 'deadline' &&
      event.payload.toStage === closed.stage
  )
  if (deadline?.type !== 'case.escalated') return ''

  const { fromStage, toStage } = deadline.payload
  let expiry = 'Deadline expired.'
  if (fromStage === toStage) expiry += ` Stage held at ${toStage}.`
  else if (!hasPrevious) expiry += ` Stage ${fromStage} → ${toStage}.`
  const reward = closed.rewardBreakdown
  if (reward?.outcome === 'unresolved' && Number.isFinite(reward.fundingDelta)) {
    expiry += ` Case funding impact: ${reward.fundingDelta}.`
  }
  return expiry
}

function describeCaseCarryover(
  caseId: string,
  report: WeeklyReport,
  previousReport: WeeklyReport | undefined,
  campaignWeek: number,
  events: ReturnType<typeof getCompletedReportEventWindow>
): string {
  const closed = report.caseSnapshots?.[caseId]
  if (closed?.status === 'resolved' || report.resolvedCases.includes(caseId)) {
    return 'Recorded as resolved at week close.'
  }
  if (report.newCases.includes(caseId)) return 'Opened during this week’s close.'
  if (!closed) {
    return report.unresolvedTriggers.includes(caseId)
      ? 'Listed as unresolved in this report. Snapshot details unavailable.'
      : 'Case snapshot unavailable for this report.'
  }

  const previous = previousReport?.caseSnapshots?.[caseId]
  const expiry = describeDeadlineExpiry(caseId, report, closed, Boolean(previous), events)
  if (!previous) {
    return expiry || 'Still unresolved at week close. Earlier report comparison unavailable.'
  }

  const beforeRemaining = previous.weeksRemaining
  const afterRemaining = closed.weeksRemaining
  const changes = [
    previous.status !== closed.status
      ? `${STATUS_LABELS[previous.status]} → ${STATUS_LABELS[closed.status]}`
      : null,
    previous.stage !== closed.stage ? `Stage ${previous.stage} → ${closed.stage}` : null,
    previous.status === 'open' &&
    closed.status === 'open' &&
    previous.deadlineRemaining !== closed.deadlineRemaining
      ? `Time left ${pluralize(previous.deadlineRemaining, 'week')} → ${pluralize(closed.deadlineRemaining, 'week')}`
      : null,
    report.week < campaignWeek &&
    previous.status === 'in_progress' &&
    closed.status === 'in_progress' &&
    beforeRemaining !== undefined &&
    afterRemaining !== undefined &&
    beforeRemaining !== afterRemaining
      ? `Operation time remaining ${pluralize(beforeRemaining, 'week')} → ${pluralize(afterRemaining, 'week')}`
      : null,
  ].filter(Boolean)

  if (changes.length > 0) {
    return [`Since the previous report: ${changes.join(' · ')}.`, expiry].filter(Boolean).join(' ')
  }
  return expiry || 'Still unresolved. No reported change to status, stage or open-case deadline.'
}

function getCompletedReportEventWindow(game: GameState, week: number) {
  const closeIndex = game.events.findIndex(
    (event) => event.type === 'intel.report_generated' && event.payload.week === week
  )
  const previousCloseIndex = game.events.findIndex(
    (event) => event.type === 'intel.report_generated' && event.payload.week === week - 1
  )
  if (
    closeIndex < 0 ||
    (week > 1 && (previousCloseIndex < 0 || previousCloseIndex >= closeIndex))
  ) {
    return null
  }
  return game.events.slice(previousCloseIndex + 1, closeIndex).reverse()
}

function buildWeeklyFieldAgentHires(
  game: GameState,
  week: number
): FrontDeskLatestReportView['fieldAgentHires'] {
  const events = getCompletedReportEventWindow(game, week)
  if (!events) return { historyAvailable: false, hireCount: 0, hires: [] }

  let historyAvailable = true
  const hires = new Map<string, FrontDeskLatestReportView['fieldAgentHires']['hires'][number]>()
  for (const event of events) {
    if (event.type !== 'agent.hired') continue
    const { agentId, agentName, candidateId, recruitCategory, week: hireWeek } = event.payload
    if (recruitCategory !== 'agent' || hireWeek !== week) continue

    const agent = game.agents[agentId]
    // Legacy hydration can supply hire payload defaults. Match the linked Roster record.
    if (
      !agent ||
      game.staff[agentId] ||
      candidateId !== agentId ||
      agent.id !== agentId ||
      agent.name !== agentName ||
      agent.serviceRecord?.joinedWeek !== week ||
      !agent.history?.timeline.some(
        (entry) =>
          entry.eventType === 'agent.hired' && entry.week === week && entry.eventId === event.id
      )
    ) {
      historyAvailable = false
      continue
    }
    if (!hires.has(agentId)) {
      hires.set(agentId, {
        eventId: event.id,
        agentName: agent.name,
        agentHref: APP_ROUTES.agentDetail(agentId),
      })
    }
  }

  return {
    historyAvailable,
    hireCount: hires.size,
    hires: [...hires.values()].slice(0, MAX_QUEUE_DETAILS),
  }
}

function corroboratesInstructorHire(
  game: GameState,
  event: OperationEvent<'agent.hired'>,
  week: number
) {
  const { agentId, candidateId, agentName, recruitCategory } = event.payload
  const instructor = game.staff[agentId]
  // Imported events may have replacement IDs or names. Never use those as corroboration.
  return (
    recruitCategory === 'instructor' &&
    event.payload.week === week &&
    event.sourceSystem === 'agent' &&
    typeof event.id === 'string' &&
    /^evt-\d{6,}$/.test(event.id) &&
    event.id !== 'evt-000000' &&
    typeof agentId === 'string' &&
    agentId.trim() !== '' &&
    agentId.trim() === agentId &&
    candidateId === agentId &&
    !game.agents[agentId] &&
    instructor?.role === 'instructor' &&
    typeof agentName === 'string' &&
    agentName.trim() !== '' &&
    agentName.trim() === agentName &&
    agentName !== agentId &&
    !/^Agent \d+$/.test(agentName) &&
    instructor.name === agentName
  )
}

function indexHireEvidence(events: OperationEvent[]) {
  // A conflicting row invalidates both records, including duplicates renamed on import.
  const identities = new Map<string, number>()
  const records = new Map<string, number>()
  for (const event of events) {
    if (typeof event.id === 'string') {
      const id = event.id.replace(/-dup-\d+$/, '')
      records.set(id, (records.get(id) ?? 0) + 1)
    }
    if (event.type !== 'agent.hired') continue
    for (const key of new Set([event.payload.agentId, event.payload.candidateId])) {
      identities.set(key, (identities.get(key) ?? 0) + 1)
    }
  }
  return { identities, records }
}

function buildWeeklyInstructorHires(
  game: GameState,
  week: number,
  events: ReturnType<typeof getCompletedReportEventWindow>
): FrontDeskLatestReportView['instructorHires'] {
  const markers = game.events.filter(
    (event) =>
      event.type === 'intel.report_generated' &&
      (event.payload.week === week || event.payload.week === week - 1)
  )
  if (!events || markers.length !== (week === 1 ? 1 : 2)) {
    return { historyAvailable: false, hireCount: 0, hires: [] }
  }

  const intake = events.filter(
    (event): event is OperationEvent<'agent.hired'> =>
      event.type === 'agent.hired' &&
      (event.payload.recruitCategory === 'instructor' ||
        game.staff[event.payload.agentId]?.role === 'instructor' ||
        game.staff[event.payload.candidateId]?.role === 'instructor')
  )
  if (!intake.length) return { historyAvailable: true, hireCount: 0, hires: [] }

  // Only this week's hires can appear, but any retained event can dispute their identity.
  const { identities, records } = indexHireEvidence(game.events)
  // Use the same roster as the destination. A malformed staff record may be omitted there.
  const instructors = new Set(buildAcademyOverview(game).instructors.map(({ staffId }) => staffId))

  let historyAvailable = true
  const hires: FrontDeskLatestReportView['instructorHires']['hires'] = []
  for (const event of intake) {
    const { agentId, agentName } = event.payload
    if (
      records.get(event.id) !== 1 ||
      identities.get(agentId) !== 1 ||
      !instructors.has(agentId) ||
      !corroboratesInstructorHire(game, event, week)
    ) {
      historyAvailable = false
      continue
    }
    hires.push({ eventId: event.id, instructorName: agentName })
  }

  return { historyAvailable, hireCount: hires.length, hires: hires.slice(0, MAX_QUEUE_DETAILS) }
}

function buildWeeklySupportHires(
  game: GameState,
  week: number,
  events: ReturnType<typeof getCompletedReportEventWindow>
): FrontDeskLatestReportView['supportHires'] {
  const incomplete = { historyAvailable: false, hireCount: 0, hires: [] }
  if (!events) return incomplete
  const markers = game.events.filter(
    (event) =>
      event.type === 'intel.report_generated' &&
      (event.payload.week === week || event.payload.week === week - 1)
  )
  if (
    markers.length !== (week === 1 ? 1 : 2) ||
    markers.some((marker) => marker.sourceSystem !== 'intel' || !hasUniqueEventId(game, marker.id))
  )
    return incomplete

  // Match Agency's operational roster. It has no independent name or hire-time specialty.
  const capacity = deriveOperationalStaffCapacity(game)
  if (capacity.reason !== 'valid_roster') return incomplete
  const roster = new Set(
    Object.entries(capacity.byStaffId)
      .filter(([, contribution]) => contribution.specialty !== null)
      .map(([id]) => id)
  )
  const relevant = (event: OperationEvent): event is OperationEvent<'agent.hired'> =>
    event.type === 'agent.hired' &&
    (event.payload.recruitCategory === 'staff' ||
      roster.has(event.payload.agentId) ||
      roster.has(event.payload.candidateId))
  const intake = events.filter(relevant)
  // A same-week record outside the close markers cannot establish a hire or a quiet week.
  const reportedCount = game.events.filter(
    (event) => relevant(event) && event.payload.week === week
  ).length
  if (!intake.length) return { ...incomplete, historyAvailable: reportedCount === 0 }

  const { identities, records } = indexHireEvidence(game.events)
  const hires: FrontDeskLatestReportView['supportHires']['hires'] = []
  for (const event of intake) {
    const { agentId, agentName, candidateId, recruitCategory } = event.payload
    if (
      recruitCategory !== 'staff' ||
      event.payload.week !== week ||
      event.sourceSystem !== 'agent' ||
      !isRecordedIdentity(agentId, agentName) ||
      candidateId !== agentId ||
      game.agents[agentId] ||
      !roster.has(agentId) ||
      identities.get(agentId) !== 1 ||
      records.get(event.id) !== 1 ||
      !/^evt-\d{6,}$/.test(event.id) ||
      event.id === 'evt-000000'
    )
      continue
    hires.push({ eventId: event.id, recordedName: agentName })
  }
  const historyAvailable = intake.length === hires.length && reportedCount === hires.length
  return { historyAvailable, hireCount: hires.length, hires: hires.slice(0, MAX_QUEUE_DETAILS) }
}

type ResignationEvent = OperationEvent<'agent.resigned'>
type TrustEvent = OperationEvent<'agent.betrayed'>

function isRecordedIdentity(id: string | undefined, name: string | undefined) {
  return (
    typeof id === 'string' &&
    id.trim() === id &&
    id !== '' &&
    typeof name === 'string' &&
    name.trim() === name &&
    name !== '' &&
    name !== id &&
    !/^Agent \d+$/.test(name)
  )
}

function hasResignationRecord(game: GameState, event: ResignationEvent) {
  const { agentId, agentName, counterpartId, counterpartName, week } = event.payload
  const agent = game.agents[agentId]
  const counterpart = counterpartId && game.agents[counterpartId]
  if (
    agent?.status !== 'resigned' ||
    agent.id !== agentId ||
    agent.name !== agentName ||
    !isRecordedIdentity(agentId, agentName) ||
    game.staff[agentId] ||
    !counterpartId ||
    !counterpart ||
    counterpart.id !== counterpartId ||
    counterpartId === agentId ||
    counterpart.name !== counterpartName ||
    !isRecordedIdentity(counterpartId, counterpartName) ||
    game.staff[counterpartId]
  )
    return false

  const consequences = agent.trustConsequenceStack?.filter(
    (entry) => entry.consequenceType === 'resignation'
  )
  const history = agent.history?.timeline?.filter((entry) => entry.eventType === 'agent.resigned')
  return (
    consequences?.length === 1 &&
    consequences[0].reason === 'betrayal' &&
    consequences[0].pairAgentId === counterpartId &&
    consequences[0].triggeredWeek === week &&
    history?.length === 1 &&
    history[0].week === week &&
    history[0].eventId === event.id
  )
}

function matchesResignationCause(event: ResignationEvent, cause: TrustEvent) {
  // Import can supply the resignation reason. Require the producer's independent consequence.
  const { week, agentId, agentName, reason, counterpartId, counterpartName } = event.payload
  return (
    reason === 'trust_failure_cumulative' &&
    event.sourceSystem === 'agent' &&
    cause.sourceSystem === 'agent' &&
    cause.payload.week === week &&
    cause.payload.betrayerId === agentId &&
    cause.payload.betrayerName === agentName &&
    cause.payload.betrayedId === counterpartId &&
    cause.payload.betrayedName === counterpartName
  )
}

function missingResignationEvidence(game: GameState, week: number, verified: Set<string>) {
  return Object.values(game.agents).some(
    (agent) =>
      !verified.has(agent.id) &&
      (agent.trustConsequenceStack?.some(
        (entry) => entry.consequenceType === 'resignation' && entry.triggeredWeek === week
      ) ||
        agent.history?.timeline?.some(
          (entry) => entry.eventType === 'agent.resigned' && entry.week === week
        ))
  )
}

function buildWeeklyResignations(
  game: GameState,
  week: number,
  events: ReturnType<typeof getCompletedReportEventWindow>
): FrontDeskLatestReportView['resignations'] {
  const unavailable = { historyAvailable: false, count: 0, departures: [] }
  if (!events) return unavailable
  const markers = game.events.filter(
    (event) =>
      event.type === 'intel.report_generated' &&
      (event.payload.week === week || event.payload.week === week - 1)
  )
  if (
    markers.length !== (week === 1 ? 1 : 2) ||
    markers.some((marker) => marker.sourceSystem !== 'intel' || !hasUniqueEventId(game, marker.id))
  )
    return unavailable

  const resignations = game.events.filter((event) => event.type === 'agent.resigned')
  const causes = game.events.filter(
    (event): event is TrustEvent =>
      event.type === 'agent.betrayed' &&
      Array.isArray(event.payload.triggeredConsequences) &&
      event.payload.triggeredConsequences.includes('resignation')
  )
  const verified = new Set<string>()
  const departures: FrontDeskLatestReportView['resignations']['departures'] = []
  const current = events.filter((event) => event.type === 'agent.resigned')
  for (const event of current) {
    const { agentId, agentName } = event.payload
    const matching = causes.filter((cause) => cause.payload.betrayerId === agentId)
    // Window is newest first. Retained records outside it can dispute, never supply, a loss.
    if (
      event.payload.week !== week ||
      resignations.filter((other) => other.payload.agentId === agentId).length !== 1 ||
      matching.length !== 1 ||
      events.indexOf(matching[0]) <= events.indexOf(event) ||
      !matchesResignationCause(event, matching[0]) ||
      !hasResignationRecord(game, event) ||
      !hasUniqueEventId(game, event.id) ||
      !hasUniqueEventId(game, matching[0].id)
    )
      continue
    verified.add(agentId)
    departures.push({ eventId: event.id, agentName })
  }
  const historyAvailable =
    current.length === departures.length &&
    resignations.filter((event) => event.payload.week === week).length === departures.length &&
    causes.filter((event) => event.payload.week === week).length === departures.length &&
    !missingResignationEvidence(game, week, verified)
  return {
    historyAvailable,
    count: departures.length,
    departures: departures.slice(0, MAX_QUEUE_DETAILS),
  }
}

function hasUniqueEventId(game: GameState, id: string) {
  if (typeof id !== 'string' || !/^evt-\d{6,}$/.test(id) || id === 'evt-000000') return false
  // Hydration renames later copies. The first copy is also ambiguous.
  return (
    game.events.filter(
      (event) =>
        event.id === id || (typeof event.id === 'string' && event.id.startsWith(`${id}-dup-`))
    ).length === 1
  )
}

function canonicalEventSequence(id: string) {
  if (typeof id !== 'string') return undefined
  const sequence = Number(id.slice(4))
  return Number.isSafeInteger(sequence) && sequence > 0 && id === canonicalEventId(sequence)
    ? sequence
    : undefined
}

function canonicalEventId(sequence: number) {
  return `evt-${String(sequence).padStart(6, '0')}`
}

function precedesInjuryLoss(game: GameState, event: OperationEvent, loss: OperationEvent) {
  const earlier = canonicalEventSequence(event.id)
  const later = canonicalEventSequence(loss.id)
  return (
    earlier !== undefined &&
    later !== undefined &&
    earlier < later &&
    hasUniqueEventId(game, event.id)
  )
}

function contradictsInjuryLoss(
  game: GameState,
  event: OperationEvent,
  loss: OperationEvent<'equipment.instance_destroyed'>,
  afterLoss: boolean
) {
  const { instanceId, definitionId, week } = loss.payload
  switch (event.type) {
    case 'equipment.recovery_started':
    case 'equipment.recovery_completed':
      return event.payload.sourceEquipmentInstanceId === instanceId
    case 'equipment.instance_destroyed':
    case 'equipment.instance_reaggregated':
    case 'equipment.combat_stim_disposed':
    case 'equipment.combat_stim_reaggregated':
    case 'equipment.combat_stim_activated':
      return event.payload.instanceId === instanceId
    // These records require the same live copy. Earlier work on it is legitimate.
    case 'equipment.instance_materialized':
    case 'equipment.instance_condition_repaired':
    case 'equipment.containment_class_inspected':
    case 'equipment.containment_class_deficiency_recorded':
    case 'equipment.containment_class_stabilized':
    case 'equipment.instance_station_mutated':
    case 'equipment.containment_barrier_integrity_changed':
      return (
        event.payload.instanceId === instanceId &&
        (afterLoss ||
          event.payload.week > week ||
          event.payload.definitionId !== definitionId ||
          !precedesInjuryLoss(game, event, loss))
      )
    default:
      return false
  }
}

function hasSingleLossRecord(
  game: GameState,
  loss: OperationEvent<'equipment.instance_destroyed'>
) {
  const { instanceId } = loss.payload
  if (
    Object.hasOwn(game.equipmentInstances ?? {}, instanceId) ||
    isEquipmentInstanceClaimedForRecovery(game, instanceId)
  )
    return false

  let materialized = false
  let destroyed = false
  for (const event of game.events) {
    if (event === loss) {
      destroyed = true
      continue
    }
    if (contradictsInjuryLoss(game, event, loss, destroyed)) return false
    if (
      event.type === 'equipment.instance_materialized' &&
      event.payload.instanceId === instanceId
    ) {
      if (materialized) return false
      materialized = true
    }
  }
  return true
}

function firstInjuryLossSequence(
  game: GameState,
  week: number,
  event: OperationEvent<'agent.injured'>
) {
  const { agentId, agentName, severity } = event.payload
  const sequence = canonicalEventSequence(event.id)
  if (
    sequence !== undefined &&
    event.sourceSystem === 'agent' &&
    event.payload.week === week &&
    isRecordedIdentity(agentId, agentName) &&
    (severity === 'minor' || severity === 'moderate') &&
    hasUniqueEventId(game, event.id)
  )
    return sequence + 1
  return undefined
}

function injuryLossPayload(week: number, event: OperationEvent) {
  if (
    (event.type !== 'equipment.instance_destroyed' &&
      event.type !== 'equipment.combat_stim_disposed') ||
    event.payload.reason !== 'mission_injury' ||
    event.sourceSystem !== 'agent' ||
    event.payload.week !== week
  )
    return undefined
  const parsed = operationEventPayloadSchemas[event.type].safeParse(event.payload)
  return parsed.success ? parsed.data : undefined
}

// A repeated record outside this window can corroborate a step, never a displayed loss.
// Require the original ID, the loader's exact duplicate suffixes and identical validated payloads.
function matchesRepeatedLoss(
  game: GameState,
  events: readonly OperationEvent[],
  event: OperationEvent,
  expectedId: string,
  week: number
) {
  const matchesId = (record: OperationEvent) =>
    record.id === expectedId ||
    (typeof record.id === 'string' && record.id.startsWith(`${expectedId}-dup-`))
  if (!matchesId(event) || events.filter(matchesId).length !== 1) return false
  const copies = game.events.flatMap((copy, index) => (matchesId(copy) ? [{ copy, index }] : []))
  if (copies.length < 2 || copies[0].copy.id !== expectedId) return false
  const payload = JSON.stringify(injuryLossPayload(week, event))
  return copies.every(
    ({ copy, index }) =>
      (copy.id === expectedId || copy.id === `${expectedId}-dup-${index + 1}`) &&
      copy.type === event.type &&
      JSON.stringify(injuryLossPayload(week, copy)) === payload
  )
}

function injuryLossStep(
  game: GameState,
  events: readonly OperationEvent[],
  event: OperationEvent,
  week: number,
  sequence: number
) {
  if (!Number.isSafeInteger(sequence) || !injuryLossPayload(week, event)) return undefined
  const expectedId = canonicalEventId(sequence)
  if (event.id === expectedId && hasUniqueEventId(game, event.id)) return 'unique'
  return matchesRepeatedLoss(game, events, event, expectedId, week) ? 'repeated' : undefined
}

// Mission resolution emits an injury followed immediately by its loss records.
// The loss payload has no carrier ID, so report copies at week level only.
function recordedInjuryLosses(game: GameState, week: number, events: readonly OperationEvent[]) {
  const losses: FrontDeskLatestReportView['staffInjuries']['equipmentLosses'] = []
  if (
    !Number.isInteger(week) ||
    week < 1 ||
    week >= game.week ||
    events.some((event) => event.type === 'intel.report_generated') ||
    !hasUniqueReportMarker(game, week) ||
    (week > 1 && !hasUniqueReportMarker(game, week - 1))
  )
    return losses

  let nextSequence: number | undefined
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i]
    if (event.type === 'agent.injured') {
      nextSequence = firstInjuryLossSequence(game, week, event)
      continue
    }
    if (nextSequence === undefined) continue
    const step = injuryLossStep(game, events, event, week, nextSequence)
    if (!step) {
      nextSequence = undefined
      continue
    }
    nextSequence += 1
    if (
      step === 'unique' &&
      event.type === 'equipment.instance_destroyed' &&
      hasSingleLossRecord(game, event)
    ) {
      losses.push({ eventId: event.id, name: event.payload.definitionName })
    }
  }
  return losses.reverse()
}

type StimActivation = OperationEvent<'equipment.combat_stim_activated'>
type StimExpiry = OperationEvent<'equipment.combat_stim_overdrive_expired'>

function matchesStimResponder(game: GameState, expiry: StimExpiry) {
  const { agentId, agentName, instanceId, activationId, caseId, recoveryDebt } = expiry.payload
  const agent = game.agents[agentId]
  const overdrive = agent?.overdrive
  const source = overdrive?.source
  return (
    isRecordedIdentity(agentId, agentName) &&
    agent?.id === agentId &&
    agent.name === agentName &&
    overdrive?.active === false &&
    overdrive.remainingPhases === 0 &&
    overdrive.recoveryDebt === recoveryDebt &&
    source?.kind === 'combat_stim' &&
    source.activationId === activationId &&
    source.equipmentInstanceId === instanceId &&
    source.caseId === caseId
  )
}

function validStimActivation(activation: StimActivation) {
  const dose = activation.payload
  return (
    activation.sourceSystem === 'agent' &&
    operationEventPayloadSchemas[activation.type].safeParse(dose).success &&
    isSafeEquipmentInstanceId(dose.instanceId) &&
    dose.activationId ===
      `combat-stim-${dose.instanceId}-dose-${COMBAT_STIM_CAPACITY - dose.dosesAfter}`
  )
}

// Lockout follows the responder. A transferred copy may spend its second dose before close.
function coherentStimCopy(
  game: GameState,
  dose: StimActivation,
  events: readonly OperationEvent[],
  previousClose: number,
  close: number
) {
  const uses = game.events.filter(
    (event): event is StimActivation =>
      event.type === 'equipment.combat_stim_activated' &&
      event.payload.instanceId === dose.payload.instanceId
  )
  if (uses.length === 1) return validStimActivation(dose)
  if (uses.length !== COMBAT_STIM_CAPACITY || !uses.every(validStimActivation)) return false
  const [first, second] = uses
  const firstId = canonicalEventSequence(first.id)
  const secondId = canonicalEventSequence(second.id)
  if (
    firstId === undefined ||
    secondId === undefined ||
    firstId >= secondId ||
    first.payload.week > second.payload.week ||
    first.payload.dosesAfter !== second.payload.dosesBefore
  )
    return false
  if (first.payload.week !== second.payload.week) {
    return first === dose
      ? secondId > close && !events.includes(second)
      : firstId < previousClose && !events.includes(first)
  }
  return (
    first.payload.agentId !== second.payload.agentId &&
    previousClose < firstId &&
    secondId < close &&
    bothDosesBeforeExpiry(events, first, second, secondId)
  )
}

function bothDosesBeforeExpiry(
  events: readonly OperationEvent[],
  first: StimActivation,
  second: StimActivation,
  secondId: number
) {
  if (!events.includes(first) || !events.includes(second)) return false

  // The window is newest first. Both activations precede the week-close expiries,
  // which are emitted in responder order, independent of activation order.
  const lastUse = events.indexOf(second)
  return events.every(
    (event, index) =>
      event.type !== 'equipment.combat_stim_overdrive_expired' ||
      event.payload.instanceId !== second.payload.instanceId ||
      (index < lastUse && (canonicalEventSequence(event.id) ?? 0) > secondId)
  )
}

function matchesStimDose(activation: StimActivation, expiry: StimExpiry) {
  const dose = activation.payload
  const debt = expiry.payload
  return (
    expiry.sourceSystem === 'agent' &&
    operationEventPayloadSchemas[expiry.type].safeParse(debt).success &&
    dose.activationId === debt.activationId &&
    dose.instanceId === debt.instanceId &&
    dose.week === debt.week &&
    dose.agentId === debt.agentId &&
    dose.agentName === debt.agentName &&
    dose.caseId === debt.caseId &&
    debt.recoveryDebt === OVERDRIVE_RECOVERY_DEBT_DURATION
  )
}

function reportMarkerSequence(game: GameState, week: number) {
  const marker = game.events.find(
    (event) => event.type === 'intel.report_generated' && event.payload.week === week
  )
  if (!marker || !hasUniqueReportMarker(game, week)) return undefined
  return canonicalEventSequence(marker.id)
}

function recordedStimDose(
  game: GameState,
  expiry: StimExpiry,
  previousClose: number,
  close: number
) {
  const { activationId, week, agentId } = expiry.payload
  const related = game.events.filter(
    (event): event is StimActivation | StimExpiry =>
      (event.type === 'equipment.combat_stim_activated' ||
        event.type === 'equipment.combat_stim_overdrive_expired') &&
      (event.payload.activationId === activationId ||
        (event.payload.week === week && event.payload.agentId === agentId))
  )
  const [dose, end] = related
  if (related.length !== 2 || dose.type !== 'equipment.combat_stim_activated' || end !== expiry)
    return null
  const startId = canonicalEventSequence(dose.id)
  const endId = canonicalEventSequence(expiry.id)
  if (
    startId === undefined ||
    endId === undefined ||
    startId <= previousClose ||
    startId >= endId ||
    endId >= close ||
    !hasUniqueEventId(game, dose.id) ||
    !hasUniqueEventId(game, expiry.id)
  )
    return null
  return matchesStimDose(dose, expiry) && matchesStimResponder(game, expiry) ? dose : null
}

function buildWeeklyStimRecovery(
  game: GameState,
  week: number,
  events: ReturnType<typeof getCompletedReportEventWindow>
) {
  if (
    !events ||
    week < 1 ||
    week !== game.week - 1 ||
    events.some((event) => event.type === 'intel.report_generated')
  )
    return []
  const previousClose = week === 1 ? 0 : reportMarkerSequence(game, week - 1)
  const close = reportMarkerSequence(game, week)
  if (previousClose === undefined || close === undefined) return []
  return events.flatMap((event) => {
    if (event.type !== 'equipment.combat_stim_overdrive_expired' || event.payload.week !== week)
      return []
    const dose = recordedStimDose(game, event, previousClose, close)
    if (
      !dose ||
      !events.includes(dose) ||
      !coherentStimCopy(game, dose, events, previousClose, close)
    )
      return []
    return [
      {
        eventId: event.id,
        agentName: event.payload.agentName,
        agentHref: APP_ROUTES.agentDetail(event.payload.agentId),
        ticks: event.payload.recoveryDebt,
      },
    ]
  })
}

function buildWeeklyStaffInjuries(
  game: GameState,
  week: number
): FrontDeskLatestReportView['staffInjuries'] {
  const events = getCompletedReportEventWindow(game, week)
  if (!events)
    return { historyAvailable: false, injuries: [], additionalInjuries: [], equipmentLosses: [] }

  const injuries = new Map<string, FrontDeskStaffInjury>()
  for (const event of events) {
    if (event.type !== 'agent.injured' || event.payload.week !== week) continue

    const { agentId, agentName, severity } = event.payload
    const agent = game.agents[agentId]
    injuries.set(event.id, {
      eventId: event.id,
      agentName,
      severity,
      agentHref: agent?.id === agentId ? APP_ROUTES.agentDetail(agentId) : null,
    })
  }

  const records = [...injuries.values()]
  return {
    historyAvailable: true,
    injuries: records.slice(0, MAX_QUEUE_DETAILS),
    additionalInjuries: records.slice(MAX_QUEUE_DETAILS),
    equipmentLosses: recordedInjuryLosses(game, week, events),
  }
}

type TrainingRecord = OperationEvent<
  'progression.xp_gained' | 'agent.promoted' | 'agent.training_completed'
>

// These three event payloads contain only scalar fields. The agent's separately stored log must
// corroborate the exact report sequence, including the queue, XP totals and positive award.
function matchesTrainingRecord(record: TrainingRecord, logged: OperationEvent | undefined) {
  return (
    logged?.id === record.id &&
    logged.type === record.type &&
    logged.timestamp === record.timestamp &&
    Object.entries(record.payload).every(
      ([key, value]) => Reflect.get(logged.payload, key) === value
    )
  )
}

function hasTrainingLevelGain(
  xp: OperationEvent<'progression.xp_gained'>['payload'],
  promotion: OperationEvent<'agent.promoted'>['payload']
) {
  // Hydration can fill a missing total with the gain and a missing previous level with 1.
  // Require a distinct prior XP balance and verify both levels against the progression owner.
  const { xpAmount, totalXp, level, levelsGained } = xp
  return (
    Number.isSafeInteger(xpAmount) &&
    Number.isSafeInteger(totalXp) &&
    xpAmount > 0 &&
    totalXp > xpAmount &&
    getLevelForXp(totalXp - xpAmount) === promotion.previousLevel &&
    getLevelForXp(totalXp) === level &&
    level === promotion.newLevel &&
    levelsGained === level - promotion.previousLevel &&
    levelsGained > 0 &&
    promotion.levelsGained === levelsGained &&
    promotion.skillPointsGranted === levelsGained
  )
}

function describeTrainingAdvancement(
  game: GameState,
  week: number,
  events: OperationEvent[],
  index: number,
  completion: OperationEvent<'agent.training_completed'>
): string | null {
  // The completed report window is newest first. Training emits XP, promotion, then completion.
  const promotion = events[index + 1]
  const xp = events[index + 2]
  if (promotion?.type !== 'agent.promoted' || xp?.type !== 'progression.xp_gained') return null

  const { agentId, agentName, trainingId, trainingName } = completion.payload
  const agent = game.agents[agentId]
  const logs = agent?.history?.logs
  if (
    !logs ||
    agent.id !== agentId ||
    agent.name !== agentName ||
    week >= game.week ||
    getTrainingProgram(trainingId)?.name !== trainingName ||
    xp.payload.reason !== `${trainingName} completed` ||
    !hasTrainingLevelGain(xp.payload, promotion.payload)
  ) {
    return null
  }

  const end = logs.findIndex((record) => record.id === completion.id)
  const supported = [completion, promotion, xp].every(
    (record, offset) =>
      record.payload.week === week + 1 &&
      record.payload.agentId === agentId &&
      record.payload.agentName === agentName &&
      matchesTrainingRecord(record, logs[end - offset])
  )
  if (!supported) return null

  const { previousLevel, newLevel, skillPointsGranted } = promotion.payload
  return `Level ${previousLevel} → ${newLevel} · ${pluralize(skillPointsGranted, 'skill point')} earned`
}

function buildWeeklyStaffTrainingDigest(
  game: GameState,
  week: number
): FrontDeskLatestReportView['staffTraining'] {
  const events = getCompletedReportEventWindow(game, week)
  if (!events) return { historyAvailable: false, completionCount: 0, completions: [] }

  const completions = new Map<
    string,
    FrontDeskLatestReportView['staffTraining']['completions'][number]
  >()
  // Training can use the incoming week during close. The report markers bound the interval.
  for (const [index, event] of events.entries()) {
    if (event.type !== 'agent.training_completed') continue
    const { queueId, agentId, agentName, trainingId, trainingName } = event.payload
    // Team drills emit one completion per participant using the same event type.
    if (getTrainingProgram(trainingId)?.scope !== 'agent' || completions.has(queueId)) continue
    completions.set(queueId, {
      eventId: event.id,
      agentName,
      trainingName,
      advancement: describeTrainingAdvancement(game, week, events, index, event),
      agentHref: game.agents[agentId] ? APP_ROUTES.agentDetail(agentId) : null,
    })
  }

  return {
    historyAvailable: true,
    completionCount: completions.size,
    completions: [...completions.values()].slice(0, MAX_QUEUE_DETAILS),
  }
}

function buildWeeklyCoachingAssignments(
  game: GameState,
  week: number
): FrontDeskLatestReportView['coachingAssignments'] {
  const events = getCompletedReportEventWindow(game, week)
  if (!events) return { historyAvailable: false, instructorCount: 0, assignments: [] }

  const assignments = new Map<
    string,
    FrontDeskLatestReportView['coachingAssignments']['assignments'][number]
  >()
  for (const event of events) {
    if (event.type !== 'agent.instructor_assigned' || event.payload.week !== week) continue
    const { staffId, instructorName, agentName } = event.payload
    if (!assignments.has(staffId)) {
      assignments.set(staffId, { eventId: event.id, instructorName, agentName })
    }
  }

  return {
    historyAvailable: true,
    instructorCount: assignments.size,
    assignments: [...assignments.values()].slice(0, MAX_QUEUE_DETAILS),
  }
}

function buildWeeklyRelationshipDigest(
  game: GameState,
  week: number
): FrontDeskLatestReportView['relationships'] {
  const closeIndex = game.events.findIndex(
    (event) => event.type === 'intel.report_generated' && event.payload.week === week
  )
  const previousCloseIndex = game.events.findIndex(
    (event) => event.type === 'intel.report_generated' && event.payload.week === week - 1
  )
  const changes = new Map<string, FrontDeskLatestReportView['relationships']['changes'][number]>()
  for (let index = closeIndex - 1; index > previousCloseIndex; index--) {
    const event = game.events[index]!
    if (event.type !== 'agent.relationship_changed') continue
    const {
      agentId,
      counterpartId,
      week: eventWeek,
      previousValue,
      nextValue,
      reason,
    } = event.payload
    // Close settles the clock before applying completed team drills, which use the incoming week.
    const belongsToReport = eventWeek === week || (reason === 'training' && eventWeek === week + 1)
    if (!belongsToReport || previousValue === nextValue || reason === 'passive_drift') continue

    const agent = game.agents[agentId]
    const counterpart = game.agents[counterpartId]
    if (
      (agent?.status !== 'active' && agent?.status !== 'recovering') ||
      (counterpart?.status !== 'active' && counterpart?.status !== 'recovering')
    )
      continue

    const directionId = JSON.stringify([agentId, counterpartId])
    if (changes.has(directionId)) continue
    changes.set(directionId, {
      directionId,
      label: `${agent.name} toward ${counterpart.name}`,
      comparison: `${previousValue.toFixed(2)} → ${nextValue.toFixed(2)}`,
      cause: reason.replace(/_/g, ' '),
      eventId: event.id,
    })
  }

  return {
    historyAvailable:
      closeIndex >= 0 &&
      (week === 1 || (previousCloseIndex >= 0 && previousCloseIndex < closeIndex)),
    directionCount: changes.size,
    changes: [...changes.values()].slice(0, MAX_QUEUE_DETAILS),
  }
}

function hasUniqueReportMarker(game: GameState, week: number) {
  const markers = game.events.filter(
    (event) => event.type === 'intel.report_generated' && event.payload.week === week
  )
  const marker = markers[0]
  return (
    markers.length === 1 && marker?.sourceSystem === 'intel' && hasUniqueEventId(game, marker.id)
  )
}

function clearanceUpdate(game: GameState, week: number) {
  if (!hasUniqueReportMarker(game, week) || (week > 1 && !hasUniqueReportMarker(game, week - 1))) {
    return null
  }
  const events = getCompletedReportEventWindow(game, week)
  if (!events || events.some((event) => event.type === 'intel.report_generated')) return null
  const updates = events.filter((event) => event.type === 'agency.containment_updated')
  const update = updates[0]
  if (
    updates.length !== 1 ||
    update?.sourceSystem !== 'system' ||
    update.payload.week !== week ||
    !hasUniqueEventId(game, update.id) ||
    game.events.some(
      (event) =>
        event.type === 'agency.containment_updated' &&
        event.payload.week === week &&
        event !== update
    )
  ) {
    return null
  }
  return update
}

function hasUniqueReportNoteId(report: WeeklyReport, id: string) {
  if (typeof id !== 'string' || !id.trim()) return false
  // Hydration trims IDs and renames the later collision. Neither copy can establish the change.
  const identity = id.trim()
  const renamed = /-dup-[1-9]\d*$/
  if (renamed.test(identity)) return false
  return (
    report.notes.filter(
      (entry) => typeof entry.id === 'string' && entry.id.trim().replace(renamed, '') === identity
    ).length === 1
  )
}

function recordedClearance(game: GameState, week: number) {
  const reports = game.reports.filter((entry) => entry.week === week)
  const report = reports[0]
  if (reports.length !== 1 || !report) return null
  const notes = report.notes.filter((note) => note.type === 'agency.containment_updated')
  const note = notes[0]
  if (notes.length !== 1 || !note || !hasUniqueReportNoteId(report, note.id)) return null
  const update = clearanceUpdate(game, week)
  if (!update) return null
  const { clearanceLevelBefore: before, clearanceLevelAfter: after } = update.payload
  if (
    !Number.isSafeInteger(after) ||
    after < 1 ||
    after > Math.max(1, game.config.clearanceThresholds.length) ||
    note.metadata?.clearanceLevelAfter !== after ||
    note.metadata.containmentDelta !== update.payload.containmentDelta ||
    note.metadata.fundingDelta !== update.payload.fundingDelta
  ) {
    return null
  }
  return { before, after, eventId: update.id }
}

function buildWeeklyClearanceDigest(
  game: GameState,
  week: number
): FrontDeskLatestReportView['clearance'] {
  if (week < 1 || week !== game.week - 1) return null
  const current = recordedClearance(game, week)
  if (!current) return null
  if (week === 1) return { status: 'initial', after: current.after }

  // Hydration can default a missing before level to 1. Compare two recorded closes.
  const previous = recordedClearance(game, week - 1)
  if (!previous || previous.after !== current.before) return null
  if (previous.after === current.after) return { status: 'steady', after: current.after }
  return { status: 'changed', ...current }
}

function buildWeeklyContainmentDigest(
  game: GameState,
  week: number
): FrontDeskLatestReportView['containment'] {
  const closeIndex = game.events.findIndex(
    (event) => event.type === 'intel.report_generated' && event.payload.week === week
  )
  const previousCloseIndex = game.events.findIndex(
    (event) => event.type === 'intel.report_generated' && event.payload.week === week - 1
  )
  if (
    closeIndex < 0 ||
    (week > 1 && (previousCloseIndex < 0 || previousCloseIndex >= closeIndex))
  ) {
    return { status: 'incomplete' }
  }

  // The week label alone cannot distinguish events recorded after the report.
  for (let index = closeIndex - 1; index > previousCloseIndex; index--) {
    const event = game.events[index]!
    if (event.type !== 'agency.containment_updated' || event.payload.week !== week) continue
    const { containmentRatingBefore: before, containmentRatingAfter: recordedAfter } = event.payload
    if (!Number.isFinite(before) || !Number.isFinite(recordedAfter)) return { status: 'incomplete' }
    // Save hydration can restore the unclamped sum. Honor the week-close rating bounds.
    const after = clamp(recordedAfter, 0, 100)
    if (before !== after) return { status: 'changed', before, after, eventId: event.id }
  }

  return { status: 'quiet' }
}

function buildWeeklyFundingDigest(
  game: GameState,
  week: number
): FrontDeskLatestReportView['funding'] {
  const update = getCompletedReportEventWindow(game, week)?.find(
    (event) => event.type === 'agency.containment_updated' && event.payload.week === week
  )
  if (update?.type !== 'agency.containment_updated') return { status: 'incomplete' }

  const { fundingBefore: before, fundingAfter: after } = update.payload
  if (!Number.isFinite(before) || !Number.isFinite(after)) return { status: 'incomplete' }
  if (before === after) return { status: 'unchanged' }
  return { status: 'changed', before, after, eventId: update.id }
}

function getRecordedTeamFatigue(report: WeeklyReport) {
  return (report.teamStatus ?? []).filter(
    (entry): entry is typeof entry & { fatigueBand: FatigueBand } =>
      Number.isFinite(entry.avgFatigue) &&
      entry.avgFatigue >= 0 &&
      entry.avgFatigue <= 100 &&
      entry.fatigueBand !== undefined &&
      entry.fatigueBand === getReportFatigueBand(entry.avgFatigue)
  )
}

function buildWeeklyTeamFatigue(
  game: GameState,
  report: WeeklyReport,
  previousReport: WeeklyReport | undefined
): FrontDeskLatestReportView['teamFatigue'] {
  // Import can enrich reports for the current campaign week from live teams.
  if (!Number.isInteger(report.week) || report.week < 1 || report.week >= game.week) {
    return { historyAvailable: false, affectedCount: 0, uncertainTeams: [], teams: [] }
  }

  const recorded = getRecordedTeamFatigue(report)
  // Only starter IDs identify the same squad across reports. Created squad IDs can be reused.
  const previous = new Map(
    report.week > 1 && previousReport?.week === report.week - 1
      ? getRecordedTeamFatigue(previousReport)
          .filter((entry) => STARTER_TEAM_IDS.has(entry.teamId))
          .map((entry) => [entry.teamId, entry])
      : []
  )
  const candidates = recorded.filter((entry) => {
    if (entry.fatigueBand !== 'steady') return true
    const prior = previous.get(entry.teamId)
    return prior !== undefined && prior.fatigueBand !== 'steady'
  })

  // Hydration can turn an unavailable average into zero, indistinguishable from a real zero.
  const uncertainTeams = candidates
    .filter((entry) => entry.avgFatigue === 0)
    .map((entry) => entry.teamName ?? 'Unnamed team')
  const affected = candidates.filter((entry) => entry.avgFatigue > 0)
  // Sort only the filtered copy. Valid steady averages follow both pressure bands.
  affected.sort(
    (left, right) => right.avgFatigue - left.avgFatigue || left.teamId.localeCompare(right.teamId)
  )

  return {
    historyAvailable: recorded.length > 0,
    affectedCount: affected.length,
    uncertainTeams,
    teams: affected.slice(0, MAX_QUEUE_DETAILS).map((entry) => ({
      id: entry.teamId,
      name: entry.teamName ?? 'Unnamed team',
      band: entry.fatigueBand,
      average: entry.avgFatigue,
      previousAverage: previous.get(entry.teamId)?.avgFatigue ?? null,
      currentHref:
        STARTER_TEAM_IDS.has(entry.teamId) && Object.hasOwn(game.teams, entry.teamId)
          ? APP_ROUTES.teamDetail(entry.teamId)
          : null,
    })),
  }
}

function buildLatestReportView(game: GameState): FrontDeskLatestReportView | null {
  const latest = getLatestReportSummary(game)

  if (!latest) {
    return null
  }

  const { report, score } = latest
  const previousReport = game.reports
    .slice()
    .reverse()
    .find((entry) => entry.week === report.week - 1)
  const reportEvents =
    report.week < game.week ? getCompletedReportEventWindow(game, report.week) : null
  // Use current Cases board identities and compare only their recorded report fields.
  const unresolvedCases = Object.values(game.cases)
    .filter((currentCase) => currentCase.status !== 'resolved')
    .sort(
      (left, right) =>
        Number(right.status === 'open') - Number(left.status === 'open') ||
        left.deadlineRemaining - right.deadlineRemaining ||
        left.id.localeCompare(right.id)
    )

  return {
    week: report.week,
    href: APP_ROUTES.reportDetail(report.week),
    score,
    summary: `${report.resolvedCases.length} resolved, ${report.unresolvedTriggers.length} unresolved ${
      report.unresolvedTriggers.length === 1 ? 'trigger' : 'triggers'
    }, ${report.spawnedCases.length} ${
      report.spawnedCases.length === 1 ? 'spawned case' : 'spawned cases'
    }`,
    detail: `Avg Fatigue ${report.avgFatigue} / Max Stage ${report.maxStage} / RNG Before ${report.rngStateBefore} -> ${report.rngStateAfter}`,
    containment: buildWeeklyContainmentDigest(game, report.week),
    clearance: buildWeeklyClearanceDigest(game, report.week),
    funding: buildWeeklyFundingDigest(game, report.week),
    fieldAgentHires: buildWeeklyFieldAgentHires(game, report.week),
    instructorHires: buildWeeklyInstructorHires(game, report.week, reportEvents),
    supportHires: buildWeeklySupportHires(game, report.week, reportEvents),
    resignations: buildWeeklyResignations(game, report.week, reportEvents),
    stimRecovery: buildWeeklyStimRecovery(game, report.week, reportEvents),
    staffInjuries: buildWeeklyStaffInjuries(game, report.week),
    staffTraining: buildWeeklyStaffTrainingDigest(game, report.week),
    coachingAssignments: buildWeeklyCoachingAssignments(game, report.week),
    teamFatigue: buildWeeklyTeamFatigue(game, report, previousReport),
    relationships: buildWeeklyRelationshipDigest(game, report.week),
    unresolvedCaseCount: unresolvedCases.length,
    unresolvedCases: unresolvedCases.slice(0, MAX_QUEUE_DETAILS).map((currentCase) => {
      const isOpen = currentCase.status === 'open'
      let timing: string | null = null
      if (isOpen) {
        timing = `${pluralize(currentCase.deadlineRemaining, 'week')} remaining to act`
      } else if (currentCase.weeksRemaining !== undefined) {
        timing = `Current operation: ${pluralize(currentCase.weeksRemaining, 'week')} remaining`
      }
      return {
        id: currentCase.id,
        title: currentCase.title,
        status: STATUS_LABELS[currentCase.status],
        timing,
        change: describeCaseCarryover(
          currentCase.id,
          report,
          previousReport,
          game.week,
          reportEvents
        ),
        href: `${APP_ROUTES.cases}?case=${encodeURIComponent(currentCase.id)}`,
        action: isOpen ? 'Review triage' : 'Review active operation',
      }
    }),
  }
}

export function buildCourierNetworkCapacityOpportunityCard(
  report: CapabilityGapReport
): FrontDeskCourierCapacityOpportunityView | null {
  if (!report.unresolved || report.gapKind === 'none') {
    return null
  }

  const sharedFields = {
    id: 'courier-network-capacity-gap' as const,
    capacityLine: `Current ${report.current} · Immediate floor ${report.required} · Structural target ${report.desiredFuture}`,
    mitigationLabels: report.mitigationHooks.map((hook) => hook.label),
    primaryHref: APP_ROUTES.marketsSuppliers,
    primaryLinkLabel: 'Review procurement backlog',
    secondaryHref: APP_ROUTES.agency,
    secondaryLinkLabel: 'Review agency funding',
    guidanceNote:
      'These mitigations are planning labels only. Use existing procurement, agency funding, and weekly progression flows already in the sim.',
  }

  if (report.gapKind === 'below_required') {
    return {
      ...sharedFields,
      title: 'Courier network below immediate floor',
      summary:
        'Logistics support is under the baseline immediate floor. Reduce lockouts, exposure residue drag, budget strain, and pending procurement pressure where you can.',
      gapKindLabel: 'Below immediate floor',
      tone: 'danger',
    }
  }

  if (report.gapKind === 'below_desired_only') {
    return {
      ...sharedFields,
      title: 'Courier network below structural target',
      summary:
        'The immediate logistics floor is met, but overall courier network support remains under the structural baseline for this scenario.',
      gapKindLabel: 'Below structural target',
      tone: 'warning',
    }
  }

  return null
}

export function buildProcurementPressureOpportunityCard(
  game: GameState,
  estimate = fabricationEstimates(game)[0] ?? ''
): FrontDeskProcurementPressureOpportunityView | null {
  const fundingPressure = assessFundingPressure(game)
  const fundingState = getCanonicalFundingState(game)
  const backlog = getProcurementBacklog(fundingState)
  const pendingBacklog = backlog.filter((entry) => entry.status === 'pending')
  const staleRequestIds = new Set(fundingPressure.staleProcurementRequestIds)
  const staleBacklog = pendingBacklog.filter((entry) => staleRequestIds.has(entry.requestId))
  const activeFabrication = game.productionQueue

  if (
    staleBacklog.length === 0 &&
    pendingBacklog.length === 0 &&
    activeFabrication.length === 0 &&
    !fundingPressure.constrained &&
    !fundingPressure.severeConstraint
  ) {
    return null
  }

  const listingsByItemId = new Map(
    getProcurementListings(game).map((listing) => [listing.itemId, listing.itemName])
  )
  const formatBacklogEntry = (entry: (typeof pendingBacklog)[number]) =>
    listingsByItemId.get(entry.itemId) ?? entry.itemId
  const tone: FrontDeskNoticeTone =
    staleBacklog.length > 0 || fundingPressure.severeConstraint ? 'danger' : 'warning'
  const severityLabel =
    staleBacklog.length > 0
      ? 'Stale backlog'
      : fundingPressure.severeConstraint
        ? 'Severe pressure'
        : fundingPressure.constrained
          ? 'Budget pressure'
          : 'Queued'

  return {
    id: 'procurement-pressure',
    title:
      staleBacklog.length > 0
        ? 'Procurement backlog needs attention'
        : fundingPressure.constrained
          ? 'Procurement pressure is constraining operations'
          : 'Procurement queue has open follow-through',
    summary: `${pluralize(pendingBacklog.length, 'supplier request')} pending, ${pluralize(
      staleBacklog.length,
      'stale request'
    )}, ${pluralize(activeFabrication.length, 'fabrication order')} active. Budget pressure ${
      fundingPressure.budgetPressure
    }/4.`,
    severityLabel,
    tone,
    details: uniqueBounded(
      [
        staleBacklog.length > 0
          ? `${staleBacklog
              .slice(0, 2)
              .map(formatBacklogEntry)
              .join(', ')} have exceeded the expected supplier handoff window.`
          : '',
        pendingBacklog.length > 0
          ? `${pendingBacklog
              .slice(0, 2)
              .map(formatBacklogEntry)
              .join(', ')} remain in the procurement backlog.`
          : '',
        estimate,
        fundingPressure.constrained
          ? `Funding signal: ${fundingPressure.reasonCodes[0] ?? `budget-pressure:${fundingPressure.budgetPressure}`}.`
          : '',
      ],
      MAX_PRESSURE_DETAILS
    ),
    primaryHref: APP_ROUTES.marketsSuppliers,
    primaryLinkLabel: 'Open procurement',
    ...(activeFabrication.length > 0
      ? {
          secondaryHref: APP_ROUTES.fabrication,
          secondaryLinkLabel: 'Open fabrication',
        }
      : {}),
  }
}

function getDeferredTriageLink(
  game: GameState,
  lead: FrontDeskReport['missionRouting'][number] | undefined
) {
  if (lead?.routingStateLabel !== 'Deferred') return

  // A routing deferral alone does not mean Cases has a player choice to clear.
  const { missionId } = lead
  const mission = game.missionRouting?.missions[missionId]
  const currentCase = game.cases[missionId]
  if (
    mission?.playerDisposition !== 'defer' ||
    !isMissionTriageDispositionActive(mission, game.week) ||
    currentCase?.id !== missionId ||
    currentCase.status === 'resolved' ||
    isOperationalMajorIncidentCase(currentCase) ||
    currentCase.assignedTeamIds.some((id) => game.teams[id])
  ) {
    return
  }

  return {
    href: `${APP_ROUTES.cases}?case=${encodeURIComponent(missionId)}`,
    title: lead.missionTitle,
  }
}

export function buildStaffingReadinessOpportunityCard(
  game: GameState,
  operationsReport: FrontDeskReport = getFrontDeskReport(game)
): FrontDeskStaffingReadinessOpportunityView | null {
  const attritionPressure = assessAttritionPressure(game)
  const hardBlockedReadiness = operationsReport.deploymentReadiness.filter(
    (entry) => entry.hardBlockers.length > 0
  )
  const blockedOrDeferredRouting = operationsReport.missionRouting.filter(
    (entry) => entry.routingStateLabel === 'Blocked' || entry.routingStateLabel === 'Deferred'
  )

  if (
    attritionPressure.staffingGap === 0 &&
    hardBlockedReadiness.length === 0 &&
    blockedOrDeferredRouting.length === 0
  ) {
    return null
  }

  const blockedRoutingCount = blockedOrDeferredRouting.filter(
    (entry) => entry.routingStateLabel === 'Blocked'
  ).length
  const tone: FrontDeskNoticeTone =
    attritionPressure.severeConstraint || hardBlockedReadiness.length > 0 || blockedRoutingCount > 0
      ? 'danger'
      : 'warning'
  const leadReadiness = hardBlockedReadiness[0]
  const leadRouting = blockedOrDeferredRouting[0]
  const deferredTriage = getDeferredTriageLink(game, leadRouting)

  return {
    id: 'staffing-readiness-pressure',
    title:
      attritionPressure.staffingGap > 0
        ? 'Staffing gap is pressuring readiness'
        : hardBlockedReadiness.length > 0
          ? 'Readiness blockers need team review'
          : 'Mission routing is deferred by readiness pressure',
    summary: `${pluralize(attritionPressure.staffingGap, 'staffing gap')}, ${pluralize(
      hardBlockedReadiness.length,
      'hard-blocked team pairing'
    )}, ${pluralize(blockedOrDeferredRouting.length, 'blocked or deferred mission')}.`,
    tone,
    details: uniqueBounded(
      [
        attritionPressure.staffingGap > 0
          ? `${pluralize(attritionPressure.staffingGap, 'operative')} need replacement coverage before the roster is fully staffed.`
          : '',
        leadReadiness
          ? `${leadReadiness.teamName} -> ${leadReadiness.missionTitle}: ${leadReadiness.hardBlockers.join(', ')}.`
          : '',
        leadRouting
          ? `${leadRouting.routingStateLabel}: ${leadRouting.missionTitle} / ${leadRouting.dominantFactorLabel}.`
          : '',
        attritionPressure.reasonCodes[0]
          ? `Attrition signal: ${attritionPressure.reasonCodes[0]}.`
          : '',
      ],
      MAX_PRESSURE_DETAILS
    ),
    href: APP_ROUTES.teams,
    linkLabel: 'Open teams',
    ...(deferredTriage ? { deferredTriage } : {}),
    ...(attritionPressure.staffingGap > 0
      ? {
          secondaryHref: APP_ROUTES.recruitment,
          secondaryLinkLabel: 'Open recruitment',
        }
      : {}),
  }
}

const TAG_CONFLICT_GROUPS: ReadonlyArray<{
  id: 'authority' | 'criminal' | 'occult' | 'civilian'
  label: string
  tags: readonly string[]
}> = [
  {
    id: 'authority',
    label: 'Authority',
    tags: ['authority', 'police', 'government', 'institution'],
  },
  { id: 'criminal', label: 'Criminal', tags: ['criminal', 'smuggling', 'gang', 'blackmarket'] },
  { id: 'occult', label: 'Occult', tags: ['occult', 'cult', 'ritual', 'esoteric'] },
  { id: 'civilian', label: 'Civilian', tags: ['civilian', 'public', 'community', 'witness'] },
]

const VALUE_STREAM_GROUPS: ReadonlyArray<{ label: string; tags: readonly string[] }> = [
  { label: 'Public legitimacy', tags: ['public', 'civilian', 'authority', 'community'] },
  { label: 'Cover integrity', tags: ['covert', 'cover', 'infiltration', 'smuggling'] },
  { label: 'Funding', tags: ['funding', 'procurement', 'resource', 'supply'] },
  { label: 'Evidence quality', tags: ['evidence', 'intel', 'signal', 'verification'] },
  { label: 'Doctrine risk', tags: ['occult', 'cult', 'ritual', 'classified'] },
]

function hasAnyTag(haystack: readonly string[], needles: readonly string[]) {
  return needles.some((needle) => haystack.includes(needle))
}

type TagConflictRegionCandidate = {
  regionTag: string
  regionCases: Array<NonNullable<GameState['cases'][string]>>
  mergedTags: string[]
  presentGroups: Array<(typeof TAG_CONFLICT_GROUPS)[number]>
}

function compareTagConflictRegionCandidates(
  left: TagConflictRegionCandidate,
  right: TagConflictRegionCandidate
) {
  const groupDelta = right.presentGroups.length - left.presentGroups.length
  if (groupDelta !== 0) {
    return groupDelta
  }

  const caseDelta = right.regionCases.length - left.regionCases.length
  if (caseDelta !== 0) {
    return caseDelta
  }

  return left.regionTag.localeCompare(right.regionTag)
}

function buildTagConflictValueStreamOpportunityCardFromCandidate(
  candidate: TagConflictRegionCandidate
): FrontDeskTagConflictValueStreamOpportunityView {
  const { regionTag, regionCases, mergedTags, presentGroups } = candidate
  const conflictLabel = `${presentGroups[0]!.label} vs ${presentGroups[1]!.label}`
  const scoredStreams = VALUE_STREAM_GROUPS.map((stream) => ({
    label: stream.label,
    score: stream.tags.filter((tag) => mergedTags.includes(tag)).length,
  })).sort((left, right) => right.score - left.score || left.label.localeCompare(right.label))
  const valueStreamLabel =
    scoredStreams[0]!.score > 0 ? scoredStreams[0]!.label : 'Evidence quality'

  return {
    id: 'tag-conflict-value-stream',
    title: 'Town-tag conflict lead requires routing',
    summary: `${regionTag} carries a deterministic ${conflictLabel.toLowerCase()} tag conflict. Surface it as a ${valueStreamLabel.toLowerCase()} lead before it diffuses into low-signal queue noise.`,
    tone: presentGroups.length >= 3 ? 'danger' : 'warning',
    conflictLabel,
    valueStreamLabel,
    details: uniqueBounded(
      [
        `${pluralize(regionCases.length, 'open case')} share the ${regionTag} region tag.`,
        `Conflict lane: ${conflictLabel}.`,
        `Lead value stream: ${valueStreamLabel}.`,
      ],
      MAX_PRESSURE_DETAILS
    ),
    primaryHref: APP_ROUTES.cases,
    primaryLinkLabel: 'Open cases',
    secondaryHref: APP_ROUTES.report,
    secondaryLinkLabel: 'Open report',
  }
}

export function buildStrategicActionBudgetOpportunityCard(
  game: GameState
): FrontDeskStrategicActionBudgetOpportunityView | null {
  const projection = projectStrategicActionBudget(game)
  if (!projection.constrained || !projection.leadLane) {
    return null
  }

  const tone: FrontDeskNoticeTone =
    projection.deficit >= 2 || projection.totalBudget === 0 ? 'danger' : 'warning'
  const severityLabel =
    projection.totalBudget === 0
      ? 'Budget exhausted'
      : projection.deficit >= 2
        ? 'Severe shortfall'
        : 'Constrained'

  return {
    id: 'strategic-action-budget',
    title: 'Strategic action budget is constrained',
    summary: `${projection.leadLane.label} deployments are competing for a support pool that cannot cover every committed field action this week. Re-prioritize before the weekly tick assigns support shortfalls.`,
    pressureLaneLabel: projection.leadLane.label,
    budgetLine: `Support pool ${projection.totalBudget} · ${pluralize(projection.committedDemand, 'committed deployment')} · ${pluralize(projection.deficit, 'projected shortfall')}`,
    severityLabel,
    tone,
    details: uniqueBounded(
      [
        `Lead pressure lane: ${projection.leadLane.label} (${projection.leadLane.score} deployment${projection.leadLane.score === 1 ? '' : 's'}).`,
        projection.pressureLanes[1]
          ? `Next lane: ${projection.pressureLanes[1].label} (${projection.pressureLanes[1].score}).`
          : '',
        projection.remainingBudget === 0
          ? 'No discretionary support remains after committed deployments.'
          : `${projection.remainingBudget} support unit${projection.remainingBudget === 1 ? '' : 's'} remain before the pool is exhausted.`,
      ],
      MAX_PRESSURE_DETAILS
    ),
    primaryHref: APP_ROUTES.agency,
    primaryLinkLabel: 'Open agency',
    secondaryHref: APP_ROUTES.teams,
    secondaryLinkLabel: 'Open teams',
  }
}

export function buildTagConflictValueStreamOpportunityCard(
  game: GameState
): FrontDeskTagConflictValueStreamOpportunityView | null {
  const openCases = Object.values(game.cases).filter(
    (currentCase) => currentCase.status !== 'resolved'
  )
  const casesByRegion = new Map<string, typeof openCases>()
  for (const currentCase of openCases) {
    if (!currentCase.regionTag) continue
    const existing = casesByRegion.get(currentCase.regionTag) ?? []
    existing.push(currentCase)
    casesByRegion.set(currentCase.regionTag, existing)
  }

  const rankedCandidates = [...casesByRegion.entries()]
    .filter(([, regionCases]) => regionCases.length >= 2)
    .map(([regionTag, regionCases]) => {
      const mergedTags = [...new Set(regionCases.flatMap((currentCase) => currentCase.tags))].sort(
        (left, right) => left.localeCompare(right)
      )
      const presentGroups = TAG_CONFLICT_GROUPS.filter((group) => hasAnyTag(mergedTags, group.tags))
      return { regionTag, regionCases, mergedTags, presentGroups }
    })
    .filter((candidate) => candidate.presentGroups.length >= 2)
    .sort(compareTagConflictRegionCandidates)

  const lead = rankedCandidates[0]
  if (!lead) {
    return null
  }

  return buildTagConflictValueStreamOpportunityCardFromCandidate(lead)
}

function formatHubDistrictLabel(districtKey: string) {
  return districtKey.replace(/_/g, ' ')
}

function formatHubConfidenceLabel(confidence: number) {
  return `${Math.round(confidence * 100)}% confidence`
}

function hubOpportunityTone(
  accessState?: 'allowed' | 'blocked' | 'risky' | 'costly',
  misleading?: boolean
): FrontDeskNoticeTone {
  if (accessState === 'blocked') return 'danger'
  if (accessState === 'risky' || misleading) return 'warning'
  if (accessState === 'costly') return 'warning'
  return 'info'
}

function hubRumorTone(misleading?: boolean, filtered?: boolean): FrontDeskNoticeTone {
  if (misleading) return 'warning'
  if (filtered) return 'info'
  return 'info'
}

export function buildHubOpportunityLeadCard(
  game: GameState
): FrontDeskHubOpportunityLeadView | null {
  const hub = generateHubState(game)
  const opportunity = hub.opportunities[0]
  if (!opportunity) return null

  const details = uniqueBounded(
    [
      `District: ${formatHubDistrictLabel(hub.districtKey)}.`,
      opportunity.misleading ? 'Signal may be misleading — verify before acting.' : '',
    ].filter((line) => line.length > 0),
    MAX_PRESSURE_DETAILS
  )

  return {
    id: opportunity.id,
    title: opportunity.label,
    summary: opportunity.detail,
    tone: hubOpportunityTone(opportunity.accessState, opportunity.misleading),
    factionId: opportunity.factionId,
    confidenceLabel: formatHubConfidenceLabel(opportunity.confidence),
    statusLabel: opportunity.accessState,
    statusDetail: opportunity.accessExplanation,
    misleading: opportunity.misleading === true,
    details,
    primaryHref: APP_ROUTES.factions,
    primaryLinkLabel: 'Open factions',
    secondaryHref: APP_ROUTES.report,
    secondaryLinkLabel: 'Open report',
  }
}

export function buildHubRumorLeadCard(game: GameState): FrontDeskHubRumorLeadView | null {
  const hub = generateHubState(game)
  const rumor = hub.rumors[0]
  if (!rumor) return null

  const details = uniqueBounded(
    [
      `District: ${formatHubDistrictLabel(hub.districtKey)}.`,
      rumor.filtered ? 'Social filtering may be suppressing parts of this lead.' : '',
      rumor.misleading ? 'Treat as potentially misleading until corroborated.' : '',
    ].filter((line) => line.length > 0),
    MAX_PRESSURE_DETAILS
  )

  return {
    id: rumor.id,
    title: rumor.label,
    summary: rumor.detail,
    tone: hubRumorTone(rumor.misleading, rumor.filtered),
    confidenceLabel: formatHubConfidenceLabel(rumor.confidence),
    misleading: rumor.misleading === true,
    filtered: rumor.filtered === true,
    details,
    primaryHref: APP_ROUTES.factions,
    primaryLinkLabel: 'Open factions',
    secondaryHref: APP_ROUTES.report,
    secondaryLinkLabel: 'Open report',
  }
}

export function getFrontDeskHubView(game: GameState): FrontDeskHubView {
  const shell = buildShellStatusBarView(game)
  const agency = buildAgencySummary(game)
  const global = getGlobalStateMetrics(game)
  const briefing = getFrontDeskBriefingView(game)
  const operationsReport = getFrontDeskReport(game)
  const attritionPressure = assessAttritionPressure(game)
  const rulesSummary = buildCampaignRulesSummary(game)
  const estimates = fabricationEstimates(game)
  const earliestEstimate = estimates[0] ?? ''
  const firstDossier =
    game.week === 1 ? selectAgencyEstablishmentFirstDossier(game, { openOnly: true }) : null

  return {
    weekLabel: `Week ${game.week} / Active cap ${game.config.maxActiveCases}`,
    cycleLabel: `Year ${shell.currentYear} / ${shell.currentSeason} / ${shell.weeksSinceStart} weeks elapsed`,
    campaignSummary: briefing.directorMessage,
    campaignDetailLines: [
      `${agency.activeOperations.activeCases} open operation(s), ${agency.activeOperations.inProgressCases} active deployment(s), ${agency.activeOperations.openOperationSlots} slot(s) free.`,
      `Agency tier ${agency.ranking.tier} / Reputation ${agency.reputation} / Rank ${agency.ranking.score}.`,
      `Containment ${agency.containmentRating} / Clearance ${agency.clearanceLevel} / Pressure ${agency.pressure.level} (${agency.pressure.score}) / Current year ${global.year}.`,
      attritionPressure.staffingGap > 0
        ? `${pluralize(attritionPressure.staffingGap, 'staffing gap')} are active in the roster.`
        : 'Roster coverage is currently holding without a staffing gap.',
    ],
    quickLinks: buildQuickLinks(game),
    statCards: buildStatCards(game),
    briefing,
    activePressureSummary: operationsReport.weeklySummary.summary,
    dominantPressureLabel: operationsReport.weeklySummary.dominantPressureLabel,
    activePressureDetails: uniqueBounded(
      [
        operationsReport.weeklySummary.budgetPressureSummary,
        operationsReport.weeklySummary.attritionPressureSummary,
        operationsReport.weeklySummary.intelConfidenceSummary,
        ...(operationsReport.weeklySummary.crossSessionAttritionContinuitySummary
          ? [operationsReport.weeklySummary.crossSessionAttritionContinuitySummary]
          : []),
        ...(operationsReport.weeklySummary.rotatingRosterContinuitySummary
          ? [operationsReport.weeklySummary.rotatingRosterContinuitySummary]
          : []),
        ...(operationsReport.weeklySummary.deploymentMomentumSummary
          ? [operationsReport.weeklySummary.deploymentMomentumSummary]
          : []),
        ...operationsReport.weeklySummary.details,
      ],
      MAX_PRESSURE_DETAILS
    ),
    signals: shell.signals,
    queueCards: buildQueueCards(game, briefing, estimates, operationsReport),
    recentItems: buildRecentItems(game),
    recentOutcomes: operationsReport.recentOutcomes.slice(0, 2),
    firstDossier: firstDossier
      ? {
          title: firstDossier.title,
          summary: firstDossier.routingExplanation.summary,
          intelSummary: `${pluralize(firstDossier.deadlineRemaining, 'week')} remaining · Intel confidence ${Math.round(firstDossier.intel.confidence * 100)}%`,
          href: `${APP_ROUTES.cases}?case=${encodeURIComponent(firstDossier.caseId)}`,
        }
      : null,
    attentionItems: buildAttentionItems(game, briefing, operationsReport),
    teamStatus: buildTeamStatusViews(game),
    procurementSnapshot: buildProcurementSnapshot(game, earliestEstimate),
    standingSummary: buildStandingSummary(game),
    latestReport: buildLatestReportView(game),
    courierCapacityOpportunity: buildCourierNetworkCapacityOpportunityCard(
      buildCourierNetworkCapacityGapReport(game)
    ),
    procurementPressureOpportunity: buildProcurementPressureOpportunityCard(game, earliestEstimate),
    staffingReadinessOpportunity: buildStaffingReadinessOpportunityCard(game, operationsReport),
    strategicActionBudgetOpportunity: buildStrategicActionBudgetOpportunityCard(game),
    tagConflictValueStreamOpportunity: buildTagConflictValueStreamOpportunityCard(game),
    hubOpportunityLead: buildHubOpportunityLeadCard(game),
    hubRumorLead: buildHubRumorLeadCard(game),
    campaignRulesSummary: {
      title: 'Campaign profile & rules ledger',
      headline: rulesSummary.headline,
      lines: rulesSummary.lines,
      compatibilitySummary: rulesSummary.compatibilitySummary,
      activeModuleLabels: rulesSummary.activeModuleLabels,
    },
  }
}
