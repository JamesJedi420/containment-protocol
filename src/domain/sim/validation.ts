import { createStartingState } from '../../data/startingState'
import { isAgentAttritionUnavailable } from '../agent/attrition'
import { getCurrentCampaignRulesLedger, getResolvedDifficultyRunConfiguration } from '../campaignLedger'
import { resolveDifficultyRunConfiguration } from '../difficultyProfileResolver'
import type { DifficultyResolveInput } from '../difficultyProfileResolver'
import { assessFundingPressure } from '../funding'
import { recomputeMissionRouting, routeMission } from '../missionIntakeRouting'
import {
  type CaseInstance,
  type GameState,
  type MissionPriorityBand,
  type WeeklyDirectiveId,
  type WeeklyReport,
} from '../models'
import { getTeamAssignedCaseId, normalizeGameState } from '../teamSimulation'
import { projectStrategicActionBudget } from '../strategicActionBudgetProjection'
import { queryStaffTimeAllocation } from '../staffTimeAllocation'
import { advanceWeek } from './advanceWeek'
import { assignTeam } from './assign'

const VALIDATION_NOTE_BASE = 1_800_000_000
const BASELINE_REFERENCE_STATE = createStartingState()
const BASELINE_FUNDING_REFERENCE = BASELINE_REFERENCE_STATE.funding
const BASELINE_ROSTER_REFERENCE = Object.keys(BASELINE_REFERENCE_STATE.agents).length

const PRIORITY_SORT_ORDER: Record<MissionPriorityBand, number> = {
  critical: 0,
  high: 1,
  normal: 2,
  low: 3,
}

export type SimulationValidationScenarioId =
  | 'baseline'
  | 'low-intel'
  | 'high-escalation'
  | 'high-budget-pressure'
  | 'high-attrition'
  | 'mixed-pressure'

export type ValidationPressureSource =
  | 'stable'
  | 'case-load'
  | 'intel'
  | 'escalation'
  | 'budget'
  | 'attrition'

export type ValidationPressureScoreMap = Record<Exclude<ValidationPressureSource, 'stable'>, number>

export interface CurrentSimulationPressureSummary {
  unresolvedCaseCount: number
  attritionPressureCount: number
  budgetPressure: number
  escalationBurden: number
  intelConfidence: number
  pressureScores: ValidationPressureScoreMap
  dominantPressureSource: Exclude<ValidationPressureSource, 'stable'>
  dominantFactor: Exclude<ValidationPressureSource, 'stable'>
}

export interface SimulationValidationWeekSnapshot {
  week: number
  unresolvedCaseCount: number
  attritionPressureCount: number
  budgetPressure: number
  escalationBurden: number
  intelConfidence: number
  missionSuccesses: number
  missionPartials: number
  missionFailures: number
  missionUnresolved: number
  pressureScores: ValidationPressureScoreMap
  dominantPressureSource: Exclude<ValidationPressureSource, 'stable'>
  dominantFactor: Exclude<ValidationPressureSource, 'stable'>
  majorFailure: boolean
  gameOver: boolean
}

export interface SimulationValidationSummary {
  scenarioId: SimulationValidationScenarioId
  label: string
  weeksSimulated: number
  endedByGameOver: boolean
  weekOfFirstMajorFailure: number | null
  dominantPressureSource: ValidationPressureSource
  dominantFactor: ValidationPressureSource
  unresolvedCaseCountTrend: number[]
  attritionTrend: number[]
  budgetPressureTrend: number[]
  escalationTrend: number[]
  intelConfidenceTrend: number[]
  missionOutcomeCounts: {
    success: number
    partial: number
    fail: number
    unresolved: number
  }
}

export interface SimulationValidationRun {
  scenarioId: SimulationValidationScenarioId
  label: string
  initialState: GameState
  finalState: GameState
  weekly: SimulationValidationWeekSnapshot[]
  summary: SimulationValidationSummary
}

export interface SimulationValidationScenarioDefinition {
  id: SimulationValidationScenarioId
  label: string
  maxWeeks: number
}

/** Internal inspection only; this is not filtered player knowledge. */
export interface SimulationValidationTelemetryEvent {
  schemaVersion: 8
  audience: 'internal-validation'
  source: 'simulation-validation-weekly-snapshot'
  phase: 'after-week-close'
  scenarioId: SimulationValidationScenarioId
  /** One-based within this scenario run, including its final game-over week. */
  sequence: number
  /** Conditions after harness assignment, immediately before advancing time. */
  advanceInput: ReturnType<typeof captureSimulationValidationAdvanceInput>
  /** Detached consumer-owned copy of the existing validation snapshot. */
  snapshot: SimulationValidationWeekSnapshot
  /** Recorded mission-result components only; null means snapshots are unavailable. */
  missionResults: ReturnType<typeof captureSimulationValidationMissionResults>
  productionQueue: ReturnType<typeof captureValidationProductionQueue>
  /** Existing report verification state after close, not reconciled player truth. */
  informationReports: ReturnType<typeof captureSimulationValidationInformationReports>
}

/** Preserve the production owner's queue order. Removal alone does not prove completion. */
function captureValidationProductionQueue(state: GameState) {
  return state.productionQueue.map(({ id, recipeId, remainingWeeks }) => ({
    id,
    recipeId,
    remainingWeeks,
  }))
}

/** Copy the intake owner's provenance and verification state without interpreting it. */
export function captureSimulationValidationInformationReports(state: GameState) {
  if (state.informationIntakeReports === undefined) return null
  return structuredClone(
    Object.values(state.informationIntakeReports)
      .map((report) => ({
        id: report.id,
        topicRef: report.topicRef,
        initialSourceClass: report.initialSourceClass,
        credibility: report.credibility,
        plausibility: report.plausibility,
        rumorRisk: report.rumorRisk,
        verificationStatus: report.verificationStatus,
        confidenceScore: report.confidenceScore,
        corroborationHistory: report.corroborationHistory,
        contradictionHistory: report.contradictionHistory,
        retainedDespiteContradiction: report.retainedDespiteContradiction,
      }))
      .sort((left, right) => compareTelemetryIds(left.id, right.id))
  )
}

/** Copy recorded result components without recalculating rewards or consequences. */
export function captureSimulationValidationMissionResults(report: WeeklyReport | undefined) {
  if (!report?.caseSnapshots) return null
  return structuredClone(
    Object.values(report.caseSnapshots)
      .flatMap((snapshot) => {
        const result = snapshot.missionResult
        if (!result) return []
        return [
          {
            caseId: result.caseId,
            outcome: result.outcome,
            rewards: result.rewards,
            penalties: result.penalties,
            injuries: result.injuries,
            fatalities: result.fatalities ?? null,
            spawnedConsequences: result.spawnedConsequences,
          },
        ]
      })
      .sort((left, right) => compareTelemetryIds(left.caseId, right.caseId))
  )
}

/** Internal validation observation; never use this as filtered player knowledge. */
export function captureSimulationValidationAdvanceInput(state: GameState) {
  return {
    phase: 'before-week-close' as const,
    week: state.week,
    funding: state.funding,
    actionBudget: projectStrategicActionBudget(state),
    difficulty: structuredClone(getResolvedDifficultyRunConfiguration(state)),
    missionIntake: captureValidationMissionIntake(state),
    staffTime: captureValidationStaffTime(state),
    productionQueue: captureValidationProductionQueue(state),
    informationReports: captureSimulationValidationInformationReports(state),
    committedOperations: Object.values(state.cases)
      .filter(
        (currentCase) =>
          currentCase.status === 'in_progress' && currentCase.assignedTeamIds.length > 0
      )
      .map((currentCase) => ({
        caseId: currentCase.id,
        templateId: currentCase.templateId,
        contract: currentCase.contract
          ? {
              templateId: currentCase.contract.templateId ?? null,
              riskLevel: currentCase.contract.riskLevel ?? null,
            }
          : null,
        assignedTeamIds: [...currentCase.assignedTeamIds].sort(compareTelemetryIds),
      }))
      .sort((left, right) => compareTelemetryIds(left.caseId, right.caseId)),
  }
}

/** Observe the allocation owner's query without deriving personnel eligibility here. */
function captureValidationStaffTime(state: GameState) {
  const query = queryStaffTimeAllocation(state)
  const { headcount, available, assigned, effectiveCapacity, reason } = query.capacity
  return structuredClone({
    unavailable: query.unavailable,
    capacity: { headcount, available, assigned, effectiveCapacity, reason },
    availableIds: query.availableIds,
    active: query.active,
    usableCommitmentIds: query.usableCommitmentIds,
  })
}

/** Observe recorded routing context; never recompute or silently refresh it. */
function captureValidationMissionIntake(state: GameState) {
  if (!state.missionRouting) return null
  return structuredClone({
    orderedMissionIds: state.missionRouting.orderedMissionIds,
    missions: Object.values(state.missionRouting.missions)
      .map((mission) => ({
        missionId: mission.missionId,
        routingState: mission.routingState,
        priority: mission.priority,
        deadlineRemaining: mission.deadlineRemaining,
        priorityReasonCodes: mission.priorityReasonCodes,
        routingBlockers: mission.routingBlockers,
        playerDisposition: mission.playerDisposition ?? null,
        lastTriageWeek: mission.lastTriageWeek ?? null,
        lastRoutedWeek: mission.lastRoutedWeek ?? null,
      }))
      .sort((left, right) => compareTelemetryIds(left.missionId, right.missionId)),
  })
}

// Code-unit ordering for canonical identifiers, independent of host locale.
function compareTelemetryIds(left: string, right: string) {
  if (left < right) return -1
  if (left > right) return 1
  return 0
}

export interface SimulationValidationOptions {
  /** Detached typed fixture input before scenario setup; not a save import or player-action replay. */
  startingState?: GameState
  /** Explicit harness configuration; omission preserves the existing starting-state binding. */
  difficulty?: DifficultyResolveInput
  /** Opt-in synchronous observer. Errors propagate to the validation caller. */
  onSnapshot?: (event: SimulationValidationTelemetryEvent) => void
}

interface InternalSimulationValidationScenario extends SimulationValidationScenarioDefinition {
  setup?: (state: GameState) => GameState
  beforeWeek?: (state: GameState, weekIndex: number) => GameState
  selectDirective?: (state: GameState, weekIndex: number) => WeeklyDirectiveId | null
}

function roundTo(value: number, digits = 2) {
  return Number(value.toFixed(digits))
}

function setFunding(state: GameState, funding: number): GameState {
  return {
    ...state,
    funding,
    agency: {
      ...(state.agency ?? {
        containmentRating: state.containmentRating,
        clearanceLevel: state.clearanceLevel,
        funding,
      }),
      funding,
    },
  }
}

function mapUnresolvedCases(
  state: GameState,
  mapper: (currentCase: CaseInstance) => CaseInstance
): GameState {
  return {
    ...state,
    cases: Object.fromEntries(
      Object.entries(state.cases).map(([caseId, currentCase]) => [
        caseId,
        currentCase.status === 'resolved' ? currentCase : mapper(currentCase),
      ])
    ),
  }
}

function applyCampaignIntelPressure(
  state: GameState,
  intelConfidence: number,
  intelUncertainty: number
): GameState {
  return mapUnresolvedCases(state, (currentCase) => ({
    ...currentCase,
    intelConfidence,
    intelUncertainty,
    intelLastUpdatedWeek: Math.max(0, state.week - 3),
  }))
}

function applyBaselineValidationBuffer(state: GameState): GameState {
  return mapUnresolvedCases(state, (currentCase) => ({
    ...currentCase,
    deadlineRemaining: currentCase.deadlineRemaining + 3,
    weeksRemaining:
      currentCase.weeksRemaining === undefined ? undefined : currentCase.weeksRemaining + 2,
  }))
}

function applyCampaignEscalationPressure(state: GameState): GameState {
  return {
    ...mapUnresolvedCases(state, (currentCase) => ({
      ...currentCase,
      stage: Math.max(currentCase.stage, 3),
      escalationLevel: Math.max(currentCase.escalationLevel ?? 0, 2),
      threatDrift: Math.max(currentCase.threatDrift ?? 0, 1),
      timePressure: Math.max(currentCase.timePressure ?? 0, 1),
      deadlineRemaining: Math.min(currentCase.deadlineRemaining, 1),
      onUnresolved: {
        ...currentCase.onUnresolved,
        stageDelta: Math.max(currentCase.onUnresolved.stageDelta ?? 0, 2),
        deadlineResetWeeks: Math.min(currentCase.onUnresolved.deadlineResetWeeks ?? 1, 1),
      },
    })),
    globalPressure: Math.max(state.globalPressure ?? 0, 96),
  }
}

function applyCampaignAttritionPressure(state: GameState): GameState {
  const preferredAgentIds = ['a_ava', 'a_kellan', 'a_sato']
  const eligibleAgentIds = Object.keys(state.agents)
    .filter((id) => !['dead', 'resigned'].includes(state.agents[id].status))
    .sort(compareTelemetryIds)
  const agentIdsToStress = [
    ...preferredAgentIds.filter((id) => eligibleAgentIds.includes(id)),
    ...eligibleAgentIds.filter((id) => !preferredAgentIds.includes(id)),
  ].slice(0, 3)

  return {
    ...mapUnresolvedCases(
      {
        ...state,
        config: {
          ...state.config,
          durationModel: 'attrition',
          attritionPerWeek: 8,
        },
      },
      (currentCase) => ({
        ...currentCase,
        durationWeeks: currentCase.durationWeeks + 1,
        weeksRemaining: (currentCase.weeksRemaining ?? currentCase.durationWeeks) + 1,
        difficulty: {
          combat: currentCase.difficulty.combat + 8,
          investigation: currentCase.difficulty.investigation + 8,
          utility: currentCase.difficulty.utility + 8,
          social: currentCase.difficulty.social + 8,
        },
      })
    ),
    agents: Object.fromEntries(
      Object.entries(state.agents).map(([agentId, agent]) => {
        if (agent.status === 'dead' || agent.status === 'resigned') {
          return [agentId, agent]
        }
        if (!agentIdsToStress.includes(agentId)) {
          return [agentId, { ...agent, fatigue: Math.min(100, agent.fatigue + 10) }]
        }

        return [
          agentId,
          {
            ...agent,
            fatigue: Math.min(100, agent.fatigue + 22),
            status: 'recovering',
            assignment: { state: 'recovery', startedWeek: state.week - 1, teamId: agent.assignment?.teamId },
            recoveryStatus: { state: 'recovering', sinceWeek: state.week - 1 },
            trauma: {
              traumaLevel: Math.max(agent.trauma?.traumaLevel ?? 0, 2),
              traumaTags: [...new Set([...(agent.trauma?.traumaTags ?? []), 'validation-stress'])],
              lastEventWeek: state.week - 1,
            },
          },
        ]
      })
    ),
  }
}

function applyCampaignBudgetPressure(state: GameState): GameState {
  return setFunding(
    {
      ...state,
      config: {
        ...state.config,
        fundingBasePerWeek: 2,
        fundingPerResolution: 4,
        fundingPenaltyPerFail: 14,
        fundingPenaltyPerUnresolved: 18,
      },
    },
    18
  )
}

const INTERNAL_SCENARIOS: readonly InternalSimulationValidationScenario[] = [
  {
    id: 'baseline',
    label: 'Baseline campaign progression',
    maxWeeks: 12,
    setup: applyBaselineValidationBuffer,
  },
  {
    id: 'low-intel',
    label: 'Low-intel campaign',
    maxWeeks: 12,
    setup: (state) => applyCampaignIntelPressure(state, 0.18, 0.82),
    beforeWeek: (state) => applyCampaignIntelPressure(state, 0.18, 0.82),
  },
  {
    id: 'high-escalation',
    label: 'High-escalation campaign',
    maxWeeks: 12,
    setup: applyCampaignEscalationPressure,
    beforeWeek: applyCampaignEscalationPressure,
  },
  {
    id: 'high-budget-pressure',
    label: 'High-budget-pressure campaign',
    maxWeeks: 12,
    setup: applyCampaignBudgetPressure,
  },
  {
    id: 'high-attrition',
    label: 'High-attrition campaign',
    maxWeeks: 12,
    setup: applyCampaignAttritionPressure,
  },
  {
    id: 'mixed-pressure',
    label: 'Mixed-pressure campaign',
    maxWeeks: 12,
    setup: (state) =>
      applyCampaignBudgetPressure(
        applyCampaignAttritionPressure(applyCampaignEscalationPressure(applyCampaignIntelPressure(state, 0.16, 0.84)))
      ),
    beforeWeek: (state) =>
      applyCampaignEscalationPressure(applyCampaignIntelPressure(state, 0.16, 0.84)),
  },
] as const

function getScenarioById(scenarioId: SimulationValidationScenarioId) {
  const scenario = INTERNAL_SCENARIOS.find((entry) => entry.id === scenarioId)
  if (!scenario) {
    throw new Error(`Unknown simulation validation scenario: ${scenarioId}`)
  }

  return scenario
}

function countUnresolvedCases(state: GameState) {
  return Object.values(state.cases).filter((currentCase) => currentCase.status !== 'resolved').length
}

function getAverageIntelConfidence(state: GameState) {
  const activeCases = Object.values(state.cases).filter((currentCase) => currentCase.status !== 'resolved')
  if (activeCases.length === 0) {
    return 1
  }

  return roundTo(
    activeCases.reduce((sum, currentCase) => sum + (currentCase.intelConfidence ?? 1), 0) /
      activeCases.length,
    2
  )
}

function getAverageFatigue(state: GameState) {
  const agents = Object.values(state.agents)
  if (agents.length === 0) {
    return 0
  }

  return Math.round(agents.reduce((sum, agent) => sum + agent.fatigue, 0) / agents.length)
}

function countAttritionPressureAgents(state: GameState) {
  return Object.values(state.agents).filter((agent) => {
    if (isAgentAttritionUnavailable(agent)) {
      return true
    }

    if (agent.status === 'dead' || agent.status === 'resigned' || agent.status === 'injured' || agent.status === 'recovering') {
      return true
    }

    if (agent.assignment?.state === 'recovery') {
      return true
    }

    return agent.recoveryStatus?.state === 'recovering' || agent.recoveryStatus?.state === 'incapacitated'
  }).length
}

export function computeBudgetPressureIndex(funding: number) {
  if (funding <= 0) {
    return 4
  }

  if (funding <= Math.round(BASELINE_FUNDING_REFERENCE * 0.25)) {
    return 3
  }

  if (funding <= Math.round(BASELINE_FUNDING_REFERENCE * 0.5)) {
    return 2
  }

  if (funding <= Math.round(BASELINE_FUNDING_REFERENCE * 0.75)) {
    return 1
  }

  return 0
}

function getEscalationBurden(state: GameState) {
  const activeCaseBurden = Object.values(state.cases)
    .filter((currentCase) => currentCase.status !== 'resolved')
    .reduce(
      (sum, currentCase) =>
        sum +
        Math.max(0, currentCase.escalationLevel ?? 0) +
        Math.max(0, currentCase.threatDrift ?? 0) +
        Math.max(0, currentCase.timePressure ?? 0),
      0
    )
  const ambientPressureBurden = Math.round(Math.max(0, state.globalPressure ?? 0) / 8)

  return (
    (state.globalEscalationLevel ?? 0) +
    (state.globalThreatDrift ?? 0) +
    (state.globalTimePressure ?? 0) +
    activeCaseBurden +
    ambientPressureBurden
  )
}

function buildPressureScores(
  state: GameState,
  unresolvedCaseCount: number,
  attritionPressureCount: number,
  budgetPressure: number,
  escalationBurden: number,
  intelConfidence: number
): ValidationPressureScoreMap {
  const activeCaseCap = Math.max(1, state.config.maxActiveCases)

  return {
    'case-load': roundTo(unresolvedCaseCount / activeCaseCap, 2),
    escalation: roundTo(escalationBurden / 12, 2),
    budget: roundTo(budgetPressure / 3, 2),
    attrition: roundTo(attritionPressureCount / Math.max(3, Math.ceil(BASELINE_ROSTER_REFERENCE / 3)), 2),
    intel:
      unresolvedCaseCount === 0
        ? 0
        : roundTo((1 - intelConfidence) / 0.75, 2),
  }
}

function getDominantPressureSource(
  scores: ValidationPressureScoreMap
): Exclude<ValidationPressureSource, 'stable'> {
  return (Object.entries(scores).sort(([leftSource, leftScore], [rightSource, rightScore]) => {
    if (leftScore !== rightScore) {
      return rightScore - leftScore
    }

    return leftSource.localeCompare(rightSource)
  })[0]?.[0] ?? 'case-load') as Exclude<ValidationPressureSource, 'stable'>
}

function isMajorFailureWeek(
  state: GameState,
  scores: ValidationPressureScoreMap,
  missionCounts: Pick<SimulationValidationWeekSnapshot, 'missionFailures' | 'missionUnresolved'>
) {
  return (
    state.gameOver ||
    Object.values(scores).some((score) => score >= 1) ||
    (scores.intel >= 0.9 && missionCounts.missionFailures + missionCounts.missionUnresolved > 0)
  )
}

export function buildCurrentSimulationPressureSummary(state: GameState): CurrentSimulationPressureSummary {
  const unresolvedCaseCount = countUnresolvedCases(state)
  const attritionPressureCount = countAttritionPressureAgents(state)
  const budgetPressure = Math.max(
    assessFundingPressure(state).budgetPressure,
    computeBudgetPressureIndex(state.funding)
  )
  const escalationBurden = getEscalationBurden(state)
  const intelConfidence = getAverageIntelConfidence(state)
  const pressureScores = buildPressureScores(
    state,
    unresolvedCaseCount,
    attritionPressureCount,
    budgetPressure,
    escalationBurden,
    intelConfidence
  )
  const dominantPressureSource = getDominantPressureSource(pressureScores)

  return {
    unresolvedCaseCount,
    attritionPressureCount,
    budgetPressure,
    escalationBurden,
    intelConfidence,
    pressureScores,
    dominantPressureSource,
    dominantFactor: dominantPressureSource,
  }
}

function compareMissionIds(state: GameState, leftId: string, rightId: string) {
  const leftMission = state.missionRouting?.missions[leftId]
  const rightMission = state.missionRouting?.missions[rightId]

  const leftPriority = PRIORITY_SORT_ORDER[leftMission?.priority ?? 'low']
  const rightPriority = PRIORITY_SORT_ORDER[rightMission?.priority ?? 'low']

  if (leftPriority !== rightPriority) {
    return leftPriority - rightPriority
  }

  if ((leftMission?.triageScore ?? 0) !== (rightMission?.triageScore ?? 0)) {
    return (rightMission?.triageScore ?? 0) - (leftMission?.triageScore ?? 0)
  }

  const leftCase = state.cases[leftId]
  const rightCase = state.cases[rightId]

  if ((leftCase?.deadlineRemaining ?? 99) !== (rightCase?.deadlineRemaining ?? 99)) {
    return (leftCase?.deadlineRemaining ?? 99) - (rightCase?.deadlineRemaining ?? 99)
  }

  if ((leftCase?.stage ?? 0) !== (rightCase?.stage ?? 0)) {
    return (rightCase?.stage ?? 0) - (leftCase?.stage ?? 0)
  }

  return leftId.localeCompare(rightId)
}

function isTeamAssignable(state: GameState, teamId: string, missionId: string) {
  const team = state.teams[teamId]
  const assignedCaseId = team ? getTeamAssignedCaseId(team) : null

  return Boolean(team) && (!assignedCaseId || assignedCaseId === missionId)
}

function pickValidationDirective(state: GameState): WeeklyDirectiveId | null {
  const unresolvedCaseCount = countUnresolvedCases(state)
  const budgetPressure = Math.max(
    assessFundingPressure(state).budgetPressure,
    computeBudgetPressureIndex(state.funding)
  )
  const escalationBurden = getEscalationBurden(state)
  const averageFatigue = getAverageFatigue(state)
  const intelConfidence = getAverageIntelConfidence(state)
  const attritionPressureCount = countAttritionPressureAgents(state)
  const urgentOpenCase = Object.values(state.cases).some(
    (currentCase) => currentCase.status !== 'resolved' && currentCase.deadlineRemaining <= 1
  )
  const teamCount = Math.max(1, Object.keys(state.teams).length)

  if (
    urgentOpenCase ||
    unresolvedCaseCount >= Math.min(state.config.maxActiveCases - 1, teamCount + 1) ||
    escalationBurden >= 8
  ) {
    return 'lockdown-protocol'
  }

  if (attritionPressureCount >= 2 || averageFatigue >= 30) {
    return 'recovery-rotation'
  }

  if (intelConfidence <= 0.45) {
    return 'intel-surge'
  }

  if (budgetPressure >= 2) {
    return 'procurement-push'
  }

  return null
}

function applyDirectiveSelection(
  state: GameState,
  scenario: InternalSimulationValidationScenario,
  weekIndex: number
) {
  const selectedId = scenario.selectDirective?.(state, weekIndex) ?? pickValidationDirective(state)

  return {
    ...state,
    directiveState: {
      ...state.directiveState,
      selectedId,
    },
  }
}

function driveValidationAssignments(state: GameState) {
  let nextState: GameState = {
    ...state,
    missionRouting: recomputeMissionRouting(state, state.week),
  }

  const missionIds = [...(nextState.missionRouting?.orderedMissionIds ?? [])]
    .filter((missionId) => nextState.cases[missionId]?.status !== 'resolved')
    .sort((leftId, rightId) => compareMissionIds(nextState, leftId, rightId))

  for (const missionId of missionIds) {
    let currentCase = nextState.cases[missionId]

    if (!currentCase || currentCase.status === 'resolved') {
      continue
    }

    const maxTeams = currentCase.kind === 'raid' ? currentCase.raid?.maxTeams ?? 2 : 1
    let currentAssignedCount = currentCase.assignedTeamIds.filter((teamId) => Boolean(nextState.teams[teamId])).length

    while (currentAssignedCount < maxTeams) {
      nextState = {
        ...nextState,
        missionRouting: recomputeMissionRouting(nextState, nextState.week),
      }

      const routed = routeMission(nextState, missionId)
      const candidateTeamId = routed.rankedCandidates
        .filter((candidate) => candidate.valid)
        .map((candidate) => candidate.teamId)
        .find((teamId) => isTeamAssignable(nextState, teamId, missionId))

      if (!candidateTeamId) {
        break
      }

      const assignedState = assignTeam(nextState, missionId, candidateTeamId)
      const assignedTeamIds = assignedState.cases[missionId]?.assignedTeamIds ?? []

      if (!assignedTeamIds.includes(candidateTeamId)) {
        break
      }

      nextState = assignedState
      currentCase = nextState.cases[missionId]
      currentAssignedCount = currentCase?.assignedTeamIds.filter((teamId) => Boolean(nextState.teams[teamId])).length ?? 0

      if ((currentCase?.kind ?? 'case') !== 'raid') {
        break
      }
    }
  }

  return {
    ...nextState,
    missionRouting: recomputeMissionRouting(nextState, nextState.week),
  }
}

function captureWeeklySnapshot(state: GameState) {
  const report = state.reports.at(-1)

  if (!report) {
    throw new Error('Validation harness expected a weekly report after advancing the simulation.')
  }

  const pressure = buildCurrentSimulationPressureSummary(state)

  return {
    week: report.week,
    unresolvedCaseCount: pressure.unresolvedCaseCount,
    attritionPressureCount: pressure.attritionPressureCount,
    budgetPressure: pressure.budgetPressure,
    escalationBurden: pressure.escalationBurden,
    intelConfidence: pressure.intelConfidence,
    missionSuccesses: report.resolvedCases.length,
    missionPartials: report.partialCases.length,
    missionFailures: report.failedCases.length,
    missionUnresolved: report.unresolvedTriggers.length,
    pressureScores: pressure.pressureScores,
    dominantPressureSource: pressure.dominantPressureSource,
    dominantFactor: pressure.dominantFactor,
    majorFailure: isMajorFailureWeek(state, pressure.pressureScores, {
      missionFailures: report.failedCases.length,
      missionUnresolved: report.unresolvedTriggers.length,
    }),
    gameOver: state.gameOver,
  } satisfies SimulationValidationWeekSnapshot
}

function buildSummary(
  scenario: InternalSimulationValidationScenario,
  weekly: SimulationValidationWeekSnapshot[]
): SimulationValidationSummary {
  const firstFailure = weekly.find((entry) => entry.majorFailure)
  const dominantPressureSource =
    weekly.length === 0
      ? 'stable'
      : firstFailure
        ? firstFailure.dominantPressureSource
        : Math.max(...Object.values(weekly.at(-1)!.pressureScores)) < 0.75
          ? 'stable'
          : weekly.at(-1)!.dominantPressureSource

  return {
    scenarioId: scenario.id,
    label: scenario.label,
    weeksSimulated: weekly.length,
    endedByGameOver: weekly.at(-1)?.gameOver ?? false,
    weekOfFirstMajorFailure: firstFailure?.week ?? null,
    dominantPressureSource,
    dominantFactor: dominantPressureSource,
    unresolvedCaseCountTrend: weekly.map((entry) => entry.unresolvedCaseCount),
    attritionTrend: weekly.map((entry) => entry.attritionPressureCount),
    budgetPressureTrend: weekly.map((entry) => entry.budgetPressure),
    escalationTrend: weekly.map((entry) => entry.escalationBurden),
    intelConfidenceTrend: weekly.map((entry) => entry.intelConfidence),
    missionOutcomeCounts: weekly.reduce(
      (totals, entry) => ({
        success: totals.success + entry.missionSuccesses,
        partial: totals.partial + entry.missionPartials,
        fail: totals.fail + entry.missionFailures,
        unresolved: totals.unresolved + entry.missionUnresolved,
      }),
      { success: 0, partial: 0, fail: 0, unresolved: 0 }
    ),
  }
}

export function getSimulationValidationScenarios(): SimulationValidationScenarioDefinition[] {
  return INTERNAL_SCENARIOS.map(({ id, label, maxWeeks }) => ({
    id,
    label,
    maxWeeks,
  }))
}

export function formatSimulationValidationSummary(summary: SimulationValidationSummary) {
  return [
    `${summary.scenarioId} | firstFailure=${summary.weekOfFirstMajorFailure ?? 'none'} | dominant=${summary.dominantPressureSource} | weeks=${summary.weeksSimulated}`,
    `unresolved=[${summary.unresolvedCaseCountTrend.join(', ')}]`,
    `attrition=[${summary.attritionTrend.join(', ')}]`,
    `budget=[${summary.budgetPressureTrend.join(', ')}]`,
    `escalation=[${summary.escalationTrend.join(', ')}]`,
    `intel=[${summary.intelConfidenceTrend.join(', ')}]`,
    `missions=success:${summary.missionOutcomeCounts.success}, partial:${summary.missionOutcomeCounts.partial}, fail:${summary.missionOutcomeCounts.fail}, unresolved:${summary.missionOutcomeCounts.unresolved}`,
  ].join(' | ')
}

export function runSimulationValidationScenario(
  scenarioId: SimulationValidationScenarioId,
  options: SimulationValidationOptions = {}
): SimulationValidationRun {
  const onSnapshot = options.onSnapshot
  const scenario = getScenarioById(scenarioId)
  if (options.startingState !== undefined && options.difficulty !== undefined) {
    throw new Error(
      'Validation starting state: explicit difficulty cannot override a supplied campaign'
    )
  }
  if (options.startingState?.gameOver) {
    throw new Error('Validation starting state: terminal campaigns cannot continue')
  }
  let state =
    options.startingState === undefined
      ? createStartingState()
      : structuredClone(options.startingState)

  if (options.difficulty !== undefined) {
    const input = structuredClone(options.difficulty)
    const resolved = resolveDifficultyRunConfiguration(input)
    if (!resolved.ok) throw new Error(`Validation difficulty: ${resolved.reason}`)
    state.campaignLedger = {
      ...getCurrentCampaignRulesLedger(state),
      difficultyProfile: {
        profileId: resolved.configuration.profileId,
        profileVersion: resolved.configuration.profileVersion,
        ...(resolved.configuration.profileId === 'custom' ? { custom: input.custom } : {}),
      },
    }
  }

  state = normalizeGameState(scenario.setup?.(state) ?? state)
  const initialState = structuredClone(state)
  const weekly: SimulationValidationWeekSnapshot[] = []

  for (let weekIndex = 0; weekIndex < scenario.maxWeeks; weekIndex += 1) {
    state = normalizeGameState(scenario.beforeWeek?.(state, weekIndex) ?? state)
    state = applyDirectiveSelection(state, scenario, weekIndex)
    state = driveValidationAssignments(state)
    const advanceInput = onSnapshot ? captureSimulationValidationAdvanceInput(state) : undefined
    // Keep note identity tied to campaign time across separate harness invocations.
    state = advanceWeek(state, VALIDATION_NOTE_BASE + state.week - 1)

    const snapshot = captureWeeklySnapshot(state)
    weekly.push(snapshot)
    if (onSnapshot && advanceInput) {
      onSnapshot({
        schemaVersion: 8,
        audience: 'internal-validation',
        source: 'simulation-validation-weekly-snapshot',
        phase: 'after-week-close',
        scenarioId,
        sequence: weekly.length,
        advanceInput,
        snapshot: structuredClone(snapshot),
        missionResults: captureSimulationValidationMissionResults(state.reports.at(-1)),
        informationReports: captureSimulationValidationInformationReports(state),
        productionQueue: captureValidationProductionQueue(state),
      })
    }

    if (state.gameOver) {
      break
    }
  }

  return {
    scenarioId: scenario.id,
    label: scenario.label,
    initialState,
    finalState: state,
    weekly,
    summary: buildSummary(scenario, weekly),
  }
}

export function runSimulationValidationSuite(options: SimulationValidationOptions = {}) {
  const suiteOptions = {
    ...options,
    startingState:
      options.startingState === undefined ? undefined : structuredClone(options.startingState),
    difficulty: options.difficulty === undefined ? undefined : structuredClone(options.difficulty),
  }
  return INTERNAL_SCENARIOS.map((scenario) =>
    runSimulationValidationScenario(scenario.id, suiteOptions)
  )
}
