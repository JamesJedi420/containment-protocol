import { advanceSupplierHaulingShifts, creditSupplierHaulingShifts } from '../supplierHaulingLabor'
import { generateAmbientCases } from '../caseGeneration'
import { projectWorkshopAllocatedLabor, finishWorkshopStaffTimeWindow } from '../workshopStaffTime'
// Canonical per-tick outcome registrar for exclusive bucketing.
function recordCaseOutcome(
  context: WeeklyExecutionContext,
  caseId: string,
  outcomeType: ExclusiveOutcomeType
) {
  recordExclusiveOutcome(
    {
      finalizedIds: context.finalizedCaseIds,
      recorders: {
        resolved: (id) => context.resolvedCases.push(id),
        failed: (id) => {
          context.failedCases.push(id)
          context.failedSpawnSources.push(id)
        },
        partial: (id) => context.partialCases.push(id),
        unresolved: (id) => context.unresolvedTriggers.push(id),
      },
    },
    caseId,
    outcomeType
  )
}

function getMissionResultHiddenStateFields(
  currentCase: CaseInstance
): Pick<
  MissionResultInput,
  'hiddenState' | 'detectionConfidence' | 'counterDetection' | 'displacementTarget' | 'route'
> {
  const resolvedHiddenState =
    currentCase.hiddenState === 'hidden' && currentCase.counterDetection
      ? 'revealed'
      : currentCase.hiddenState
  const detectionConfidence =
    typeof currentCase.detectionConfidence === 'number'
      ? Math.max(0, Math.min(1, currentCase.detectionConfidence))
      : resolvedHiddenState === 'revealed'
        ? 1
        : resolvedHiddenState === 'displaced'
          ? 0.55
          : resolvedHiddenState === 'hidden'
            ? 0.25
            : undefined
  const displacementTarget = currentCase.displacementTarget ?? null
  const route =
    typeof currentCase.route === 'string'
      ? resolvedHiddenState === 'displaced' && displacementTarget
        ? `${currentCase.route}->${displacementTarget}`
        : currentCase.route
      : null

  return {
    hiddenState: resolvedHiddenState,
    detectionConfidence,
    counterDetection: currentCase.counterDetection,
    displacementTarget,
    route,
  }
}
// SPE-94: Maintenance Specialist Bottleneck for Equipment Recovery
/**
 * Returns a deterministic queue of damaged equipment item IDs for recovery.
 * Queue entries are persisted as item IDs and sanitized against owned catalog equipment.
 */
function getDamagedEquipmentQueue(state: GameState): string[] {
  return sanitizeDamagedEquipmentQueue(state.damagedEquipmentQueue, state.inventory)
}

/**
 * Applies maintenance specialist bottleneck to equipment recovery.
 * Returns { recovered: string[], delayed: string[] }
 */
function applyEquipmentRecoveryBottleneck(
  damagedQueue: string[],
  maintenanceCapacity: number
): { recovered: string[]; delayed: string[] } {
  if (maintenanceCapacity <= 0) return { recovered: [], delayed: damagedQueue }
  return {
    recovered: damagedQueue.slice(0, maintenanceCapacity),
    delayed: damagedQueue.slice(maintenanceCapacity),
  }
}
import { clamp, createSeededRng } from '../math'
import { createDefaultFatigueChannels } from '../agentFatigueChannels'
import {
  applyResponderEnergyExertion,
  applyResponderEnergyRecovery,
} from '../responderEnergyBudget'
import {
  applyCombatStimRecoveryDebtAtWeekClose,
  expireCombatStimOverdrivesAtWeekClose,
} from '../combatStimWeekClose'
import {
  processDepartmentWorkshopTick,
  readDepartmentWorkshopState,
  reconcileDepartmentWorkshopTerminalLanes,
  sanitizeDepartmentWorkshopCompletionOutcomes,
} from '../departmentWorkshopQueue'
import { cancelResolvedEclipseSupply } from '../eclipseWardSupply'
import { projectProductionFacilitySectionStaging } from '../facilitySectionStagingProjection'
import { projectDepartmentWorkshopDisorderByDepartment } from '../departmentWorkshopDisorder'
import { registerDepartmentWorkshopCompletionOutcomes } from '../departmentWorkshopLiveFacilitySafety'
import { deriveSpecialistLaborQualityConditionsByWorkOrderId } from '../departmentWorkshopSpecialistLaborWeekClose'
import {
  resolveFacilityMaintenanceWeekClose,
  composeFacilityMaintenanceWorkshopQuality,
} from '../facilityMaintenanceWeekClose'
import { resolveWeekCloseSpecialistLaborOperatorSlots } from '../specialistLaborOperatorFeed'
import { reconcileDepartmentWorkshopUnsafeSecondaryIncidents } from '../departmentWorkshopUnsafeIncident'
import {
  listCanonicalTerminalPrerequisiteProcessingWorkOrderIds,
  reconcileCaseScopedPrerequisiteProcessingCompletions,
  reconcileCaseScopedPrerequisiteProcessingReservationReleases,
  reconcileCaseScopedPrerequisiteProcessingSuccessors,
  reconcileCaseScopedWorkshopFinalizationHandoffs,
} from '../prerequisiteProcessingOrders'
import {
  buildAggregateBattleCampaignSummary,
  buildAggregateBattleContextFromCase,
  buildAggregateBattleSideState,
  createAggregateBattleCommandOverlayFromLeaderBonus,
  formatAggregateBattleCampaignSummary,
  resolveAggregateBattle,
  type AggregateBattleArea,
  type AggregateBattleCampaignSummary,
  type AggregateBattleCeasefireWindow,
  type AggregateBattleCommandOverlay,
  type AggregateBattleContext,
  type AggregateBattleInput,
  type AggregateBattleParallelObjectiveTrack,
  type AggregateBattleUnit,
} from '../aggregateBattle'
import { getDistortionStatesForScore, mergeDistortionStates } from '../shared/distortion'
import {
  assertExclusiveOutcomeBuckets,
  recordExclusiveOutcome,
  type ExclusiveOutcomeType,
} from '../shared/outcomes'
import type {
  KnowledgeState,
  KnowledgeStateMap,
  KnowledgeSubjectType,
  KnowledgeTier,
} from '../knowledge'
import { getKnowledgeKey, explainSpatialState } from '../knowledge'
import {
  explainDecay,
  explainFusion,
  explainHazardKnowledge,
  explainRelayChain,
} from '../explanations'
import { isOperationalMajorIncidentCase } from '../majorIncidentOperations'
import {
  attachMajorIncidentSettlementReceipt,
  isValidMajorIncidentSettlementReceipt,
  settleMajorIncidentTerminal,
  stripMajorIncidentSettlementReceipt,
  type MajorIncidentTerminalSettlementReceipt,
} from '../majorIncidentTerminalSettlement'
import { drawPartyCardsToHandLimitWithScopedContinuation } from '../partyCards/drawContinuation'
import { consumeResolutionPartyCards } from '../partyCards/engine'
import {
  appendOperationEventDrafts,
  createAgencyFrontBusinessResolvedDraft,
  type AnyOperationEventDraft,
} from '../events'
import { applyEmergencyGrayMarketFalloutTick } from '../procurementEmergency'
import { getEmergencyProcurementInstitutionAuditKey } from '../procurementEmergencyInstitution'
import {
  deploymentMomentumSurfacesEnabled,
  mergeDeploymentMomentumIntoSuccessRewards,
} from '../agent/deploymentMomentum'
import type {
  AgencyState,
  CampaignToIncidentPacket,
  CaseInstance,
  FundingState,
  GameState,
  IncidentToCampaignPacket,
  LeaderBonus,
  MissionResult,
  MissionResultInput,
  MissionRewardBreakdown,
  PerformanceMetricSummary,
  PowerImpactSummary,
  ReportNote,
  ResolutionOutcome,
  RuntimeQueuedEvent,
  Team,
  WeeklyReport,
  WeeklyReportCaseSnapshot,
} from '../models'
import { getCampaignDate, resolveCalendarConfig } from '../campaignCalendar'
import { GAME_OVER_REASONS } from '../../data/copy'
import { productionCatalog } from '../../data/production'
import {
  applyIntelSurgeToCandidates,
  applyProcurementPushToMarket,
  applyRecoveryRotationToAgents,
  getWeeklyDirectiveDefinition,
  recordAppliedDirective,
} from '../directives'
import { resolveAgentAbilityEffects } from '../abilities'
import {
  applyFactionRecruitInteraction,
  buildFactionStandingMap,
  buildFactionStates,
  diffFactionRecruitUnlocks,
  getFactionDefinition,
  getFactionRecruitUnlocks,
} from '../factions'
import { generateHubState } from '../hub/hubState'
import { buildHubReportNotes } from '../hub/hubReportNotes'
import { degradeMissionIntelRecord } from '../intel'
import {
  buildExecutionInstabilityObjectiveDriftConsequence,
  buildExecutionInstabilityRouteShift,
} from '../executionInstability'
import { buildMissionRewardBreakdown } from '../missionResults'
import { appendDetectionScanResolutionReason } from '../detectionScanReportNotes'
import { applyWeeklyHiddenStateScoutingReconPass } from '../hiddenStateScoutingReconCache'
import { formatConcealmentActivationSummary } from '../concealmentActivationFeed'
import {
  mergeConcealmentActivationResult,
  resolveConcealmentActivation,
} from '../hiddenStateActivation'
import {
  buildInfiltrationEncounterEventPayload,
  buildInfiltrationEncounterReportContext,
  buildInfiltrationEncounterReportContextAfterProbe,
  enrichInfiltrationThresholdSummary,
  formatInfiltrationLeaveBehindTradeoffSummary,
  formatInfiltrationWeeklyEncounterSummary,
  shouldEmitInfiltrationWeeklyEncounterNote,
} from '../infiltrationEncounterReportNotes'
import { stripInfiltrationEncounterCoverStanceOnResolvedCase } from '../infiltrationEncounterCoverStanceTick'
import { applyWeeklyInfiltrationProbeTick } from '../infiltrationProbe'
import {
  resolveAssignedCaseForWeek as resolveCanonicalAssignedCaseForWeek,
  resolveMissionSuccessDegradeHint,
} from '../caseResolutionOrchestration'
import { countCaseHiddenModifiers } from '../recon'
import {
  buildAnchorFactionInstabilityNote,
  buildReportNoteTimestamp,
  buildDeterministicReportNotesFromEventDrafts,
  getHistoricalReportNoteDrafts,
} from '../reportNotes'
import { getRecruitmentPool, syncRecruitmentPoolState } from '../recruitment'
import { getCandidateFunnelStage, isCandidateHireable } from '../recruitment/helpers'
import {
  buildTeamCompositionProfile,
  ensureNormalizedGameState,
  getTeamMemberIds,
  getUniqueTeamMembers,
  normalizeGameState,
} from '../teamSimulation'
import { buildAssignedTeamLeaderBonuses } from '../teamBonuses'
import { deriveRelationshipStability, deriveRelationshipState } from './relationshipProjection'
import { applyRaids } from './raid'
import {
  advanceMarketState,
  advanceProductionQueues,
  enqueueCaseScopedWorkshopFinalizationFabrication,
  resolveCaseScopedWorkshopFinalizationCases,
} from './production'
import { advanceEquipmentDeconstructionQueues } from './equipmentDeconstruction'
import { applyEquipmentAutoScrapAtWeekClose } from '../equipmentAutoScrap'
import { advanceContainmentClassInspectionsAtWeekClose } from '../containmentClassWeekClose'
import { advanceContainmentRequirementsAtWeekClose } from '../containmentRequirementFulfillment'
import { reconcileContainmentBarrierIntegritySources } from '../equipmentInstance'
import { calcWeekScore } from './scoring'
import { spawnFromEscalations, spawnFromFailures, type SpawnedCaseRecord } from './spawn'
import {
  createDeadlineEscalationTransition,
  createResolutionEscalationTransition,
  decrementOpenDeadline,
} from './escalation'
import {
  buildDeployedRecoveryModeByAgentId,
  scaleDeployedMissionFatigueDelta,
} from './expeditionRecoveryNode'
import { buildReportTeamStatus } from './reportTeamStatus'
import {
  buildRecruitmentGenerationState,
  generateCandidates,
  removeExpiredCandidates,
} from './candidateGenerator'
import { executePressurePipeline } from './pressurePipeline'
import {
  buildEscalatedCaseOutcomeDraft,
  buildSuccessCaseOutcomeDraft,
  buildUnresolvedCaseOutcomeDraft,
} from './caseOutcomePipeline'
import { decrementActiveAbilityCooldowns, markActiveAbilityUsed } from './abilityExecution'
import { createTimingCheckState, shouldRunTimingCheck } from './timingCheckHelper'
import { applyMissionResolutionAgentMutations } from './missionResolutionAgents'
import { getResearchIntelModifiers } from '../research'
import {
  buildCaseEscalatedEventDraft,
  buildCaseFailedEventDraft,
  buildCasePartiallyResolvedEventDraft,
  buildCaseResolvedEventDraft,
} from './eventDraftPipeline'
import {
  aggregateDistrictLocalPressure,
  type NeighborhoodIncidentPacket,
} from '../urbanNeighborhoodIncidents'
import {
  createAuthoredCivicAuthoritySource,
  deriveCivicAuthorityConsequencePacketsFromRuntimeEvents,
  deriveCivicAuthorityConsequencePacketsFromSources,
  extractPersistentAuthoritySourceInputsFromEvents,
  type AuthoredCivicAuthoritySourceInput,
  type CompactCivicAuthorityConsequencePacket,
} from '../civicConsequenceNetwork'
import { applyWeeklyExtranormalEventMonitoringTick } from '../extranormalEventWeeklyMonitoring'
import { deriveNormalizationInputsFromPopulationEmergenceRecords } from '../massAnomalousPopulationEmergenceNormalizationInputs'
import { applyWeeklyPopulationEmergenceGovernanceTick } from '../massAnomalousPopulationEmergenceWeeklyGovernance'
import { applyWeeklyEntityWelfareReclassificationTick } from '../entityWelfareReclassificationWeeklyOrchestration'
import { applyWeeklyAffiliationPersonStatusProgressionTick } from '../affiliationPersonStatusWeeklyProgression'
import { applyWeeklyVisualTriggerHazardTick } from '../visualTriggerHazardWeeklyOrchestration'
import { applyWeeklySpe947EvaluatorTick } from '../spe947EvaluatorWeeklyOrchestration'
import { extractSpe947EvaluatorPersistenceMaps } from '../spe947EvaluatorPersistence'
import { applyWeeklySpe956PropagationGraphTick } from '../spe956PropagationGraphWeeklyOrchestration'
import { applyAuthorityGraphWeekClose } from '../authorityGraphPersistence'
import {
  advanceRivalExpeditionRegistryAtWeekClose,
  normalizeRivalExpeditionProgressRegistry,
} from '../rivalExpeditionProgress'
import { applyHistoricalRouteReplayRegistryAtWeekClose } from '../historicalRouteReplay'
import {
  activateHistoricalRouteReplayRegistryForCalendarWeek,
  normalizeHistoricalRouteReplayActivationCandidates,
} from '../historicalRouteReplayActivation'
import { normalizeHistoricalRouteMemoryGraphsFromGameState } from '../historicalRouteMemory'
import { extractSpe956PropagationGraphRecords } from '../spe956PropagationGraphPersistence'
import { applyWeeklySpe956ParticipatoryChannelTick } from '../spe956ParticipatoryChannelWeeklyOrchestration'
import { buildWeeklySpe956ParticipatoryChannelTransitionReportNotes } from '../spe956ParticipatoryChannelWeeklyReportNotes'
import {
  extractSpe956AsyncDiscussionSurfaceRecords,
  extractSpe956CollectiveMemoryChannelRecords,
  extractSpe956CommunityAdvisoryBodyRecords,
  extractSpe956HotlineChannelRecords,
  extractSpe956SurvivorInformalRegistryRecords,
} from '../spe956ParticipatoryChannelPersistence'
import { buildWeeklySpe947EvaluatorTransitionReportNotes } from '../spe947EvaluatorWeeklyReportNotes'
import { applyWeeklySpe947MediaEconomyTick } from '../spe947MediaEconomyWeeklyOrchestration'
import { listSpe947MediaEconomyCommercializationActors } from '../spe947MediaEconomySimulator'
import { applyWeeklyNamingHazardDescriptorTick } from '../namingHazardDescriptorWeeklyOrchestration'
import { applyWeeklyTherapeuticCareTick } from '../containedPersonTherapeuticCareWeeklyOrchestration'
import { applyWeeklyCoerciveProtocolTick } from '../coerciveContainedPersonProtocolWeeklyOrchestration'
import { applyWeeklyCoverStoryTick } from '../coverStoryWeeklyOrchestration'
import { applyWeeklyTruthLayerTick } from '../truthLayerWeeklyOrchestration'
import { applyWeeklySurveillanceInterventionTuningTick } from '../surveillanceInterventionTuningWeeklyOrchestration'
import { applyWeeklyPsychologicalResilienceDepletionTick } from '../psychologicalResilienceWeeklyOrchestration'
import { composeSelfCensoringPropagationIntoCognitiveHazardExposureRecords } from '../cognitiveHazardSiblingCompose'
import { applyWeeklyCognitiveHazardExposureTick } from '../cognitiveHazardWeeklyOrchestration'
import { buildWeeklyCognitiveHazardSimulationTriggerReportNotes } from '../cognitiveHazardSimulationTriggerWeeklyReportNotes'
import { applyCognitiveHazardSimulationTriggerVitalsToAgents } from '../cognitiveHazardSimulationTriggerVitals'
import {
  applyCoerciveProcedureWelfareDebtCreationTick,
  resolveCoerciveProcedureExecutionDrafts,
} from '../coerciveProcedureWelfareDebtCreation'
import { applyWeeklyWelfareDebtAccountingTick } from '../welfareDebtAccountingRegistry'
import { deriveTherapeuticCareBundleFragmentsFromRecords } from '../containedPersonTherapeuticCareHealthBundleLinks'
import { deriveCustodyStatusBundleFragmentsFromRecords } from '../containedPersonCustodyStatusHealthBundleLinks'
import { deriveMedicationRegimenBundleFragmentsFromRecords } from '../containedPersonMedicationRegimenHealthBundleLinks'
import { deriveWelfareDebtBundleFragmentsFromRecords } from '../welfareDebtAccountingHealthBundleLinks'
import {
  composeCustodyStatusIntoIntegratedHealthBundles,
  composeMedicationRegimenIntoIntegratedHealthBundles,
  composeTherapeuticCareIntoIntegratedHealthBundles,
  composeWelfareDebtIntoIntegratedHealthBundles,
} from '../containedPersonIntegratedHealthBundleCompose'
import { applyWeeklyPatternSourceSeriesIntakeTick } from '../patternSourceSeriesWeeklyIntake'
import { buildWeeklyPatternSourceSeriesTransitionReportNotes } from '../patternSourceSeriesWeeklyReportNotes'
import { applyWeeklyPublishQueueExecutionTickOrchestrated } from '../publishQueueWeeklyOrchestration'
import type { PublishQueueWeeklyOrchestrationDeps } from '../publishQueueWeeklyOrchestration'
import { mergePublishQueueExecutionReceipts } from '../publishQueueExecutionReceiptPersistence'
import { buildWeeklyPublishQueueExecutionReportNotes } from '../publishQueueWeeklyReportNotes'
import { applyWeeklyModifiableDataPackGovernanceTick } from '../modifiableDataPackWeeklyOrchestration'
import { buildWeeklyModifiableDataPackGovernanceReportNotes } from '../modifiableDataPackWeeklyReportNotes'
import { applyWeeklyModifiableDataPackPublishQueueEnqueueTick } from '../modifiableDataPackPublishQueueEnqueue'
import { buildWeeklyModifiableDataPackPublishQueueEnqueueReportNotes } from '../modifiableDataPackPublishQueueEnqueueWeeklyReportNotes'
import { buildWeeklyEntityWelfareReclassificationTransitionReportNotes } from '../entityWelfareReclassificationWeeklyReportNotes'
import { buildWeeklyAffiliationPersonStatusProgressionReportNotes } from '../affiliationPersonStatusWeeklyReportNotes'
import { buildWeeklyVisualTriggerHazardTransitionReportNotes } from '../visualTriggerHazardWeeklyReportNotes'
import { composePopulationEmergenceNormalizationIntoDisclosureRecords } from '../publicDisclosureNormalizationCompose'
import { applyWeeklyPublicDisclosureProgressionTick } from '../publicDisclosureWeeklyProgression'
import { buildWeeklyPublicDisclosureTrustOutcomeReportNotes } from '../publicDisclosureTrustOutcomeWeeklyReportNotes'
import { buildWeeklyPublicDisclosureSegmentedTrustOutcomeReportNotes } from '../publicDisclosureSegmentedTrustOutcomeWeeklyReportNotes'
import { buildWeeklyCrossJurisdictionCoordinationReportNotes } from '../crossJurisdictionCoordinationWeeklyReportNotes'
import {
  buildWeeklyHiddenCellCovertGrowthReportNotes,
  buildWeeklyHiddenCellInfrastructureCompromiseReportNotes,
  buildWeeklyHiddenCellInterferenceReportNotes,
  buildWeeklyHiddenCellPanicAmplificationReportNotes,
  buildWeeklyHiddenCellResearchRollbackReportNotes,
} from '../hiddenCellInterferenceWeeklyReportNotes'
import { buildWeeklyStatusUpkeepDisplayReportNotes } from '../statusUpkeepDisplayWeeklyReportNotes'
import { resolveStatusUpkeepDisplayEffectFromAffordability } from '../statusUpkeepDisplayCost'
import {
  applyHiddenCellCovertGrowthToAgencyState,
  applyHiddenCellFundingTheftToFundingState,
  applyHiddenCellInfrastructureCompromiseToAgencyState,
  applyHiddenCellPanicAmplificationToGameState,
  applyHiddenCellResearchRollbackToResearchState,
  findHiddenCellCovertGrowthAmountForWeek,
  findHiddenCellDetectionNarrowingAmountForWeek,
  findHiddenCellFundingTheftAmountForWeek,
  findHiddenCellInfrastructureCompromiseAmountForWeek,
  HIDDEN_CELL_COVERT_GROWTH_LEVEL_MAX,
  HIDDEN_CELL_COVERT_GROWTH_MAX,
  HIDDEN_CELL_DETECTION_NARROWING_MAX,
  HIDDEN_CELL_DETECTION_NARROWING_TICK_MAX,
  resolveHiddenCellCovertGrowthFromPressure,
  resolveHiddenCellFundingTheftFromPressure,
  resolveHiddenCellInfrastructureCompromiseFromPressure,
  resolveHiddenCellPanicAmplificationFromPressure,
  resolveHiddenCellResearchRollbackFromPressure,
} from '../hiddenCellStrategicInterference'
import { buildRivalPressure } from '../rivalPressure'
import { applyWeeklySelfCensoringInformationTick } from '../selfCensoringInformationWeeklyRetention'
import { applyWeeklyMinorAnomalyItemDispositionTick } from '../minorAnomalyItemWeeklyDisposition'
import { applyWeeklyUnexplainedLocationLifecycleTick } from '../unexplainedLocationWeeklyLifecycle'
import { applyWeeklyRecurrentCatastropheTick } from '../recurrentCatastropheWeeklyOrchestration'
import { applyWeeklyPostIncidentReviewCloseoutRewardBranchTick } from '../postIncidentReviewCloseoutRewardBranch'
import { applyWeeklyPostIncidentReviewCloseoutRewardBranchPayoutTick } from '../postIncidentReviewCloseoutRewardBranchPayout'
import { applyWeeklyPostIncidentReviewFollowOnArtifactTick } from '../postIncidentReviewFollowOnArtifact'
import { applyWeeklyPostIncidentReviewFollowOnRecommendationActionTick } from '../postIncidentReviewFollowOnRecommendationAction'
import { applyWeeklyPostIncidentReviewFollowOnRecommendationRegistryTick } from '../postIncidentReviewFollowOnRecommendationRegistry'
import { applyWeeklyPostIncidentReviewFollowOnTrainingEnqueueTick } from '../postIncidentReviewFollowOnTrainingEnqueue'
import { buildWeeklyPostIncidentReviewFollowOnReportNotes } from '../postIncidentReviewFollowOnWeeklyReportNotes'
import { buildWeeklyPostIncidentReviewCloseoutRewardPayoutReportNotes } from '../postIncidentReviewCloseoutRewardPayoutSurfacing'
import {
  applyWeeklyPostIncidentReviewCreationTick,
  resolveQualifyingIncidentReviewDraftsFromEventDrafts,
} from '../postIncidentReviewWeeklyOrchestration'
import { applyWeeklyRuleDocumentComplianceTick } from '../ruleDocumentComplianceWeeklyOrchestration'
import {
  applyWeeklyCaseLifecycleTick,
  produceCaseLifecyclePrerequisiteProcessingTerminalSignals,
} from '../caseLifecycleWeeklyOrchestration'
import { applyWeeklyIntakeCorroborationTick } from '../informationIntakeWeeklyCorroboration'
import { buildWeeklyCoerciveProtocolIntegratedHealthReconciliationReportNotes } from '../coerciveProtocolIntegratedHealthCrossReconciliationWeeklyReportNotes'
import { buildWeeklyIntakeExtranormalCrossLinkReportNotes } from '../informationIntakeExtranormalCrossLinkWeeklyReportNotes'
import { buildWeeklyIntakeMinorAnomalyCrossLinkReportNotes } from '../informationIntakeMinorAnomalyCrossLinkWeeklyReportNotes'
import { buildWeeklyIntakeUnexplainedLocationCrossLinkReportNotes } from '../informationIntakeUnexplainedLocationCrossLinkWeeklyReportNotes'
import { buildWeeklyIntakeNamingHazardCrossLinkReportNotes } from '../informationIntakeNamingHazardCrossLinkWeeklyReportNotes'
import { buildWeeklyWelfareDebtAccountingCrossLinkReportNotes } from '../welfareDebtAccountingCrossLinkWeeklyReportNotes'
import { buildWeeklyIntakeVerificationReportNotes } from '../informationIntakeWeeklyReportNotes'
import { decayRumorPackets, type CivicRumorPacket } from '../civicRumorChannel'
import { decayCreditPackets, type CivicCreditPacket } from '../civicCreditChannel'
import { decayAccessPackets, type CivicAccessPacket } from '../civicAccessChannel'
import { listQueuedRuntimeEvents } from '../eventQueue'
import { advanceRecoveryAgentsForWeek } from './recoveryPipeline'
import { resolveDowntimeSlotForAgent } from './downtimeSlot'
import { advanceRecoveryDowntimeForWeek, type DowntimeActivity } from './recoveryDowntime'
import { sanitizeDamagedEquipmentQueue } from '../equipmentRecovery'
import {
  applyWeeklyInventoryHoldingCostToFundingState,
  applyWeeklyOperatingCostToFundingState,
  computeWeeklyInventoryHoldingCost,
  computeWeeklyOperatingCost,
  createInitialFundingState,
  hasWeeklyInventoryHoldingCostForWeek,
  hasWeeklyOperatingCostForWeek,
  normalizeFundingState,
} from '../funding'
import { fulfillPendingProcurementBacklogAtWeekClose } from './market'
import { FRONT_BUSINESS_CALIBRATION } from './calibration'
import { getCourierShellRiskBreakdown, resolveCourierShellFrontWeekly } from './frontBusiness'
import { finalizeMissionResultsFromDrafts } from './missionFinalizationPipeline'
import { advanceTrainingQueues } from './training'
import { recordRelationshipSnapshot } from './chemistryPolish'
import { applySpontaneousChemistryEvent } from './spontaneousChemistry'
import { expireBetrayalConsequences, recoverTrustDamagePassively } from './betrayal'
import { applyFieldBaseStagingRotationAtWeekOpen } from '../fieldBaseStaging'
import { recomputeMissionRouting } from '../missionIntakeRouting'
import {
  advanceCaseConstructionClock,
  CONSTRUCTION_INCOMPLETE_FLAG,
  CONSTRUCTION_PROGRESS_MAX,
  evaluateConstructionHaulingBonus,
  evaluateConstructionLogisticsBonus,
  getConstructionProgressClockId,
  isCaseUnderConstruction,
} from '../constructionProgress'
import { doesProgressClockMeetThreshold } from '../progressClocks'
import { applyStealthLeaveBehindInvestigationCustodyLoss } from '../investigationCustodyLoss'
import {
  applySuccessfulInvestigation,
  askInvestigationQuestion,
  listAvailableInvestigationQuestions,
} from '../investigationEconomy'
import { evaluateThresholdCourtProxyConflict } from '../proxyConflict'
import { applyDwell } from './weirdRoom'
import { previewResolutionForTeamIds } from './resolve'

type AdvanceWeekState = GameState & {
  id?: string
  neighborhoodPackets?: readonly NeighborhoodIncidentPacket[]
  civicConsequencePackets?: readonly CompactCivicAuthorityConsequencePacket[]
  civicAuthoritySources?: readonly AuthoredCivicAuthoritySourceInput[]
  rumorPackets?: readonly CivicRumorPacket[]
  creditPackets?: readonly CivicCreditPacket[]
  accessPackets?: readonly CivicAccessPacket[]
  authorityQueuedEvents?: readonly Pick<
    RuntimeQueuedEvent,
    'id' | 'type' | 'targetId' | 'week' | 'payload'
  >[]
}

type RuntimeAuthorityIngestEvent = Pick<
  RuntimeQueuedEvent,
  'id' | 'type' | 'targetId' | 'week' | 'payload'
>

function dedupeAuthorityPackets(
  packets: readonly CompactCivicAuthorityConsequencePacket[]
): CompactCivicAuthorityConsequencePacket[] {
  const dedupedByPacketId = new Map<string, CompactCivicAuthorityConsequencePacket>()

  for (const packet of packets) {
    if (!dedupedByPacketId.has(packet.packetId)) {
      dedupedByPacketId.set(packet.packetId, packet)
    }
  }

  return [...dedupedByPacketId.values()].sort((left, right) =>
    left.packetId.localeCompare(right.packetId)
  )
}

function getRuntimeAuthorityIngestEvents(
  state: AdvanceWeekState
): readonly RuntimeAuthorityIngestEvent[] {
  if (Array.isArray(state.authorityQueuedEvents)) {
    return state.authorityQueuedEvents
  }

  return listQueuedRuntimeEvents(state)
}

/**
 * SPE-540 slice 5: Merge authority source inputs, deduplicating by sourceId.
 * Existing sources take precedence over incoming on collision.
 */
function mergeAuthoritySourceInputs(
  existing: readonly AuthoredCivicAuthoritySourceInput[],
  incoming: readonly AuthoredCivicAuthoritySourceInput[]
): AuthoredCivicAuthoritySourceInput[] {
  const bySourceId = new Map<string, AuthoredCivicAuthoritySourceInput>()

  for (const source of existing) {
    bySourceId.set(source.sourceId, source)
  }

  for (const source of incoming) {
    if (!bySourceId.has(source.sourceId)) {
      bySourceId.set(source.sourceId, source)
    }
  }

  return [...bySourceId.values()]
}

export function deriveWeeklyCivicConsequencePackets(
  state: GameState
): CompactCivicAuthorityConsequencePacket[] {
  const weeklyState = state as AdvanceWeekState
  const explicitPackets = weeklyState.civicConsequencePackets ?? []
  const authoredSources = (weeklyState.civicAuthoritySources ?? []).map(
    createAuthoredCivicAuthoritySource
  )
  const authoredPackets = deriveCivicAuthorityConsequencePacketsFromSources(
    authoredSources,
    state.week
  )
  const queuedAuthorityPackets = deriveCivicAuthorityConsequencePacketsFromRuntimeEvents(
    getRuntimeAuthorityIngestEvents(weeklyState),
    state.week,
    {
      acceptedEventTypes: ['encounter.follow_up'],
    }
  )

  return dedupeAuthorityPackets([...explicitPackets, ...authoredPackets, ...queuedAuthorityPackets])
}

function getWeeklyCaseGenerationLocalPackets(state: GameState): {
  neighborhoodPackets: readonly NeighborhoodIncidentPacket[]
  rumorPackets: readonly CivicRumorPacket[]
  creditPackets: readonly CivicCreditPacket[]
  accessPackets: readonly CivicAccessPacket[]
} {
  const weeklyState = state as AdvanceWeekState

  return {
    neighborhoodPackets: weeklyState.neighborhoodPackets ?? [],
    rumorPackets: weeklyState.rumorPackets ?? [],
    creditPackets: weeklyState.creditPackets ?? [],
    accessPackets: weeklyState.accessPackets ?? [],
  }
}

export function getWeeklyCaseGenerationSeamInput(state: GameState) {
  return {
    ...getWeeklyCaseGenerationLocalPackets(state),
    civicConsequencePackets: deriveWeeklyCivicConsequencePackets(state),
  }
}

const DISTRICT_TAG_PREFIX = 'district:'
const NEIGHBORHOOD_PRESSURE_TAG_PREFIX = 'neighborhood-pressure:'

type DistrictPressureBand = 'low' | 'medium' | 'high'

interface DistrictLocalEscalationPressureInfluence {
  pressureBoost: number
  sourceDistrictId?: string
  pressureBand?: DistrictPressureBand
  fromNeighborhoodLocalAccidental: boolean
  auditTag?: string
}

function getAttributedDistrictIds(currentCase: Pick<CaseInstance, 'tags' | 'regionTag'>) {
  const attributed = new Set<string>()

  for (const tag of currentCase.tags) {
    if (tag.startsWith(DISTRICT_TAG_PREFIX)) {
      attributed.add(tag.slice(DISTRICT_TAG_PREFIX.length))
      continue
    }

    if (tag.startsWith(NEIGHBORHOOD_PRESSURE_TAG_PREFIX)) {
      attributed.add(tag.slice(NEIGHBORHOOD_PRESSURE_TAG_PREFIX.length))
    }
  }

  if (
    typeof currentCase.regionTag === 'string' &&
    currentCase.regionTag.startsWith(DISTRICT_TAG_PREFIX)
  ) {
    attributed.add(currentCase.regionTag.slice(DISTRICT_TAG_PREFIX.length))
  }

  return [...attributed]
}

function getDistrictPressureBand(pressureBoost: number): DistrictPressureBand {
  if (pressureBoost >= 0.3) {
    return 'high'
  }

  if (pressureBoost >= 0.15) {
    return 'medium'
  }

  return 'low'
}

function buildNeighborhoodPressureAuditTag(input: {
  districtId: string
  pressureBoost: number
  pressureBand: DistrictPressureBand
}) {
  return `neighborhood-local-accidental district:${input.districtId} band:${input.pressureBand} boost:${input.pressureBoost.toFixed(3)}`
}

function getDistrictLocalEscalationPressureBoost(
  currentCase: Pick<CaseInstance, 'tags' | 'regionTag'>,
  neighborhoodPackets: readonly NeighborhoodIncidentPacket[],
  week: number
): DistrictLocalEscalationPressureInfluence {
  const districtIds = getAttributedDistrictIds(currentCase)

  if (districtIds.length === 0 || neighborhoodPackets.length === 0) {
    return {
      pressureBoost: 0,
      fromNeighborhoodLocalAccidental: true,
    }
  }

  const sortedDistrictIds = [...districtIds].sort((left, right) => left.localeCompare(right))

  const strongestDistrict = sortedDistrictIds.reduce<
    Pick<DistrictLocalEscalationPressureInfluence, 'pressureBoost' | 'sourceDistrictId'>
  >(
    (maxPressure, districtId) => {
      const localPressure = aggregateDistrictLocalPressure(neighborhoodPackets, districtId, week)
      if (localPressure.pressureBoost > maxPressure.pressureBoost) {
        return {
          pressureBoost: localPressure.pressureBoost,
          sourceDistrictId: districtId,
        }
      }

      return maxPressure
    },
    {
      pressureBoost: 0,
      sourceDistrictId: undefined,
    }
  )

  if (strongestDistrict.pressureBoost <= 0 || !strongestDistrict.sourceDistrictId) {
    return {
      pressureBoost: 0,
      fromNeighborhoodLocalAccidental: true,
    }
  }

  const pressureBand = getDistrictPressureBand(strongestDistrict.pressureBoost)

  return {
    pressureBoost: strongestDistrict.pressureBoost,
    sourceDistrictId: strongestDistrict.sourceDistrictId,
    pressureBand,
    fromNeighborhoodLocalAccidental: true,
    auditTag: buildNeighborhoodPressureAuditTag({
      districtId: strongestDistrict.sourceDistrictId,
      pressureBoost: strongestDistrict.pressureBoost,
      pressureBand,
    }),
  }
}

type CaseWithSubjectType = CaseInstance & {
  subjectType?: KnowledgeSubjectType
}

type ResolutionOutcomeWithDetails = ResolutionOutcome & {
  rewards?: IncidentToCampaignPacket['rewards']
  falloutTags?: IncidentToCampaignPacket['falloutTags']
  powerImpact?: PowerImpactSummary
  injuries?: IncidentToCampaignPacket['injuries']
}

type CampaignToIncidentHook = (
  packet: CampaignToIncidentPacket,
  currentCase: CaseInstance,
  state: GameState
) => void

type FactionReportState = Pick<
  GameState,
  | 'agency'
  | 'cases'
  | 'clearanceLevel'
  | 'containmentRating'
  | 'events'
  | 'funding'
  | 'knowledge'
  | 'market'
  | 'reports'
>

function safeNumber(value: unknown, fallback: number) {
  return typeof value === 'number' && !Number.isNaN(value) ? value : fallback
}

function cloneFundingStateForCanonicalize(
  fs: NonNullable<AgencyState['fundingState']>
): FundingState {
  return {
    ...fs,
    fundingHistory: fs.fundingHistory.map((entry) => ({ ...entry })),
    procurementBacklog: fs.procurementBacklog.map((entry) => ({ ...entry })),
  }
}

function canonicalizeAgencyState(base: Partial<AgencyState> | null | undefined): AgencyState {
  const lastHiddenCellInfrastructureCompromiseWeek =
    typeof base?.lastHiddenCellInfrastructureCompromiseWeek === 'number' &&
    Number.isFinite(base.lastHiddenCellInfrastructureCompromiseWeek)
      ? Math.max(1, Math.trunc(base.lastHiddenCellInfrastructureCompromiseWeek))
      : undefined
  const lastHiddenCellInfrastructureCompromiseAmount =
    typeof base?.lastHiddenCellInfrastructureCompromiseAmount === 'number' &&
    Number.isFinite(base.lastHiddenCellInfrastructureCompromiseAmount)
      ? Math.max(0, Math.trunc(base.lastHiddenCellInfrastructureCompromiseAmount))
      : undefined
  // SPE-2710: all-or-nothing — incomplete pairs must not lock a week without a note.
  const hasCompleteInfrastructureCompromiseMarkers =
    lastHiddenCellInfrastructureCompromiseWeek !== undefined &&
    lastHiddenCellInfrastructureCompromiseAmount !== undefined &&
    lastHiddenCellInfrastructureCompromiseAmount > 0

  const hiddenCellCovertGrowthLevel =
    typeof base?.hiddenCellCovertGrowthLevel === 'number' &&
    Number.isFinite(base.hiddenCellCovertGrowthLevel)
      ? Math.max(
          0,
          Math.min(
            HIDDEN_CELL_COVERT_GROWTH_LEVEL_MAX,
            Math.trunc(base.hiddenCellCovertGrowthLevel)
          )
        )
      : undefined
  const hiddenCellDetectionNarrowing =
    typeof base?.hiddenCellDetectionNarrowing === 'number' &&
    Number.isFinite(base.hiddenCellDetectionNarrowing)
      ? Math.max(
          0,
          Math.min(
            HIDDEN_CELL_DETECTION_NARROWING_MAX,
            Math.trunc(base.hiddenCellDetectionNarrowing)
          )
        )
      : undefined
  const lastHiddenCellCovertGrowthWeek =
    typeof base?.lastHiddenCellCovertGrowthWeek === 'number' &&
    Number.isFinite(base.lastHiddenCellCovertGrowthWeek)
      ? Math.max(1, Math.trunc(base.lastHiddenCellCovertGrowthWeek))
      : undefined
  const lastHiddenCellCovertGrowthAmount =
    typeof base?.lastHiddenCellCovertGrowthAmount === 'number' &&
    Number.isFinite(base.lastHiddenCellCovertGrowthAmount)
      ? Math.max(
          0,
          Math.min(HIDDEN_CELL_COVERT_GROWTH_MAX, Math.trunc(base.lastHiddenCellCovertGrowthAmount))
        )
      : undefined
  const lastHiddenCellDetectionNarrowingAmount =
    typeof base?.lastHiddenCellDetectionNarrowingAmount === 'number' &&
    Number.isFinite(base.lastHiddenCellDetectionNarrowingAmount)
      ? Math.max(
          0,
          Math.min(
            HIDDEN_CELL_DETECTION_NARROWING_TICK_MAX,
            Math.trunc(base.lastHiddenCellDetectionNarrowingAmount)
          )
        )
      : undefined
  // SPE-2714: week marker requires at least one applied amount so a week cannot lock without a note.
  const hasCompleteCovertGrowthMarkers =
    lastHiddenCellCovertGrowthWeek !== undefined &&
    ((lastHiddenCellCovertGrowthAmount !== undefined && lastHiddenCellCovertGrowthAmount > 0) ||
      (lastHiddenCellDetectionNarrowingAmount !== undefined &&
        lastHiddenCellDetectionNarrowingAmount > 0))

  return {
    containmentRating: safeNumber(base?.containmentRating, 0),
    clearanceLevel: safeNumber(base?.clearanceLevel, 1),
    funding: safeNumber(base?.funding, 0),
    supportAvailable: safeNumber(base?.supportAvailable, 0),
    ...(typeof base?.maintenanceSpecialistsAvailable === 'number'
      ? { maintenanceSpecialistsAvailable: base.maintenanceSpecialistsAvailable }
      : {}),
    ...(hasCompleteInfrastructureCompromiseMarkers
      ? {
          lastHiddenCellInfrastructureCompromiseWeek,
          lastHiddenCellInfrastructureCompromiseAmount,
        }
      : {}),
    ...(hiddenCellCovertGrowthLevel !== undefined ? { hiddenCellCovertGrowthLevel } : {}),
    ...(hiddenCellDetectionNarrowing !== undefined ? { hiddenCellDetectionNarrowing } : {}),
    ...(hasCompleteCovertGrowthMarkers
      ? {
          lastHiddenCellCovertGrowthWeek,
          lastHiddenCellCovertGrowthAmount: lastHiddenCellCovertGrowthAmount ?? 0,
          lastHiddenCellDetectionNarrowingAmount: lastHiddenCellDetectionNarrowingAmount ?? 0,
        }
      : {}),
    ...(typeof base?.protocolSelectionLimit === 'number'
      ? { protocolSelectionLimit: base.protocolSelectionLimit }
      : {}),
    ...(Array.isArray(base?.activeProtocolIds)
      ? { activeProtocolIds: [...base.activeProtocolIds] }
      : {}),
    ...(typeof base?.coordinationFrictionActive === 'boolean'
      ? { coordinationFrictionActive: base.coordinationFrictionActive }
      : {}),
    ...(typeof base?.coordinationFrictionReason === 'string'
      ? { coordinationFrictionReason: base.coordinationFrictionReason }
      : {}),
    ...(Array.isArray(base?.progressionUnlockIds)
      ? { progressionUnlockIds: [...base.progressionUnlockIds] }
      : {}),
    ...(base?.fundingState
      ? { fundingState: cloneFundingStateForCanonicalize(base.fundingState) }
      : {}),
    ...(base?.courierShellFront ? { courierShellFront: { ...base.courierShellFront } } : {}),
  }
}

function getCaseSubjectType(currentCase: CaseInstance): KnowledgeSubjectType {
  return (currentCase as CaseWithSubjectType).subjectType ?? 'anomaly'
}

function getCampaignToIncidentHook() {
  const root = globalThis as typeof globalThis & {
    campaignToIncidentHook?: CampaignToIncidentHook
  }

  return typeof root.campaignToIncidentHook === 'function' ? root.campaignToIncidentHook : undefined
}

function computeFundingDelta(
  report: WeeklyReport,
  config: GameState['config'],
  rewardByCaseId: Partial<Record<string, MissionRewardBreakdown>>
) {
  const rewardDelta = [
    ...report.resolvedCases,
    ...report.failedCases,
    ...report.partialCases,
    ...report.unresolvedTriggers,
  ].reduce((sum, caseId) => sum + (rewardByCaseId[caseId]?.fundingDelta ?? 0), 0)

  return config.fundingBasePerWeek + rewardDelta
}

function computeContainmentDelta(
  report: WeeklyReport,
  config: GameState['config'],
  rewardByCaseId: Partial<Record<string, MissionRewardBreakdown>>
) {
  const rewardDelta = [
    ...report.resolvedCases,
    ...report.failedCases,
    ...report.partialCases,
    ...report.unresolvedTriggers,
  ].reduce((sum, caseId) => sum + (rewardByCaseId[caseId]?.containmentDelta ?? 0), 0)

  return -config.containmentWeeklyDecay + rewardDelta
}

function computeClearanceLevel(cumulativeScore: number, thresholds: number[]) {
  const sortedThresholds = [...thresholds].sort((a, b) => a - b)

  if (sortedThresholds.length === 0) {
    return 1
  }

  let level = 1

  for (const threshold of sortedThresholds) {
    if (cumulativeScore >= threshold) {
      level += 1
      continue
    }

    break
  }

  return Math.max(level - 1, 1)
}

function isBootstrapWeeklyReport(report: WeeklyReport) {
  return (
    report.week === 1 &&
    report.rngStateBefore === 1000 &&
    report.rngStateAfter === 1001 &&
    report.newCases.length === 0 &&
    report.progressedCases.length === 0 &&
    report.resolvedCases.length === 0 &&
    report.failedCases.length === 0 &&
    report.partialCases.length === 0 &&
    report.unresolvedTriggers.length === 0 &&
    report.spawnedCases.length === 0 &&
    report.maxStage === 1 &&
    report.avgFatigue === 0 &&
    report.teamStatus.length === 0 &&
    report.notes.length === 0 &&
    report.caseSnapshots === undefined
  )
}

function getSimulationSourceReports(reports: WeeklyReport[]) {
  if (reports.length === 0) {
    return reports
  }

  if (isBootstrapWeeklyReport(reports[0])) {
    return reports.slice(1)
  }

  return reports
}

function releaseTeams(teams: GameState['teams'], releasedTeamIds: string[]): GameState['teams'] {
  if (releasedTeamIds.length === 0) {
    return teams
  }

  return Object.fromEntries(
    Object.entries(teams).map(([id, team]) => [
      id,
      releasedTeamIds.includes(id)
        ? {
            ...team,
            status: team.status ? { ...team.status, assignedCaseId: null } : team.status,
          }
        : team,
    ])
  )
}

function getMissionFatigue(config: GameState['config']) {
  return config.durationModel === 'attrition'
    ? config.attritionPerWeek
    : Math.max(1, config.attritionPerWeek - 1)
}

function getRecoveryFatigue(config: GameState['config']) {
  return Math.max(1, Math.floor(config.attritionPerWeek / 2))
}

function applyAgentFatigue(
  agents: GameState['agents'],
  teams: GameState['teams'],
  config: GameState['config'],
  activeTeamIds: string[],
  cases: GameState['cases'],
  activeTeamStressModifiers: Record<string, number> = {},
  /** SPE-99: week-close fatigue runs after assignment release; use pre-resolution snapshot for fieldBase modes. */
  deployedRecoveryLookup?: { teams: GameState['teams']; cases: GameState['cases'] }
) {
  const activeAgentStressById = new Map<string, number>()
  const activeAgentIds = new Set(
    activeTeamIds.flatMap((teamId) => {
      const team = teams[teamId]
      const memberIds = team ? getTeamMemberIds(team) : []
      const stressModifier = activeTeamStressModifiers[teamId] ?? 0

      for (const agentId of memberIds) {
        activeAgentStressById.set(agentId, stressModifier)
      }

      return memberIds
    })
  )
  const energyActiveAgentIds = new Set(
    activeTeamIds.flatMap((teamId) => {
      const team = (deployedRecoveryLookup?.teams ?? teams)[teamId]
      return team ? getTeamMemberIds(team) : []
    })
  )
  const trainingAgentIds = new Set(
    Object.entries(agents)
      .filter(([, agent]) => agent.assignment?.state === 'training')
      .map(([agentId]) => agentId)
  )
  const missionFatigue = getMissionFatigue(config)
  const recoveryFatigue = getRecoveryFatigue(config)
  const recoveryTeams = deployedRecoveryLookup?.teams ?? teams
  const recoveryCases = deployedRecoveryLookup?.cases ?? cases
  const recoveryModeByAgent = buildDeployedRecoveryModeByAgentId(
    recoveryTeams,
    recoveryCases,
    activeTeamIds
  )

  return Object.fromEntries(
    Object.entries(agents).map(([id, agent]) => {
      let delta: number
      if (activeAgentIds.has(id)) {
        const rawDelta = Math.max(
          1,
          Math.round(missionFatigue * (1 + (activeAgentStressById.get(id) ?? 0)))
        )
        const mode = recoveryModeByAgent.get(id) ?? 'ordinary_rest'
        delta = scaleDeployedMissionFatigueDelta(rawDelta, mode)
      } else if (trainingAgentIds.has(id)) {
        delta = -(agent.recoveryRateBonus ?? 0)
      } else {
        delta = -(recoveryFatigue + (agent.recoveryRateBonus ?? 0))
      }

      if (agent.status === 'dead' || agent.status === 'resigned') {
        return [id, { ...agent, fatigue: clamp(agent.fatigue + delta, 0, 100) }]
      }
      const active = energyActiveAgentIds.has(id)
      const training = trainingAgentIds.has(id)
      const channels = agent.fatigueChannels ?? createDefaultFatigueChannels()
      const exertion = applyResponderEnergyExertion(
        agent,
        active ? 'prolonged_field_operation' : training ? 'patrol' : 'idle_upkeep',
        channels
      )
      const energyBudget =
        active || training
          ? exertion.energyBudget
          : applyResponderEnergyRecovery(exertion.energyBudget)

      return [
        id,
        {
          ...agent,
          fatigue: clamp(agent.fatigue + delta, 0, 100),
          energyBudget,
          ...(exertion.fatigueChannels !== channels
            ? { fatigueChannels: exertion.fatigueChannels }
            : {}),
        },
      ]
    })
  )
}

function getAverageRosterFatigue(agents: GameState['agents']) {
  const values = Object.values(agents)
  if (values.length === 0) {
    return 0
  }

  return Math.round(values.reduce((sum, agent) => sum + agent.fatigue, 0) / values.length)
}

function buildReportCaseSnapshot(
  currentCase: CaseInstance,
  knowledge?: KnowledgeStateMap
): WeeklyReportCaseSnapshot {
  const caseKnowledge: Record<string, KnowledgeState> = {}
  const explanationParts: string[] = []

  if (knowledge && currentCase.assignedTeamIds.length > 0) {
    for (const teamId of currentCase.assignedTeamIds) {
      const key = getKnowledgeKey(teamId, currentCase.id)
      const ks = knowledge[key]

      if (ks) {
        caseKnowledge[teamId] = ks
        let part = `[${teamId}] ${ks.tier}`

        if (ks.notes) {
          part += `: ${ks.notes}`
        }

        const extra = [
          explainFusion(ks),
          explainDecay(ks),
          explainRelayChain(ks),
          explainHazardKnowledge(ks),
        ]
          .filter(Boolean)
          .join(' | ')

        if (extra) {
          part += ` (${extra})`
        }

        explanationParts.push(part)
      }
    }
  }

  const spatialExplanation = explainSpatialState(
    currentCase.siteLayer,
    currentCase.visibilityState,
    currentCase.transitionType,
    currentCase.spatialFlags
  )

  if (spatialExplanation) {
    explanationParts.push(spatialExplanation)
  }

  const joinedExplanation = explanationParts.join(' | ')
  const revealExplanation =
    joinedExplanation.length > 0 && joinedExplanation !== 'No spatial constraints.'
      ? joinedExplanation
      : undefined

  return {
    caseId: currentCase.id,
    title: currentCase.title,
    kind: currentCase.kind,
    mode: currentCase.mode,
    status: currentCase.status,
    stage: currentCase.stage,
    deadlineRemaining: currentCase.deadlineRemaining,
    durationWeeks: currentCase.durationWeeks,
    weeksRemaining: currentCase.weeksRemaining,
    assignedTeamIds: [...currentCase.assignedTeamIds],
    knowledge: Object.keys(caseKnowledge).length > 0 ? caseKnowledge : undefined,
    ...(revealExplanation !== undefined ? { revealExplanation } : {}),
  }
}

function buildReportCaseSnapshots(
  state: FactionReportState,
  missionResultByCaseId: Partial<Record<string, MissionResult>>,
  rewardByCaseId: Partial<Record<string, MissionRewardBreakdown>>,
  performanceByCaseId: Partial<Record<string, PerformanceMetricSummary>>,
  powerImpactByCaseId: Partial<Record<string, PowerImpactSummary>>,
  aggregateBattleByCaseId: Partial<Record<string, AggregateBattleCampaignSummary>>
) {
  const cases = state.cases
  const anchorDistortion = buildFactionStates(state)[0]?.distortion ?? 0
  const anchorDistortionStates = getDistortionStatesForScore(anchorDistortion)

  return Object.fromEntries(
    Object.values(cases).map((currentCase) => {
      const base = buildReportCaseSnapshot(currentCase, state.knowledge)
      const extra: Partial<WeeklyReportCaseSnapshot> = {}
      const distortion = mergeDistortionStates(currentCase.distortion, anchorDistortionStates)

      if (missionResultByCaseId[currentCase.id] !== undefined) {
        extra.missionResult = missionResultByCaseId[currentCase.id]
      }

      if (rewardByCaseId[currentCase.id] !== undefined) {
        extra.rewardBreakdown = rewardByCaseId[currentCase.id]
      }

      if (performanceByCaseId[currentCase.id] !== undefined) {
        extra.performanceSummary = performanceByCaseId[currentCase.id]
      }

      if (powerImpactByCaseId[currentCase.id] !== undefined) {
        extra.powerImpact = powerImpactByCaseId[currentCase.id]
      }

      if (aggregateBattleByCaseId[currentCase.id] !== undefined) {
        extra.aggregateBattle = aggregateBattleByCaseId[currentCase.id]
      }

      if (distortion.length > 0) {
        extra.distortion = distortion
      }

      return [
        currentCase.id,
        {
          ...base,
          ...extra,
        },
      ]
    })
  )
}

function inferAggregateBattleSiteLayer(
  currentCase: Pick<CaseInstance, 'siteLayer' | 'tags' | 'kind'>
): NonNullable<CaseInstance['siteLayer']> {
  if (currentCase.siteLayer) {
    return currentCase.siteLayer
  }

  if (currentCase.tags.some((tag) => ['vault', 'catacomb', 'archive', 'chapel'].includes(tag))) {
    return 'interior'
  }

  return currentCase.kind === 'raid' ? 'transition' : 'exterior'
}

function inferAggregateBattleVisibilityState(
  currentCase: Pick<CaseInstance, 'visibilityState' | 'tags'>
): NonNullable<CaseInstance['visibilityState']> {
  if (currentCase.visibilityState) {
    return currentCase.visibilityState
  }

  if (
    currentCase.tags.some((tag) => ['fog', 'blackout', 'smoke', 'mirror', 'archive'].includes(tag))
  ) {
    return 'obstructed'
  }

  if (currentCase.tags.some((tag) => ['perimeter', 'street', 'watchtower'].includes(tag))) {
    return 'exposed'
  }

  return 'clear'
}

function inferAggregateBattleTransitionType(
  currentCase: Pick<CaseInstance, 'transitionType' | 'tags' | 'kind'>
): NonNullable<CaseInstance['transitionType']> {
  if (currentCase.transitionType) {
    return currentCase.transitionType
  }

  if (
    currentCase.tags.some((tag) =>
      ['vault', 'catacomb', 'reliquary', 'chapel', 'bunker', 'containment'].includes(tag)
    )
  ) {
    return 'chokepoint'
  }

  return currentCase.kind === 'raid' ? 'threshold' : 'open-approach'
}

function buildAggregateBattleAreasForOperation(currentCase: CaseInstance): AggregateBattleArea[] {
  const transitionType = inferAggregateBattleTransitionType(currentCase)
  const centerFrontage = transitionType === 'chokepoint' ? 4 : 6
  const flankFrontage = transitionType === 'chokepoint' ? 3 : 5

  return [
    {
      id: 'att-reserve',
      label: 'Operator Reserve',
      kind: 'reserve',
      occupancyCapacity: 8,
      frontageCapacity: 2,
      adjacent: ['center-line', 'left-flank'],
    },
    {
      id: 'att-support',
      label: 'Operator Support',
      kind: 'support',
      occupancyCapacity: 4,
      frontageCapacity: 1,
      adjacent: ['left-flank'],
    },
    {
      id: 'center-line',
      label: transitionType === 'chokepoint' ? 'Breach Line' : 'Central Line',
      kind: 'line',
      occupancyCapacity: 8,
      frontageCapacity: centerFrontage,
      adjacent: ['att-reserve', 'def-reserve', 'left-flank'],
    },
    {
      id: 'left-flank',
      label: transitionType === 'chokepoint' ? 'Service Lane' : 'Left Flank',
      kind: 'line',
      occupancyCapacity: 6,
      frontageCapacity: flankFrontage,
      adjacent: ['att-reserve', 'att-support', 'center-line', 'def-support'],
    },
    {
      id: 'def-reserve',
      label: 'Hostile Reserve',
      kind: 'reserve',
      occupancyCapacity: 8,
      frontageCapacity: 2,
      adjacent: ['center-line', 'def-support'],
    },
    {
      id: 'def-support',
      label: 'Hostile Support',
      kind: 'support',
      occupancyCapacity: 4,
      frontageCapacity: 1,
      adjacent: ['left-flank', 'def-reserve'],
    },
  ]
}

function classifyAggregateBattleFamilyForTeam(team: Team, agents: GameState['agents']) {
  const profile = buildTeamCompositionProfile(team, agents)
  const memberIds = getTeamMemberIds(team)

  if (
    team.tags.includes('lab-kit') &&
    profile.derivedStats.investigation + profile.derivedStats.support >=
      profile.derivedStats.fieldPower + 12
  ) {
    return 'artillery_section' as const
  }

  if (
    memberIds.length >= 4 ||
    profile.derivedStats.fieldPower >= 48 ||
    profile.derivedStats.containment >= 48
  ) {
    return 'line_company' as const
  }

  return 'mounted_wing' as const
}

function buildAggregateBattleOperatorForce(input: {
  currentCase: CaseInstance
  state: GameState
  assignedTeamLeaderBonuses: Record<string, LeaderBonus>
}) {
  const units: AggregateBattleUnit[] = []
  const commandOverlays: AggregateBattleCommandOverlay[] = []

  input.currentCase.assignedTeamIds.forEach((teamId, index) => {
    const team = input.state.teams[teamId]
    if (!team) {
      return
    }

    const profile = buildTeamCompositionProfile(team, input.state.agents)
    const memberCount = Math.max(1, getTeamMemberIds(team).length)
    const family = classifyAggregateBattleFamilyForTeam(team, input.state.agents)
    const overlayId = `${input.currentCase.id}-${teamId}-command`
    const startAreaId =
      family === 'artillery_section' ? 'att-support' : index === 0 ? 'att-reserve' : 'att-support'
    const plannedPath =
      family === 'artillery_section'
        ? ['left-flank', 'def-support']
        : index === 0
          ? ['center-line', 'def-reserve']
          : ['left-flank', 'center-line']
    const strengthSteps = clamp(
      Math.round(
        memberCount /
          (family === 'artillery_section' ? 2.5 : family === 'mounted_wing' ? 1.75 : 1.5)
      ),
      1,
      family === 'artillery_section' ? 3 : 4
    )

    units.push({
      id: `${input.currentCase.id}-${teamId}`,
      label: team.name,
      sideId: 'operators',
      family,
      strengthSteps,
      areaId: startAreaId,
      order: family === 'artillery_section' ? 'screen' : index === 0 ? 'press' : 'advance',
      plannedPath,
      meleeFactor: clamp(
        Math.round(
          (profile.derivedStats.fieldPower * 0.55 +
            profile.derivedStats.containment * 0.35 +
            profile.derivedStats.cohesion * 0.1) /
            12
        ) + (family === 'mounted_wing' ? 1 : 0),
        3,
        9
      ),
      missileFactor:
        family === 'artillery_section'
          ? clamp(
              Math.round(
                (profile.derivedStats.investigation * 0.4 + profile.derivedStats.support * 0.6) / 12
              ),
              4,
              9
            )
          : family === 'mounted_wing'
            ? clamp(
                Math.round(
                  (profile.derivedStats.fieldPower + profile.derivedStats.investigation) / 22
                ),
                1,
                6
              )
            : clamp(
                Math.round(
                  (profile.derivedStats.fieldPower + profile.derivedStats.investigation) / 26
                ),
                1,
                5
              ),
      defenseFactor: clamp(
        Math.round(
          (profile.derivedStats.overall +
            profile.derivedStats.readiness +
            profile.derivedStats.cohesion) /
            36
        ),
        3,
        8
      ),
      morale: clamp(
        Math.round((profile.derivedStats.cohesion + profile.derivedStats.readiness) / 2),
        42,
        92
      ),
      readiness: clamp(profile.derivedStats.readiness, 35, 95),
      commanderOverlayId: input.assignedTeamLeaderBonuses[teamId] ? overlayId : undefined,
    })

    const leaderBonus = input.assignedTeamLeaderBonuses[teamId]
    if (leaderBonus) {
      commandOverlays.push(
        createAggregateBattleCommandOverlayFromLeaderBonus({
          id: overlayId,
          sideId: 'operators',
          label: `${team.name} Command`,
          areaId: startAreaId,
          anchorUnitId: `${input.currentCase.id}-${teamId}`,
          leaderBonus,
          authority: input.state.legitimacy?.sanctionLevel,
        })
      )
    }
  })

  return {
    units,
    commandOverlays,
  }
}

function buildAggregateBattleHostileUnits(currentCase: CaseInstance): AggregateBattleUnit[] {
  const needsSpecialUnit =
    currentCase.stage >= 3 ||
    currentCase.tags.some((tag) =>
      ['occult', 'ritual', 'vampire', 'anomaly', 'reliquary', 'breach', 'raid'].includes(tag)
    )
  const frontlineFamily =
    currentCase.tags.some((tag) => ['cult', 'swarm', 'outbreak', 'horde'].includes(tag)) ||
    currentCase.stage >= 4
      ? 'horde_mass'
      : 'line_company'
  const frontlineSteps = clamp(
    2 + Math.round(currentCase.stage / 2),
    2,
    frontlineFamily === 'horde_mass' ? 3 : 4
  )
  const specialLabel = currentCase.tags.includes('reliquary')
    ? 'Reliquary Guardian'
    : currentCase.tags.includes('vampire')
      ? 'Predator Alpha'
      : currentCase.tags.includes('ritual') || currentCase.tags.includes('occult')
        ? 'Ritual Vanguard'
        : currentCase.tags.includes('infrastructure')
          ? 'Grid Warden'
          : 'Anomaly Anchor'

  const units: AggregateBattleUnit[] = [
    {
      id: `${currentCase.id}-hostile-line`,
      label: frontlineFamily === 'horde_mass' ? 'Hostile Mass' : 'Hostile Screen',
      sideId: 'hostiles',
      family: frontlineFamily,
      strengthSteps: frontlineSteps,
      areaId: 'center-line',
      order: 'hold',
      meleeFactor: clamp(
        Math.round((currentCase.difficulty.combat * 0.6 + currentCase.stage * 12) / 6),
        4,
        9
      ),
      missileFactor: clamp(Math.round(currentCase.difficulty.utility / 12), 0, 4),
      defenseFactor: clamp(
        Math.round((currentCase.difficulty.combat + currentCase.difficulty.utility) / 14),
        3,
        8
      ),
      morale: clamp(48 + currentCase.stage * 4, 36, 80),
      readiness: clamp(44 + currentCase.stage * 5, 34, 84),
    },
  ]

  if (needsSpecialUnit) {
    units.push({
      id: `${currentCase.id}-hostile-special`,
      label: specialLabel,
      sideId: 'hostiles',
      family: 'special_creature',
      strengthSteps: 1,
      areaId: 'def-support',
      order: 'press',
      plannedPath: ['left-flank', 'att-support'],
      meleeFactor: clamp(
        Math.round((currentCase.difficulty.combat + currentCase.difficulty.utility) / 8) +
          currentCase.stage,
        6,
        10
      ),
      missileFactor: currentCase.tags.some((tag) => ['ritual', 'signal', 'occult'].includes(tag))
        ? clamp(
            Math.round((currentCase.difficulty.investigation + currentCase.stage * 6) / 10),
            2,
            6
          )
        : 0,
      defenseFactor: clamp(
        Math.round((currentCase.difficulty.utility + currentCase.difficulty.investigation) / 10),
        5,
        9
      ),
      morale: clamp(56 + currentCase.stage * 5, 46, 90),
      readiness: clamp(54 + currentCase.stage * 5, 44, 90),
      specialDurability: {
        hitsToBreak: 3,
      },
    })
  }

  if (currentCase.stage >= 4) {
    units.push({
      id: `${currentCase.id}-hostile-reserve`,
      label: 'Reserve Cell',
      sideId: 'hostiles',
      family: 'line_company',
      strengthSteps: 2,
      order: 'advance',
      reinforcement: {
        round: 2,
        areaId: 'def-reserve',
      },
      plannedPath: ['center-line'],
      meleeFactor: clamp(Math.round(currentCase.difficulty.combat / 8) + 3, 3, 7),
      defenseFactor: clamp(Math.round(currentCase.difficulty.utility / 12) + 3, 3, 7),
      morale: clamp(46 + currentCase.stage * 3, 34, 78),
      readiness: clamp(42 + currentCase.stage * 3, 32, 80),
    })
  }

  return units
}

function isEndgameSplitObjectiveOperationCase(currentCase: CaseInstance) {
  return (
    currentCase.kind === 'raid' &&
    currentCase.assignedTeamIds.length >= 2 &&
    (Boolean(currentCase.majorIncident) || currentCase.stage >= 4)
  )
}

function buildAggregateBattleCatastrophicUnits(currentCase: CaseInstance): AggregateBattleUnit[] {
  return [
    {
      id: `${currentCase.id}-catastrophe-core`,
      label: 'Catastrophic Core',
      sideId: 'catastrophe',
      family: 'special_creature',
      strengthSteps: 2,
      areaId: 'left-flank',
      order: 'press',
      plannedPath: ['center-line', 'att-reserve'],
      meleeFactor: clamp(Math.round(currentCase.difficulty.combat / 7) + 4, 6, 10),
      missileFactor: clamp(Math.round(currentCase.difficulty.utility / 11) + 1, 1, 6),
      defenseFactor: clamp(
        Math.round((currentCase.difficulty.combat + currentCase.difficulty.utility) / 11),
        6,
        10
      ),
      morale: clamp(58 + currentCase.stage * 4, 50, 94),
      readiness: clamp(56 + currentCase.stage * 4, 48, 94),
      specialDurability: {
        hitsToBreak: 4,
      },
    },
  ]
}

function buildAggregateBattleParallelObjectiveForOperation(
  currentCase: CaseInstance
): AggregateBattleParallelObjectiveTrack | undefined {
  if (currentCase.kind !== 'raid' || !currentCase.tags.includes('ritual')) {
    return undefined
  }

  return {
    kind: 'defend_operator_ritual',
    objectiveId: `${currentCase.id}-ritual-stabilization`,
    operatorUnitId: `${currentCase.id}-ritual-support`,
    sustainAreaIds: ['att-support', 'left-flank'],
    progressTarget: 2,
    disruptionThreshold: 3,
  }
}

function buildAggregateBattleObjectiveSupportUnits(
  currentCase: CaseInstance,
  parallelObjective: AggregateBattleParallelObjectiveTrack | undefined
): AggregateBattleUnit[] {
  if (!parallelObjective) {
    return []
  }

  return [
    {
      id: `${currentCase.id}-ritual-support`,
      label: 'Ritual Support Cell',
      sideId: 'operators',
      family: 'artillery_section',
      strengthSteps: 1,
      areaId: 'att-support',
      order: 'hold',
      meleeFactor: 1,
      missileFactor: 0,
      defenseFactor: 3,
      morale: 62,
      readiness: 64,
    },
  ]
}

function buildAggregateBattleCeasefireWindowForOperation(
  currentCase: CaseInstance
): AggregateBattleCeasefireWindow | undefined {
  if (!isEndgameSplitObjectiveOperationCase(currentCase)) {
    return undefined
  }

  return {
    startRound: 1,
    endRound: 1,
    responderSideId: 'operators',
    hostileSideId: 'hostiles',
    sharedThreatSideId: 'catastrophe',
    hostileActorUnitId: `${currentCase.id}-hostile-special`,
    objectiveId: `${currentCase.id}-split-objective-route-chain`,
    motive: 'selfish_status_quo_preservation',
    tacticalValue: 'specialist_knowledge',
  }
}

function resolveOperationAggregateBattle(
  currentCase: CaseInstance,
  state: GameState,
  assignedTeamLeaderBonuses: Record<string, LeaderBonus>
): AggregateBattleCampaignSummary | undefined {
  if (currentCase.kind !== 'raid' || currentCase.assignedTeamIds.length === 0) {
    return undefined
  }

  const context: AggregateBattleContext = {
    ...buildAggregateBattleContextFromCase({
      ...currentCase,
      siteLayer: inferAggregateBattleSiteLayer(currentCase),
      visibilityState: inferAggregateBattleVisibilityState(currentCase),
      transitionType: inferAggregateBattleTransitionType(currentCase),
      spatialFlags: [...(currentCase.spatialFlags ?? [])],
    }),
    defenderSideId: 'hostiles',
  }
  const areas = buildAggregateBattleAreasForOperation(currentCase)
  const operatorSupportAvailable = Math.max(
    0,
    (state.agency?.supportAvailable ?? 0) - (currentCase.supportShortfall ? 1 : 0)
  )
  const hostileSupportAvailable = clamp(
    currentCase.stage +
      (currentCase.kind === 'raid' ? 1 : 0) -
      (currentCase.supportShortfall ? 1 : 0),
    0,
    4
  )
  const ceasefireWindow = buildAggregateBattleCeasefireWindowForOperation(currentCase)
  const parallelObjectiveTrack = buildAggregateBattleParallelObjectiveForOperation(currentCase)
  const sides = [
    buildAggregateBattleSideState({
      id: 'operators',
      label: 'Containment Teams',
      reserveAreaId: 'att-reserve',
      supportAreaId: 'att-support',
      supportAvailable: operatorSupportAvailable,
      coordinationFrictionActive: Boolean(
        state.agency?.coordinationFrictionActive ?? state.coordinationFrictionActive
      ),
      legitimacy: state.legitimacy,
    }),
    buildAggregateBattleSideState({
      id: 'hostiles',
      label: 'Hostile Forces',
      reserveAreaId: 'def-reserve',
      supportAreaId: 'def-support',
      supportAvailable: hostileSupportAvailable,
      coordinationFrictionActive: currentCase.stage >= 4,
      legitimacy: {
        sanctionLevel:
          currentCase.tags.includes('cult') || currentCase.tags.includes('occult')
            ? 'unsanctioned'
            : currentCase.tags.includes('raid')
              ? 'tolerated'
              : 'covert',
      },
    }),
  ]
  if (ceasefireWindow) {
    sides.push(
      buildAggregateBattleSideState({
        id: 'catastrophe',
        label: 'Catastrophic Threat',
        reserveAreaId: 'def-reserve',
        supportAreaId: 'def-support',
        supportAvailable: clamp(currentCase.stage - 2, 1, 4),
        coordinationFrictionActive: false,
        legitimacy: {
          sanctionLevel: 'unsanctioned',
        },
      })
    )
  }
  const operatorForce = buildAggregateBattleOperatorForce({
    currentCase,
    state,
    assignedTeamLeaderBonuses,
  })

  if (operatorForce.units.length === 0) {
    return undefined
  }

  const battleInput: AggregateBattleInput = {
    battleId: `${currentCase.id}-week-${state.week}`,
    roundLimit: currentCase.stage >= 4 ? 3 : 2,
    areas,
    sides,
    units: [
      ...operatorForce.units,
      ...buildAggregateBattleObjectiveSupportUnits(currentCase, parallelObjectiveTrack),
      ...buildAggregateBattleHostileUnits(currentCase),
      ...(ceasefireWindow ? buildAggregateBattleCatastrophicUnits(currentCase) : []),
    ],
    context,
    commandOverlays: operatorForce.commandOverlays,
    ceasefireWindow,
    parallelObjectiveTrack,
  }
  const result = resolveAggregateBattle(battleInput)

  return buildAggregateBattleCampaignSummary({
    context,
    result,
    friendlySideId: 'operators',
    friendlyLabel: 'Containment Teams',
    hostileSideId: 'hostiles',
    hostileLabel: 'Hostile Forces',
  })
}

function buildAggregateBattleResolutionReasons(summary?: AggregateBattleCampaignSummary) {
  if (!summary) {
    return []
  }

  const reasons = [formatAggregateBattleCampaignSummary(summary)]

  if (summary.hostileRoutedUnits.length > 0) {
    reasons.push(`Routed hostile elements: ${summary.hostileRoutedUnits.join(', ')}.`)
  }

  if (summary.friendlyRoutedUnits.length > 0) {
    reasons.push(`Friendly elements forced back routed: ${summary.friendlyRoutedUnits.join(', ')}.`)
  }

  if (summary.specialDamage.length > 0) {
    reasons.push(
      `Durable contacts marked: ${summary.specialDamage
        .map((entry) => `${entry.label} ${entry.hitsTaken}/${entry.hitsToBreak}`)
        .join(', ')}.`
    )
  }

  return reasons
}

function buildAggregateBattleEventDraft(
  week: number,
  currentCase: Pick<CaseInstance, 'id' | 'title' | 'mode' | 'kind'>,
  summary: AggregateBattleCampaignSummary,
  ceasefireWindow?: AggregateBattleCeasefireWindow
): AnyOperationEventDraft {
  return {
    type: 'case.aggregate_battle',
    sourceSystem: 'incident',
    payload: {
      week,
      caseId: currentCase.id,
      caseTitle: currentCase.title,
      mode: currentCase.mode,
      kind: currentCase.kind,
      battleId: summary.battleId,
      roundsResolved: summary.roundsResolved,
      winnerSideId: summary.winnerSideId,
      winnerLabel: summary.winnerLabel,
      friendlyLabel: summary.friendlyLabel,
      hostileLabel: summary.hostileLabel,
      movementDeniedCount: summary.movementDeniedCount,
      friendlyRoutedCount: summary.friendlyRoutedUnits.length,
      hostileRoutedCount: summary.hostileRoutedUnits.length,
      friendlyRoutedUnits: [...summary.friendlyRoutedUnits],
      hostileRoutedUnits: [...summary.hostileRoutedUnits],
      specialDamageCount: summary.specialDamage.length,
      specialDamage: summary.specialDamage.map(
        (entry) =>
          `${entry.label} ${entry.hitsTaken}/${entry.hitsToBreak}${entry.destroyed ? ' broken' : ''}`
      ),
      parallelObjectiveId: summary.parallelObjective?.objectiveId,
      parallelObjectiveOutcome: summary.parallelObjective?.outcome,
      parallelObjectiveProgress: summary.parallelObjective
        ? `${summary.parallelObjective.progress}/${summary.parallelObjective.progressTarget}`
        : undefined,
      extractionRequired: summary.extractionFollowThrough?.required,
      extractionOutcome: summary.extractionFollowThrough?.outcome,
      extractionPressure: summary.extractionFollowThrough?.pressure,
      extractionResidualThreatUnits: summary.extractionFollowThrough?.residualThreatUnits,
      ceasefireApplied: Boolean(ceasefireWindow),
      ceasefireObjectiveId: ceasefireWindow?.objectiveId,
      ceasefireTacticalValue: ceasefireWindow?.tacticalValue,
    },
  }
}

type WeeklyCaseResolutionStrategy = ReturnType<typeof resolveCanonicalAssignedCaseForWeek> & {
  outcome: ResolutionOutcomeWithDetails
  aggregateBattleSummary?: AggregateBattleCampaignSummary
}

type SeededRng = ReturnType<typeof createSeededRng>

function buildMissionRewardGameContext(
  nextState: GameState,
  rewardByCaseId: Partial<Record<string, MissionRewardBreakdown>>,
  excludeCaseId?: string
) {
  const pendingAgencyStandingAwards = Object.entries(rewardByCaseId)
    .filter(([caseId]) => caseId !== excludeCaseId)
    .map(([, reward]) => reward?.agencyStanding)
    .filter((award): award is NonNullable<typeof award> => award !== undefined)
    .map((award) => ({ repeatKey: award.repeatKey }))

  return {
    ...nextState,
    pendingAgencyStandingAwards,
  }
}

interface WeeklyExecutionContext {
  sourceState: GameState
  nextState: GameState
  selectedDirectiveId: GameState['directiveState']['selectedId']
  initialCaseIds: string[]
  initialCaseIdSet: Set<string>
  processedCaseIds: Set<string>
  finalizedCaseIds: Set<string>
  progressedCases: string[]
  resolvedCases: string[]
  failedCases: string[]
  partialCases: string[]
  failedSpawnSources: string[]
  unresolvedTriggers: string[]
  spawnedCaseIds: string[]
  spawnedCaseIdSet: Set<string>
  spawnedCases: SpawnedCaseRecord[]
  eventDrafts: AnyOperationEventDraft[]
  activeTeamIds: Set<string>
  activeTeamStressModifiers: Record<string, number>
  rewardByCaseId: Partial<Record<string, MissionRewardBreakdown>>
  missionResultDraftByCaseId: Partial<Record<string, MissionResultInput>>
  missionResultByCaseId: Partial<Record<string, MissionResult>>
  performanceByCaseId: Partial<Record<string, PerformanceMetricSummary>>
  powerImpactByCaseId: Partial<Record<string, PowerImpactSummary>>
  aggregateBattleByCaseId: Partial<Record<string, AggregateBattleCampaignSummary>>
  initialRecruitmentPool: GameState['candidates']
  initialRecruitmentCandidateIdSet: Set<string>
  generatedRecruitmentCandidates: GameState['candidates']
  hubNotes?: ReportNote[]
  noteBaseTimestamp?: number
  /**
   * SPE-1699: per-agent effective downtime slot resolved at the start of `advanceQueues`,
   * before `advanceTrainingQueues` clears completed training assignments. Used by
   * `applyRecoveryDowntimeAfterMissions` so the closing week of academy training still
   * resolves as `training`.
   */
  downtimeSlotEffectiveByAgentId?: Record<string, DowntimeActivity>
}

interface BuiltWeeklyReport {
  report: WeeklyReport
  weekScore: number
}

interface AgencyMetricUpdate {
  finalState: GameState
  weekScore: number
}

function resolveAssignedCaseForWeek(
  currentCase: CaseInstance,
  state: GameState,
  rng: () => number,
  cardBonus?: {
    scoreAdjustment: number
    reasons: string[]
    fatigueAdjustmentByTeam: Record<string, number>
  }
): WeeklyCaseResolutionStrategy & {
  campaignToIncident?: CampaignToIncidentPacket
  incidentToCampaign?: IncidentToCampaignPacket
} {
  if (currentCase.assignedTeamIds.length === 0) {
    throw new Error(
      `resolveAssignedCaseForWeek requires at least one assigned team for ${currentCase.id}.`
    )
  }

  const primaryTeamId = currentCase.assignedTeamIds[0]
  const caseSubjectType = getCaseSubjectType(currentCase)
  const assignedTeamLeaderBonuses = buildAssignedTeamLeaderBonuses(
    currentCase.assignedTeamIds,
    state.teams,
    state.agents
  )
  const canonicalResolution = resolveCanonicalAssignedCaseForWeek(
    currentCase,
    state,
    rng,
    cardBonus
  )

  // SPE-64: Use explicit handoff contracts for campaign-to-incident and incident-to-campaign (bounded, non-breaking)
  // Build CampaignToIncidentPacket for this case/team (for explicit, testable handoff)
  const campaignToIncident: CampaignToIncidentPacket = {
    campaignId: (state as AdvanceWeekState).id ?? 'main',
    week: state.week,
    caseId: currentCase.id,
    caseTitle: currentCase.title,
    teamId: primaryTeamId,
    teamSnapshot: state.teams[primaryTeamId],
    campaignDirectives: [state.directiveState.selectedId].filter(Boolean) as string[],
    knowledgeState: state.knowledge[getKnowledgeKey(primaryTeamId, currentCase.id)] ?? {
      tier: 'unknown',
      entityId: primaryTeamId,
      entityType: 'team',
      subjectId: currentCase.id,
      subjectType: caseSubjectType,
    },
  }

  // Modular integration point: allow optional modules to inspect/modify the handoff packet
  // Example: campaignToIncidentHook can be set by optional modules to extend/modify the packet
  getCampaignToIncidentHook()?.(campaignToIncident, currentCase, state)
  const outcome: ResolutionOutcomeWithDetails = canonicalResolution.outcome
  const aggregateBattleSummary = resolveOperationAggregateBattle(
    canonicalResolution.effectiveCase,
    state,
    assignedTeamLeaderBonuses
  )
  const incidentToCampaign: IncidentToCampaignPacket = {
    caseId: currentCase.id,
    teamId: primaryTeamId,
    outcome: outcome.result,
    rewards: outcome.rewards,
    falloutTags: outcome.falloutTags ?? [],
    performanceSummary: outcome.performanceSummary,
    powerImpact: outcome.powerImpact,
    injuries: outcome.injuries,
  }

  // Return the original outcome object for downstream consumers, but attach the explicit contracts for testability
  return {
    effectiveCase: canonicalResolution.effectiveCase,
    assignedAgents: canonicalResolution.assignedAgents,
    assignedAgentLeaderBonuses: canonicalResolution.assignedAgentLeaderBonuses,
    activeTeamStressModifiers: canonicalResolution.activeTeamStressModifiers,
    outcome,
    aggregateBattleSummary,
    behaviorValidation: canonicalResolution.behaviorValidation,
    hiddenStateModalityTell: canonicalResolution.hiddenStateModalityTell,
    hiddenStateScouting: canonicalResolution.hiddenStateScouting,
    infiltrationStageMission: canonicalResolution.infiltrationStageMission,
    stealthLeaveBehindMission: canonicalResolution.stealthLeaveBehindMission,
    weakestLinkResult: canonicalResolution.weakestLinkResult,
    terminalDisposition: canonicalResolution.terminalDisposition,
    campaignToIncident,
    incidentToCampaign,
  }
}

function createWeeklyExecutionContext(
  state: GameState,
  noteBaseTimestamp?: number
): WeeklyExecutionContext {
  const initialCaseIds = Object.keys(state.cases)
  const initialRecruitmentPool = [...getRecruitmentPool(state)]

  // Shallow-copy all fields from state to nextState, preserving unknown fields for testability
  const nextState: AdvanceWeekState = {
    ...state,
    cases: { ...state.cases },
    teams: { ...state.teams },
    agents: { ...state.agents },
    knowledge: { ...state.knowledge },
  }
  return {
    sourceState: state,
    nextState,
    selectedDirectiveId: state.directiveState.selectedId,
    initialCaseIds,
    initialCaseIdSet: new Set(initialCaseIds),
    processedCaseIds: new Set(),
    finalizedCaseIds: new Set(),
    progressedCases: [],
    resolvedCases: [],
    failedCases: [],
    partialCases: [],
    failedSpawnSources: [],
    unresolvedTriggers: [],
    spawnedCaseIds: [],
    spawnedCaseIdSet: new Set(),
    spawnedCases: [],
    eventDrafts: [],
    activeTeamIds: new Set(),
    activeTeamStressModifiers: {},
    rewardByCaseId: {},
    missionResultDraftByCaseId: {},
    missionResultByCaseId: {},
    performanceByCaseId: {},
    powerImpactByCaseId: {},
    aggregateBattleByCaseId: {},
    initialRecruitmentPool,
    initialRecruitmentCandidateIdSet: new Set(
      initialRecruitmentPool.map((candidate) => candidate.id)
    ),
    generatedRecruitmentCandidates: [],
    noteBaseTimestamp,
  }
}

function recordProcessedCase(
  context: WeeklyExecutionContext,
  caseId: string,
  phase: 'resolveAssignments' | 'escalateCases'
) {
  if (!context.initialCaseIdSet.has(caseId)) {
    throw new Error(`${phase} attempted to process non-initial case ${caseId}.`)
  }

  if (context.processedCaseIds.has(caseId)) {
    throw new Error(`${phase} attempted to process case ${caseId} twice in one tick.`)
  }

  context.processedCaseIds.add(caseId)
}

function registerSpawnedCases(context: WeeklyExecutionContext, spawnedCases: SpawnedCaseRecord[]) {
  for (const spawned of spawnedCases) {
    if (context.initialCaseIdSet.has(spawned.caseId)) {
      throw new Error(`Spawned case ${spawned.caseId} collides with an initial case id.`)
    }

    if (context.processedCaseIds.has(spawned.caseId)) {
      throw new Error(`Spawned case ${spawned.caseId} was processed in the same tick.`)
    }

    if (context.spawnedCaseIdSet.has(spawned.caseId)) {
      throw new Error(`Spawned case ${spawned.caseId} was registered more than once.`)
    }

    context.spawnedCaseIdSet.add(spawned.caseId)
    context.spawnedCaseIds.push(spawned.caseId)
    context.spawnedCases.push(spawned)
  }
}

function appendSpawnedCaseEventDrafts(
  context: WeeklyExecutionContext,
  state: GameState,
  spawnedCases: SpawnedCaseRecord[]
) {
  for (const spawned of spawnedCases) {
    const currentCase = state.cases[spawned.caseId]
    const parentCase = spawned.parentCaseId ? state.cases[spawned.parentCaseId] : undefined

    if (!currentCase) {
      continue
    }

    context.eventDrafts.push({
      type: 'case.spawned',
      sourceSystem: 'incident',
      payload: {
        week: context.sourceState.week,
        caseId: currentCase.id,
        caseTitle: currentCase.title,
        templateId: currentCase.templateId,
        kind: currentCase.kind,
        stage: currentCase.stage,
        trigger: spawned.trigger,
        parentCaseId: spawned.parentCaseId,
        parentCaseTitle: parentCase?.title,
        ...(spawned.trigger === 'world_activity' && spawned.sourceReason
          ? { sourceReason: spawned.sourceReason }
          : {}),
      },
    })
  }
}

function assertExclusiveCaseBuckets(context: WeeklyExecutionContext) {
  assertExclusiveOutcomeBuckets({
    resolved: context.resolvedCases,
    failed: context.failedCases,
    partial: context.partialCases,
    unresolved: context.unresolvedTriggers,
  })
}

function getEventCaseIds(
  drafts: AnyOperationEventDraft[],
  type:
    'case.resolved' | 'case.failed' | 'case.partially_resolved' | 'case.escalated' | 'case.spawned'
) {
  const caseIds: string[] = []

  for (const draft of drafts) {
    switch (draft.type) {
      case 'case.resolved':
      case 'case.failed':
      case 'case.partially_resolved':
      case 'case.escalated':
      case 'case.spawned':
        if (draft.type === type) {
          caseIds.push(draft.payload.caseId)
        }
        break
      default:
        break
    }
  }

  return caseIds
}

function assertReportEventAlignment(context: WeeklyExecutionContext, report: WeeklyReport) {
  const checks = [
    ['case.resolved', report.resolvedCases],
    ['case.failed', report.failedCases],
    ['case.partially_resolved', report.partialCases],
    ['case.escalated', report.unresolvedTriggers],
    ['case.spawned', report.spawnedCases],
  ] as const

  for (const [type, expected] of checks) {
    const actual = getEventCaseIds(context.eventDrafts, type)

    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      throw new Error(`Weekly report drift detected for ${type}.`)
    }
  }
}

function assertReportNoteAlignment(context: WeeklyExecutionContext, report: WeeklyReport) {
  const reportNoteDrafts = getWeeklyReportNoteDrafts(context)
  const expected = buildDeterministicReportNotesFromEventDrafts(
    reportNoteDrafts,
    context.sourceState.week,
    context.noteBaseTimestamp
  )

  if (JSON.stringify(report.notes) !== JSON.stringify(expected)) {
    throw new Error('Weekly report notes drift detected from event draft reflections.')
  }
}

function getWeeklyReportNoteDrafts(context: WeeklyExecutionContext) {
  return [
    ...getHistoricalReportNoteDrafts(context.sourceState.events, context.sourceState.week),
    ...context.eventDrafts,
  ]
}

function aggregateOutcomePerformanceSummary(outcome: ResolutionOutcome): PerformanceMetricSummary {
  const fallback: PerformanceMetricSummary = {
    contribution: 0,
    threatHandled: 0,
    damageTaken: 0,
    healingPerformed: 0,
    evidenceGathered: 0,
    containmentActionsCompleted: 0,
  }

  if (!outcome.agentPerformance || outcome.agentPerformance.length === 0) {
    return fallback
  }

  return outcome.agentPerformance.reduce<PerformanceMetricSummary>(
    (summary, performance) => ({
      contribution: Number((summary.contribution + (performance.contribution ?? 0)).toFixed(2)),
      threatHandled: Number((summary.threatHandled + (performance.threatHandled ?? 0)).toFixed(2)),
      damageTaken: Number((summary.damageTaken + (performance.damageTaken ?? 0)).toFixed(2)),
      healingPerformed: Number(
        (summary.healingPerformed + (performance.healingPerformed ?? 0)).toFixed(2)
      ),
      evidenceGathered: Number(
        (summary.evidenceGathered + (performance.evidenceGathered ?? 0)).toFixed(2)
      ),
      containmentActionsCompleted: Number(
        (
          summary.containmentActionsCompleted + (performance.containmentActionsCompleted ?? 0)
        ).toFixed(2)
      ),
    }),
    fallback
  )
}

function aggregateOutcomePowerImpact(outcome: ResolutionOutcome): PowerImpactSummary {
  const fallback: PowerImpactSummary = {
    activeEquipmentIds: [],
    activeKitIds: [],
    activeProtocolIds: [],
    equipmentContributionDelta: 0,
    kitContributionDelta: 0,
    protocolContributionDelta: 0,
    equipmentScoreDelta: 0,
    kitScoreDelta: 0,
    protocolScoreDelta: 0,
    kitEffectivenessMultiplier: 1,
    protocolEffectivenessMultiplier: 1,
    notes: [],
  }

  if (!outcome.agentPerformance || outcome.agentPerformance.length === 0) {
    return fallback
  }

  const aggregate = { ...fallback }

  for (const performance of outcome.agentPerformance) {
    const powerImpact = performance.powerImpact

    if (!powerImpact) {
      continue
    }

    aggregate.activeEquipmentIds.push(...(powerImpact.activeEquipmentIds ?? []))
    aggregate.activeKitIds.push(...(powerImpact.activeKitIds ?? []))
    aggregate.activeProtocolIds.push(...(powerImpact.activeProtocolIds ?? []))
    aggregate.equipmentContributionDelta += powerImpact.equipmentContributionDelta ?? 0
    aggregate.kitContributionDelta += powerImpact.kitContributionDelta ?? 0
    aggregate.protocolContributionDelta += powerImpact.protocolContributionDelta ?? 0
    aggregate.equipmentScoreDelta += powerImpact.equipmentScoreDelta ?? 0
    aggregate.kitScoreDelta += powerImpact.kitScoreDelta ?? 0
    aggregate.protocolScoreDelta += powerImpact.protocolScoreDelta ?? 0
    aggregate.kitEffectivenessMultiplier = Number(
      (
        aggregate.kitEffectivenessMultiplier * (powerImpact.kitEffectivenessMultiplier ?? 1)
      ).toFixed(4)
    )
    aggregate.protocolEffectivenessMultiplier = Number(
      (
        aggregate.protocolEffectivenessMultiplier *
        (powerImpact.protocolEffectivenessMultiplier ?? 1)
      ).toFixed(4)
    )
    aggregate.notes.push(...(powerImpact.notes ?? []))
  }

  aggregate.activeEquipmentIds = [...new Set(aggregate.activeEquipmentIds)]
  aggregate.activeKitIds = [...new Set(aggregate.activeKitIds)]
  aggregate.activeProtocolIds = [...new Set(aggregate.activeProtocolIds)]
  aggregate.notes = [...new Set(aggregate.notes)]

  if (
    aggregate.equipmentContributionDelta !== 0 &&
    !aggregate.notes.some((note) => note.includes('Gear shifted contribution'))
  ) {
    aggregate.notes.push('Gear shifted contribution during resolution.')
  }

  if (
    aggregate.activeKitIds.length > 0 &&
    !aggregate.notes.some((note) => note.includes('Kits applied'))
  ) {
    aggregate.notes.push('Kits applied to active team composition.')
  }

  if (
    aggregate.protocolContributionDelta !== 0 &&
    !aggregate.notes.some((note) => note.includes('Protocols shifted contribution'))
  ) {
    aggregate.notes.push('Protocols shifted contribution during resolution.')
  }

  return aggregate
}

function applyActiveTriggerCooldowns(
  context: WeeklyExecutionContext,
  input: {
    agentIds: string[]
    triggerEvent:
      | 'OnCaseStart'
      | 'OnThreatEncounter'
      | 'OnStressGain'
      | 'OnLongCaseDurationCheck'
      | 'OnResolutionCheck'
      | 'OnExposure'
    caseData?: CaseInstance
    stressGainByAgentId?: Record<string, number>
  }
) {
  const updatedAgents = { ...context.nextState.agents }

  for (const agentId of input.agentIds) {
    let agent = updatedAgents[agentId]

    if (!agent) {
      continue
    }

    const stressGain = input.stressGainByAgentId?.[agentId] ?? 0

    if (input.triggerEvent === 'OnStressGain' && stressGain <= 0) {
      continue
    }

    const effects = resolveAgentAbilityEffects(agent, {
      phase: 'evaluation',
      triggerEvent: input.triggerEvent,
      caseData: input.caseData,
      supportTags: input.caseData
        ? [
            ...new Set([
              ...input.caseData.tags,
              ...input.caseData.requiredTags,
              ...input.caseData.preferredTags,
            ]),
          ]
        : undefined,
      stressGain,
    })

    for (const effect of effects) {
      if (effect.type !== 'active' || !effect.activeInMvp) {
        continue
      }

      agent = markActiveAbilityUsed(
        agent,
        effect.abilityId,
        context.sourceState.week,
        effect.cooldown
      )
    }

    updatedAgents[agentId] = agent
  }

  context.nextState.agents = updatedAgents
}

function applyWeeklyConcealmentActivation(
  context: WeeklyExecutionContext,
  caseId: string,
  caseData: CaseInstance
): CaseInstance {
  const globalFlags = context.nextState.globalFlags ?? context.sourceState.globalFlags ?? {}
  const activationContext = {
    globalFlags,
    hiddenModifierCount: countCaseHiddenModifiers(caseData, caseData.mapLayer),
  }
  const activation = resolveConcealmentActivation(caseData, activationContext)
  const activatedCase = mergeConcealmentActivationResult(caseData, activation)

  if (activatedCase !== caseData && activation.applied && activation.mode) {
    context.nextState.cases[caseId] = activatedCase
    const reason = activation.reason ?? 'unknown'
    context.eventDrafts.push({
      type: 'concealment.activated',
      sourceSystem: 'system',
      payload: {
        week: context.sourceState.week,
        caseId,
        caseTitle: caseData.title,
        mode: activation.mode,
        reason,
        summary: formatConcealmentActivationSummary(activation.mode, reason),
        detectionConfidence: activation.detectionConfidence,
        displacementTarget: activation.displacementTarget ?? null,
      },
    })
  }

  return activatedCase
}

function pushInfiltrationEncounterEventDraft(
  context: WeeklyExecutionContext,
  caseId: string,
  caseData: CaseInstance,
  eventType:
    | 'infiltration.awareness_complication'
    | 'infiltration.escalation_exposed'
    | 'infiltration.escalation_violent'
    | 'infiltration.cover_strain'
    | 'infiltration.weekly_encounter'
    | 'infiltration.leave_behind_tradeoff',
  summary: string,
  options?: {
    context?: ReturnType<typeof buildInfiltrationEncounterReportContext>
  }
) {
  context.eventDrafts.push({
    type: eventType,
    sourceSystem: 'system',
    payload: buildInfiltrationEncounterEventPayload({
      week: context.sourceState.week,
      caseId,
      caseTitle: caseData.title,
      summary,
      caseData,
      context: options?.context,
    }),
  })
}

function applyWeeklyInfiltrationProbe(
  context: WeeklyExecutionContext,
  caseId: string,
  caseData: CaseInstance
): CaseInstance {
  const probeResult = applyWeeklyInfiltrationProbeTick(caseData, context.sourceState.week)

  if (!probeResult.changed && probeResult.events.length === 0) {
    if (shouldEmitInfiltrationWeeklyEncounterNote(caseData) && caseData.status === 'in_progress') {
      const quietContext = buildInfiltrationEncounterReportContext(caseData)
      if (quietContext) {
        pushInfiltrationEncounterEventDraft(
          context,
          caseId,
          caseData,
          'infiltration.weekly_encounter',
          formatInfiltrationWeeklyEncounterSummary(quietContext),
          { context: quietContext }
        )
      }
    }

    return caseData
  }

  context.nextState.cases[caseId] = probeResult.case

  const reportContextAfterProbe =
    buildInfiltrationEncounterReportContextAfterProbe(caseData, probeResult.case) ??
    buildInfiltrationEncounterReportContext(probeResult.case)

  for (const event of probeResult.events) {
    const summary =
      reportContextAfterProbe !== undefined
        ? enrichInfiltrationThresholdSummary(event.summary, reportContextAfterProbe)
        : event.summary

    pushInfiltrationEncounterEventDraft(
      context,
      caseId,
      probeResult.case,
      `infiltration.${event.kind}`,
      summary,
      { context: reportContextAfterProbe }
    )
  }

  if (
    probeResult.events.length === 0 &&
    shouldEmitInfiltrationWeeklyEncounterNote(probeResult.case)
  ) {
    if (reportContextAfterProbe && probeResult.case.status === 'in_progress') {
      pushInfiltrationEncounterEventDraft(
        context,
        caseId,
        probeResult.case,
        'infiltration.weekly_encounter',
        formatInfiltrationWeeklyEncounterSummary(reportContextAfterProbe),
        { context: reportContextAfterProbe }
      )
    }
  }

  return probeResult.case
}

// Accept timingCheckState as parameter for shared cadence
function resolveAssignments(
  context: WeeklyExecutionContext,
  rng: SeededRng,
  timingCheckState: ReturnType<typeof createTimingCheckState>
) {
  // SPE-38: Track support pool and apply support shortage/fallout
  // Use agency.supportAvailable as canonical support pool for the week
  const hasConfiguredSupportCapacity =
    typeof context.sourceState.agency?.supportAvailable === 'number'
  let supportAvailable = hasConfiguredSupportCapacity
    ? (context.sourceState.agency?.supportAvailable ?? 0)
    : Number.POSITIVE_INFINITY
  const supportConsumptionPerCase = 1 // Each operation consumes 1 support
  const supportShortfallCases: string[] = []

  for (const caseId of context.initialCaseIds) {
    const stagedCase = context.nextState.cases[caseId]
    if (stagedCase?.supportShortfall) {
      context.nextState.cases[caseId] = { ...stagedCase, supportShortfall: false }
    }
  }

  for (const caseId of context.initialCaseIds) {
    if (context.finalizedCaseIds.has(caseId)) {
      continue
    }
    let currentCase = context.sourceState.cases[caseId]
    const existingAssignedTeamIds = currentCase.assignedTeamIds.filter((teamId) =>
      Boolean(context.nextState.teams[teamId])
    )

    if (currentCase.status !== 'in_progress' || existingAssignedTeamIds.length === 0) {
      if (
        currentCase.supportShortfall === true ||
        (currentCase.status === 'in_progress' &&
          currentCase.assignedTeamIds.length !== existingAssignedTeamIds.length)
      ) {
        context.nextState.cases[caseId] = {
          ...currentCase,
          assignedTeamIds: existingAssignedTeamIds,
          supportShortfall: false,
        }
      }
      continue
    }

    recordProcessedCase(context, caseId, 'resolveAssignments')
    context.progressedCases.push(caseId)
    existingAssignedTeamIds.forEach((teamId) => context.activeTeamIds.add(teamId))

    currentCase = applyWeeklyConcealmentActivation(context, caseId, currentCase)
    currentCase = applyWeeklyInfiltrationProbe(context, caseId, currentCase)
    currentCase = applyWeeklyHiddenStateScoutingReconPass(
      context.sourceState,
      currentCase,
      existingAssignedTeamIds
    )

    // SPE-38: Support consumption and shortage
    if (supportAvailable >= supportConsumptionPerCase) {
      supportAvailable -= supportConsumptionPerCase
      // Mark case as supported (no-op for now, but could annotate)
    } else {
      // Not enough support: mark for fallout/penalty
      supportShortfallCases.push(caseId)
      context.eventDrafts.push({
        type: 'support.shortfall',
        sourceSystem: 'system',
        payload: {
          week: context.sourceState.week,
          caseId,
          caseTitle: currentCase.title,
          remainingSupport: Math.max(0, supportAvailable),
        },
      })
    }

    const nextWeeksRemaining = Math.max(
      (currentCase.weeksRemaining ?? currentCase.durationWeeks) - 1,
      0
    )

    if (nextWeeksRemaining > 0) {
      // Use shared timing/check helper for bounded cadence
      if (
        shouldRunTimingCheck(timingCheckState, 'OnLongCaseDurationCheck', context.sourceState.week)
      ) {
        applyActiveTriggerCooldowns(context, {
          agentIds: getUniqueTeamMembers(
            existingAssignedTeamIds,
            context.nextState.teams,
            context.nextState.agents
          ).map((agent) => agent.id),
          triggerEvent: 'OnLongCaseDurationCheck',
          caseData: {
            ...currentCase,
            assignedTeamIds: existingAssignedTeamIds,
            weeksRemaining: nextWeeksRemaining,
          },
        })
      }
      context.nextState.cases[caseId] = {
        ...currentCase,
        assignedTeamIds: existingAssignedTeamIds,
        weeksRemaining: nextWeeksRemaining,
        supportShortfall: supportShortfallCases.includes(caseId),
      }
      continue
    }

    let cardBonus:
      | {
          scoreAdjustment: number
          reasons: string[]
          fatigueAdjustmentByTeam: Record<string, number>
        }
      | undefined

    if (context.nextState.partyCards) {
      const consumed = consumeResolutionPartyCards(context.nextState.partyCards, {
        caseId: currentCase.id,
        caseTags: [...currentCase.tags, ...currentCase.requiredTags, ...currentCase.preferredTags],
        teamIds: existingAssignedTeamIds,
      })

      context.nextState.partyCards = consumed.nextState

      if (consumed.bonus.scoreAdjustment !== 0 || consumed.bonus.consumedCardIds.length > 0) {
        const labels = consumed.bonus.consumedCardIds
          .map((cardId) => context.sourceState.partyCards?.cards[cardId]?.title ?? cardId)
          .join(', ')

        cardBonus = {
          scoreAdjustment: consumed.bonus.scoreAdjustment,
          reasons: [
            `Party cards: ${consumed.bonus.scoreAdjustment >= 0 ? '+' : ''}${consumed.bonus.scoreAdjustment.toFixed(1)}${labels ? ` (${labels})` : ''}`,
          ],
          fatigueAdjustmentByTeam: consumed.bonus.fatigueAdjustmentByTeam,
        }
      }
    }

    // Pass supportShortfall flag to resolution
    const isSupportShortfall = supportShortfallCases.includes(caseId)
    // Week-open prep (`prepareAgentsForWeek`) mutates `nextState` (recovery, field-base rotation,
    // …). Mission odds/scoring must use that same snapshot as roster-derived mutations (SPE-1654).
    const tacticalReadPreview = previewResolutionForTeamIds(
      {
        ...currentCase,
        assignedTeamIds: existingAssignedTeamIds,
        supportShortfall: isSupportShortfall,
      },
      context.nextState,
      existingAssignedTeamIds
    )

    const weeklyResolution = resolveAssignedCaseForWeek(
      {
        ...currentCase,
        assignedTeamIds: existingAssignedTeamIds,
        supportShortfall: isSupportShortfall,
      },
      context.nextState,
      rng.next,
      cardBonus
    )

    // SPE-38: Persist supportShortfall flag for testability/reporting
    context.nextState.cases[caseId] = {
      ...context.nextState.cases[caseId],
      supportShortfall: isSupportShortfall,
    }
    const {
      assignedAgentLeaderBonuses,
      activeTeamStressModifiers,
      outcome,
      aggregateBattleSummary,
      behaviorValidation,
      hiddenStateModalityTell,
      hiddenStateScouting,
      infiltrationStageMission,
      stealthLeaveBehindMission,
      weakestLinkResult,
      terminalDisposition,
    } = weeklyResolution

    let majorIncidentSettlement: MajorIncidentTerminalSettlementReceipt | undefined
    let effectiveCase = weeklyResolution.effectiveCase

    const missionSuccessDegrade = resolveMissionSuccessDegradeHint({
      behaviorValidation,
      infiltrationStageMission,
      stealthLeaveBehindMission,
    })

    // SPE-3076: settle from final authoritative outcome (including success→partial degrade).
    const majorIncidentFinalOutcome =
      outcome.result === 'success' && missionSuccessDegrade.shouldDegrade
        ? ('partial' as const)
        : outcome.result === 'success' || outcome.result === 'partial' || outcome.result === 'fail'
          ? outcome.result
          : null
    if (
      currentCase.majorIncident &&
      isOperationalMajorIncidentCase(currentCase) &&
      majorIncidentFinalOutcome
    ) {
      const existingReceipt = currentCase.majorIncident.settlementReceipt
      const existingReceipts = isValidMajorIncidentSettlementReceipt(existingReceipt)
        ? { [existingReceipt.receiptId]: existingReceipt }
        : undefined
      const settlementReasons =
        majorIncidentFinalOutcome === 'partial' &&
        outcome.result === 'success' &&
        missionSuccessDegrade.reason
          ? [...outcome.reasons, missionSuccessDegrade.reason]
          : outcome.reasons
      const settlement = settleMajorIncidentTerminal({
        currentCase: {
          ...currentCase,
          majorIncident: currentCase.majorIncident,
        },
        outcome: { result: majorIncidentFinalOutcome, reasons: settlementReasons },
        week: context.sourceState.week,
        existingReceipts,
      })
      if (settlement.kind === 'settled' || settlement.kind === 'idempotent_replay') {
        majorIncidentSettlement = settlement.receipt
        if (effectiveCase.majorIncident) {
          effectiveCase = {
            ...effectiveCase,
            majorIncident: attachMajorIncidentSettlementReceipt(
              effectiveCase.majorIncident,
              settlement.receipt
            ),
          }
        }
      }
    }

    Object.assign(context.activeTeamStressModifiers, activeTeamStressModifiers)
    context.nextState.teams = releaseTeams(context.nextState.teams, existingAssignedTeamIds)

    const assignedAgentIds = getUniqueTeamMembers(
      existingAssignedTeamIds,
      context.nextState.teams,
      context.nextState.agents
    ).map((agent) => agent.id)

    // Use shared timing/check helper for OnResolutionCheck (bounded)
    if (shouldRunTimingCheck(timingCheckState, 'OnResolutionCheck', context.sourceState.week)) {
      applyActiveTriggerCooldowns(context, {
        agentIds: assignedAgentIds,
        triggerEvent: 'OnCaseStart',
        caseData: effectiveCase,
      })
    }

    const preMissionResolutionAgentsForMomentum = assignedAgentIds
      .map((agentId) => context.nextState.agents[agentId])
      .filter((agent): agent is NonNullable<GameState['agents'][string]> => Boolean(agent))

    const missionAssignedAgents = preMissionResolutionAgentsForMomentum

    const missionAgentMutations = applyMissionResolutionAgentMutations({
      agents: context.nextState.agents,
      assignedAgents: missionAssignedAgents,
      assignedAgentLeaderBonuses,
      effectiveCase,
      outcome,
      week: context.sourceState.week,
      rng: rng.next,
      equipmentInstances: context.nextState.equipmentInstances,
      equipmentDeconstructionQueue: context.nextState.equipmentDeconstructionQueue,
      equipmentRecoveryOutcomes: context.nextState.equipmentRecoveryOutcomes,
    })

    context.nextState = {
      ...context.nextState,
      agents: missionAgentMutations.nextAgents,
      equipmentInstances: missionAgentMutations.nextEquipmentInstances,
    }
    context.nextState = reconcileContainmentBarrierIntegritySources(context.nextState)
    if (missionAgentMutations.fundingDelta !== 0) {
      context.nextState = {
        ...context.nextState,
        funding: context.nextState.funding + missionAgentMutations.fundingDelta,
      }
    }
    context.eventDrafts.push(...missionAgentMutations.eventDrafts)

    const performanceSummary = aggregateOutcomePerformanceSummary(outcome)
    const powerImpact = aggregateOutcomePowerImpact(outcome)
    const resolutionReasons = [
      ...outcome.reasons,
      ...buildAggregateBattleResolutionReasons(aggregateBattleSummary),
      ...(majorIncidentSettlement
        ? [formatMajorIncidentSettlementReason(majorIncidentSettlement)]
        : []),
    ]
    appendDetectionScanResolutionReason(
      resolutionReasons,
      behaviorValidation,
      hiddenStateScouting,
      effectiveCase,
      hiddenStateModalityTell
    )

    if (
      stealthLeaveBehindMission?.active &&
      stealthLeaveBehindMission.leaveBehindId &&
      stealthLeaveBehindMission.kind &&
      stealthLeaveBehindMission.leaveBehindLabel
    ) {
      let custodyLossSummary: string | undefined

      if (stealthLeaveBehindMission.custodyLossRefs.length > 0) {
        const custodyLoss = applyStealthLeaveBehindInvestigationCustodyLoss({
          state: context.nextState,
          caseId,
          leaveBehindId: stealthLeaveBehindMission.leaveBehindId,
          leaveBehindKind: stealthLeaveBehindMission.kind,
          leaveBehindLabel: stealthLeaveBehindMission.leaveBehindLabel,
          custodyLossRefs: stealthLeaveBehindMission.custodyLossRefs,
          week: context.sourceState.week,
        })
        context.nextState = custodyLoss.state
        if (custodyLoss.resolutionNote) {
          resolutionReasons.push(custodyLoss.resolutionNote)
          custodyLossSummary = custodyLoss.resolutionNote
        }
      }

      pushInfiltrationEncounterEventDraft(
        context,
        caseId,
        effectiveCase,
        'infiltration.leave_behind_tradeoff',
        formatInfiltrationLeaveBehindTradeoffSummary(stealthLeaveBehindMission.leaveBehindLabel, {
          custodyLossSummary,
          scoreAdjustmentReason: stealthLeaveBehindMission.scoreAdjustmentReason,
        }),
        { context: buildInfiltrationEncounterReportContext(effectiveCase) }
      )
    }

    const aggregateBattleCeasefireWindow =
      buildAggregateBattleCeasefireWindowForOperation(effectiveCase)
    context.performanceByCaseId[caseId] = performanceSummary
    context.powerImpactByCaseId[caseId] = powerImpact
    if (aggregateBattleSummary) {
      context.aggregateBattleByCaseId[caseId] = aggregateBattleSummary
    }

    if (outcome.result === 'success') {
      if ((tacticalReadPreview.reconSummary?.revealedModifierCount ?? 0) > 0) {
        context.nextState = applySuccessfulInvestigation(context.nextState, {
          caseId,
          forensicBudget: 0,
          tacticalBudget: 1,
        })

        const tacticalQuestion = listAvailableInvestigationQuestions(
          context.nextState,
          caseId,
          'tactical'
        )[0]

        if (tacticalQuestion) {
          const tacticalReadResult = askInvestigationQuestion(context.nextState, {
            caseId,
            domain: 'tactical',
            questionId: tacticalQuestion.id,
          })

          context.nextState = tacticalReadResult.state

          if (tacticalReadResult.applied && tacticalReadResult.question) {
            resolutionReasons.push(
              `Tactical read leverage: ${tacticalReadResult.question.leverage.label}`
            )
          }
        }
      }

      const willDegrade = missionSuccessDegrade.shouldDegrade

      let rewardBreakdown = buildMissionRewardBreakdown(
        effectiveCase,
        'success',
        context.nextState.config,
        buildMissionRewardGameContext(context.nextState, context.rewardByCaseId, caseId)
      )

      if (!willDegrade) {
        const merged = mergeDeploymentMomentumIntoSuccessRewards({
          momentumEnabled: deploymentMomentumSurfacesEnabled(context.sourceState.config),
          week: context.sourceState.week,
          preResolutionAgents: preMissionResolutionAgentsForMomentum,
          // SPE-282: use progressive momentum within the same week (multiple resolutions).
          prior: context.nextState.deploymentMomentum,
          baseReward: rewardBreakdown,
        })
        rewardBreakdown = merged.reward
        context.nextState.deploymentMomentum = merged.nextMomentum
      }

      context.rewardByCaseId[caseId] = rewardBreakdown
      context.missionResultDraftByCaseId[caseId] = buildSuccessCaseOutcomeDraft({
        caseId,
        caseTitle: currentCase.title,
        teamsUsed: existingAssignedTeamIds.map((teamId) => ({
          teamId,
          teamName: context.nextState.teams[teamId]?.name,
        })),
        ...getMissionResultHiddenStateFields(effectiveCase),
        weakestLink: weakestLinkResult,
        rewards: rewardBreakdown,
        performanceSummary,
        powerImpact,
        injuries: missionAgentMutations.missionInjuries,
        resolutionReasons,
      })

      // --- Knowledge-State: Deterministic Gain/Confirmation ---
      // --- Knowledge-State: Deterministic Transitions ---
      // Handles all outcomes: success, partial, fail, repeated exposure, reconfirmation, mutation, fragmentation, operationalized promotion
      /**
       * Update knowledge state for a team/subject, tracking provisional vs true classification and context.
       * @param teamId
       * @param subjectId
       * @param subjectType
       * @param outcome
       * @param opts Optional: { provisionalClassification, trueClassification, contextTag }
       */
      const updateKnowledge = (
        teamId: string,
        subjectId: string,
        subjectType: KnowledgeSubjectType,
        outcome: ResolutionOutcome['result'],
        opts?: {
          provisionalClassification?: string
          trueClassification?: string
          contextTag?: string
        }
      ) => {
        const key = getKnowledgeKey(teamId, subjectId)
        const prev: KnowledgeState | undefined = context.nextState.knowledge[key]
        let tier: KnowledgeTier = 'unknown'
        let exposureCount = prev?.exposureCount ?? 0
        let fragmented = false
        let obsolete = false
        let notes = ''
        let lastConfirmedWeek = prev?.lastConfirmedWeek
        let lastOperationalizedWeek = prev?.lastOperationalizedWeek
        let confirmationState: 'provisional' | 'confirmed' =
          prev?.confirmationState || 'provisional'
        let provisionalClassification = prev?.provisionalClassification
        let trueClassification = prev?.trueClassification
        const contextTag = opts?.contextTag ?? prev?.contextTag
        let source = prev?.source

        // On first encounter, set provisional classification if not present
        if (!provisionalClassification && opts?.provisionalClassification) {
          provisionalClassification = opts.provisionalClassification
          notes += `Provisional classification: ${provisionalClassification}. `
        }

        if (outcome === 'success') {
          exposureCount += 1
          lastConfirmedWeek = context.sourceState.week
          // On confirmation, set true classification and upgrade confirmation state
          if (opts?.trueClassification) {
            trueClassification = opts.trueClassification
            confirmationState = 'confirmed'
            notes += `Confirmed as: ${trueClassification}. `
          } else if (provisionalClassification) {
            // If no explicit true classification, treat provisional as confirmed
            trueClassification = provisionalClassification
            confirmationState = 'confirmed'
            notes += `Confirmed as: ${trueClassification}. `
          }
          notes += 'Direct containment success.'
          // Demotion recovery: if previously fragmented, restore to confirmed
          if (prev?.fragmentation === 'fragmented') {
            tier = 'confirmed'
            fragmented = false
            notes += ' Knowledge recovered from fragmentation by new success.'
            source = 'field'
          } else if (prev?.tier === 'operationalized' && exposureCount >= 3) {
            tier = 'institutionalized'
            notes += ' Knowledge institutionalized after repeated operationalization.'
            source = 'archive'
          } else if (prev?.tier === 'confirmed' && exposureCount >= 2) {
            tier = 'operationalized'
            lastOperationalizedWeek = context.sourceState.week
            notes += ' Knowledge operationalized after repeated confirmation.'
            source = 'field'
          } else if (prev?.tier === 'confirmed') {
            tier = 'confirmed'
            source = 'field'
          } else {
            tier = 'confirmed'
            source = 'field'
          }
        } else if (outcome === 'partial') {
          exposureCount += 1
          tier = prev?.tier === 'confirmed' ? 'confirmed' : 'observed'
          notes = 'Partial resolution: observed but not confirmed.'
        } else if (outcome === 'fail') {
          exposureCount += 1
          // Only assign 'fragmented' if it is a valid KnowledgeTier
          if (prev?.tier === 'confirmed') {
            tier = 'fragmented' as KnowledgeTier
            fragmented = true
            notes = 'Failed resolution: knowledge fragmented.'
          } else {
            tier = 'observed'
            notes = 'Failed resolution: observed but not confirmed.'
          }
        }

        // --- Fragmentation/obsolescence logic ---
        // If subject has mutated (simulate: subjectId ends with 'mut'), mark obsolete
        let fragmentation: 'none' | 'fragmented' | 'obsolete' = 'none'
        let lastDecayWeek = prev?.lastDecayWeek
        if (subjectId.endsWith('mut')) {
          obsolete = true
          fragmentation = 'obsolete'
          notes += ' Knowledge obsolete due to subject mutation.'
        } else if (
          prev?.lastConfirmedWeek !== undefined &&
          context.sourceState.week - prev.lastConfirmedWeek > 8
        ) {
          fragmented = true
          fragmentation = 'fragmented'
          lastDecayWeek = context.sourceState.week
          notes += ' Knowledge fragmented due to staleness.'
        }

        // Compose new state
        context.nextState.knowledge[key] = {
          tier,
          entityId: teamId,
          entityType: 'team',
          subjectId,
          subjectType,
          lastConfirmedWeek,
          lastOperationalizedWeek,
          exposureCount,
          fragmented,
          obsolete,
          fragmentation,
          lastDecayWeek,
          source,
          notes,
          // --- SPE-59 fields ---
          provisionalClassification,
          trueClassification,
          confirmationState,
          contextTag,
        }
      }

      // Apply for all assigned teams
      if (context.nextState.knowledge) {
        for (const teamId of existingAssignedTeamIds) {
          updateKnowledge(teamId, currentCase.id, getCaseSubjectType(currentCase), outcome.result)
        }
      }

      recordCaseOutcome(context, caseId, 'resolved')
      context.nextState.cases[caseId] = stripInfiltrationEncounterCoverStanceOnResolvedCase({
        ...effectiveCase,
        assignedTeamIds: [],
        status: 'resolved',
        weeksRemaining: 0,
        supportShortfall: supportShortfallCases.includes(caseId),
      })
      context.eventDrafts.push(
        buildCaseResolvedEventDraft({
          week: context.sourceState.week,
          caseData: effectiveCase,
          teamIds: existingAssignedTeamIds,
          rewardBreakdown,
          performanceSummary,
        })
      )
      if (aggregateBattleSummary) {
        context.eventDrafts.push(
          buildAggregateBattleEventDraft(
            context.sourceState.week,
            effectiveCase,
            aggregateBattleSummary,
            aggregateBattleCeasefireWindow
          )
        )
      }
      if (missionSuccessDegrade.shouldDegrade && missionSuccessDegrade.reason) {
        downgradeResolvedCaseToPartial(context, caseId, missionSuccessDegrade.reason)
      }
      continue
    }

    const resolutionEscalation = createResolutionEscalationTransition(effectiveCase, outcome.result)
    const escalatedCase = {
      ...resolutionEscalation.nextCase,
      status: 'open' as const,
      assignedTeamIds: [],
      weeksRemaining: undefined,
      supportShortfall: supportShortfallCases.includes(caseId),
    }
    context.nextState.cases[caseId] = {
      ...escalatedCase,
      supportShortfall: supportShortfallCases.includes(caseId),
    }
    const { nextStage } = resolutionEscalation
    const instabilityObjectiveDrift = buildExecutionInstabilityObjectiveDriftConsequence(
      effectiveCase,
      weakestLinkResult
    )
    const rewardBreakdown = buildMissionRewardBreakdown(
      escalatedCase,
      outcome.result,
      context.nextState.config,
      buildMissionRewardGameContext(context.nextState, context.rewardByCaseId, caseId)
    )
    context.rewardByCaseId[caseId] = rewardBreakdown
    const hiddenFields = getMissionResultHiddenStateFields(escalatedCase)
    const instabilityRoute = buildExecutionInstabilityRouteShift(
      hiddenFields.route,
      weakestLinkResult
    )
    context.missionResultDraftByCaseId[caseId] = buildEscalatedCaseOutcomeDraft({
      caseId,
      caseTitle: currentCase.title,
      teamsUsed: existingAssignedTeamIds.map((teamId) => ({
        teamId,
        teamName: context.nextState.teams[teamId]?.name,
      })),
      ...hiddenFields,
      ...(instabilityRoute !== undefined ? { route: instabilityRoute } : {}),
      outcome: outcome.result,
      weakestLink: weakestLinkResult,
      rewards: rewardBreakdown,
      performanceSummary,
      powerImpact,
      injuries: missionAgentMutations.missionInjuries,
      spawnedConsequences: [
        ...(escalatedCase.stage !== effectiveCase.stage
          ? [
              {
                type: 'stage_escalation' as const,
                caseId,
                caseTitle: currentCase.title,
                stage: escalatedCase.stage,
                detail: `Case escalated to stage ${escalatedCase.stage}.`,
              },
            ]
          : []),
        ...(instabilityObjectiveDrift ? [instabilityObjectiveDrift] : []),
      ],
      resolutionReasons,
    })

    if (outcome.result === 'fail') {
      // Use shared timing/check helper for OnThreatEncounter (bounded as extra check)
      if (shouldRunTimingCheck(timingCheckState, 'OnExtraCheck', context.sourceState.week)) {
        applyActiveTriggerCooldowns(context, {
          agentIds: assignedAgentIds,
          triggerEvent: 'OnThreatEncounter',
          caseData: escalatedCase,
        })
      }
      recordCaseOutcome(context, caseId, 'failed')
      context.nextState.cases[caseId] = {
        ...escalatedCase,
        assignedTeamIds: [],
        status: 'open',
        weeksRemaining: undefined,
        supportShortfall: supportShortfallCases.includes(caseId),
      }
      if (terminalDisposition) {
        const terminalSignals = produceCaseLifecyclePrerequisiteProcessingTerminalSignals(
          context.nextState,
          terminalDisposition
        )
        if (terminalSignals.registeredWorkOrderIds.length > 0) {
          context.nextState.caseScopedPrerequisiteProcessingTerminalSignals =
            terminalSignals.signals
        }
      }
      context.eventDrafts.push(
        buildCaseFailedEventDraft({
          week: context.sourceState.week,
          caseData: effectiveCase,
          toStage: nextStage,
          teamIds: existingAssignedTeamIds,
          rewardBreakdown,
          performanceSummary,
        })
      )
      if (aggregateBattleSummary) {
        context.eventDrafts.push(
          buildAggregateBattleEventDraft(
            context.sourceState.week,
            effectiveCase,
            aggregateBattleSummary,
            aggregateBattleCeasefireWindow
          )
        )
      }
      continue
    }

    if (outcome.result === 'partial') {
      // Use shared timing/check helper for OnExtraCheck (bounded)
      if (shouldRunTimingCheck(timingCheckState, 'OnExtraCheck', context.sourceState.week)) {
        applyActiveTriggerCooldowns(context, {
          agentIds: assignedAgentIds,
          triggerEvent: 'OnThreatEncounter',
          caseData: escalatedCase,
        })
      }
      recordCaseOutcome(context, caseId, 'partial')
      context.nextState.cases[caseId] = {
        ...escalatedCase,
        assignedTeamIds: [],
        status: 'open',
        weeksRemaining: undefined,
        supportShortfall: supportShortfallCases.includes(caseId),
      }
      context.eventDrafts.push(
        buildCasePartiallyResolvedEventDraft({
          week: context.sourceState.week,
          caseData: effectiveCase,
          toStage: nextStage,
          teamIds: existingAssignedTeamIds,
          rewardBreakdown,
          performanceSummary,
        })
      )
      if (aggregateBattleSummary) {
        context.eventDrafts.push(
          buildAggregateBattleEventDraft(
            context.sourceState.week,
            effectiveCase,
            aggregateBattleSummary,
            aggregateBattleCeasefireWindow
          )
        )
      }
      continue
    }
  }
  // SPE-38: Write back updated support pool to nextState.agency
  if (!context.nextState.agency) {
    context.nextState.agency = canonicalizeAgencyState({
      ...context.sourceState.agency,
      supportAvailable: hasConfiguredSupportCapacity ? supportAvailable : 0,
    })
  } else {
    context.nextState.agency = canonicalizeAgencyState({
      ...context.nextState.agency,
      supportAvailable: hasConfiguredSupportCapacity ? supportAvailable : 0,
    })
  }
  // At the end of resolveAssignments, always coerce agency fields again to guarantee validity
  context.nextState.agency = canonicalizeAgencyState(context.nextState.agency)
}

function formatMajorIncidentSettlementReason(receipt: MajorIncidentTerminalSettlementReceipt) {
  return `Major-incident terminal settlement: ${receipt.reportableOutcome.summary} (${receipt.receiptId})`
}

function downgradeResolvedCaseToPartial(
  context: WeeklyExecutionContext,
  caseId: string,
  note: string
) {
  const sourceCase = context.sourceState.cases[caseId]
  const resolvedCase = context.nextState.cases[caseId] ?? sourceCase
  const mission = context.missionResultDraftByCaseId[caseId]

  if (!sourceCase || !mission || mission.outcome !== 'success') {
    return
  }

  const existingAssignedTeamIds = sourceCase.assignedTeamIds.filter((teamId) =>
    Boolean(context.sourceState.teams[teamId])
  )
  const resolutionEscalation = createResolutionEscalationTransition(resolvedCase, 'partial')
  let downgradedCase: CaseInstance = {
    ...resolutionEscalation.nextCase,
    status: 'open' as const,
    assignedTeamIds: [],
    weeksRemaining: undefined,
    supportShortfall: context.nextState.cases[caseId]?.supportShortfall ?? false,
  }
  let resolutionReasons = mission.resolutionReasons
  // SPE-3076: coordination/mission degrade after success — resettle MI as partial.
  if (downgradedCase.majorIncident && isOperationalMajorIncidentCase(sourceCase)) {
    const clearedRuntime = stripMajorIncidentSettlementReceipt(downgradedCase.majorIncident)
    const settlement = settleMajorIncidentTerminal({
      currentCase: { ...downgradedCase, majorIncident: clearedRuntime },
      outcome: { result: 'partial', reasons: [note] },
      week: context.sourceState.week,
    })
    if (settlement.kind === 'settled' || settlement.kind === 'idempotent_replay') {
      downgradedCase = {
        ...downgradedCase,
        majorIncident: attachMajorIncidentSettlementReceipt(clearedRuntime, settlement.receipt),
      }
      const previousReceipt = resolvedCase.majorIncident?.settlementReceipt
      if (isValidMajorIncidentSettlementReceipt(previousReceipt)) {
        const previousReason = formatMajorIncidentSettlementReason(previousReceipt)
        // Refresh only this receipt's explanation before the immutable report snapshot.
        resolutionReasons = resolutionReasons?.map((reason) =>
          reason === previousReason
            ? formatMajorIncidentSettlementReason(settlement.receipt)
            : reason
        )
      }
    }
  }
  const nextState = {
    ...context.nextState,
    cases: {
      ...context.nextState.cases,
      [caseId]: downgradedCase,
    },
  }
  const rewardBreakdown = buildMissionRewardBreakdown(
    downgradedCase,
    'partial',
    nextState.config,
    buildMissionRewardGameContext(nextState, context.rewardByCaseId, caseId)
  )
  const instabilityObjectiveDrift = buildExecutionInstabilityObjectiveDriftConsequence(
    sourceCase,
    mission.weakestLink
  )

  context.nextState = nextState
  context.rewardByCaseId[caseId] = rewardBreakdown
  const downgradedHiddenFields = getMissionResultHiddenStateFields(downgradedCase)
  const instabilityRoute = buildExecutionInstabilityRouteShift(
    downgradedHiddenFields.route,
    mission.weakestLink
  )
  context.missionResultDraftByCaseId[caseId] = {
    ...buildEscalatedCaseOutcomeDraft({
      caseId,
      caseTitle: sourceCase.title,
      teamsUsed: mission.teamsUsed,
      ...downgradedHiddenFields,
      ...(instabilityRoute !== undefined ? { route: instabilityRoute } : {}),
      outcome: 'partial',
      weakestLink: mission.weakestLink,
      rewards: rewardBreakdown,
      performanceSummary: mission.performanceSummary,
      powerImpact: mission.powerImpact,
      injuries: mission.injuries,
      fatalities: mission.fatalities,
      spawnedConsequences: [
        ...(downgradedCase.stage !== resolvedCase.stage
          ? [
              {
                type: 'stage_escalation' as const,
                caseId,
                caseTitle: sourceCase.title,
                stage: downgradedCase.stage,
                detail: `Case escalated to stage ${downgradedCase.stage}.`,
              },
            ]
          : []),
        ...(instabilityObjectiveDrift ? [instabilityObjectiveDrift] : []),
      ],
      resolutionReasons,
    }),
    explanationNotes: [...(mission.explanationNotes ?? []), note],
  }

  context.resolvedCases = context.resolvedCases.filter((currentCaseId) => currentCaseId !== caseId)
  context.finalizedCaseIds.delete(caseId)
  recordCaseOutcome(context, caseId, 'partial')

  const partialEventDraft = buildCasePartiallyResolvedEventDraft({
    week: context.sourceState.week,
    caseData: sourceCase,
    toStage: resolutionEscalation.nextStage,
    teamIds: existingAssignedTeamIds,
    rewardBreakdown,
    performanceSummary: mission.performanceSummary,
  })
  const resolvedEventDraftIndex = context.eventDrafts.findIndex(
    (draft) => draft.type === 'case.resolved' && draft.payload.caseId === caseId
  )

  if (resolvedEventDraftIndex >= 0) {
    context.eventDrafts[resolvedEventDraftIndex] = partialEventDraft
    return
  }

  context.eventDrafts.push(partialEventDraft)
}

// Accept timingCheckState as parameter for shared cadence
function escalateCases(
  context: WeeklyExecutionContext,
  timingCheckState: ReturnType<typeof createTimingCheckState>
) {
  const neighborhoodPackets = (context.sourceState as AdvanceWeekState).neighborhoodPackets ?? []

  for (const caseId of context.initialCaseIds) {
    if (context.finalizedCaseIds.has(caseId)) {
      continue
    }
    if (context.processedCaseIds.has(caseId)) {
      continue
    }
    const currentCase = context.sourceState.cases[caseId]
    const existingAssignedTeamIds = currentCase.assignedTeamIds.filter((teamId) =>
      Boolean(context.sourceState.teams[teamId])
    )

    if (currentCase.status !== 'open' || existingAssignedTeamIds.length > 0) {
      if (currentCase.assignedTeamIds.length !== existingAssignedTeamIds.length) {
        const nextCase = context.nextState.cases[caseId] ?? currentCase
        context.nextState.cases[caseId] = {
          ...nextCase,
          assignedTeamIds: existingAssignedTeamIds,
        }
      }
      continue
    }

    recordProcessedCase(context, caseId, 'escalateCases')

    const countdownCase = decrementOpenDeadline(currentCase)
    const localPressureInfluence = getDistrictLocalEscalationPressureBoost(
      currentCase,
      neighborhoodPackets,
      context.sourceState.week
    )
    const localPressureBoost = localPressureInfluence.pressureBoost
    const pressuredCountdownCase =
      localPressureBoost > 0 ? decrementOpenDeadline(countdownCase) : countdownCase
    const nextDeadlineRemaining = pressuredCountdownCase.deadlineRemaining

    if (nextDeadlineRemaining > 0) {
      // Only run deadline escalation if allowed by bounded helper
      if (
        shouldRunTimingCheck(timingCheckState, 'OnDeadlineEscalation', context.sourceState.week)
      ) {
        context.nextState.cases[caseId] = pressuredCountdownCase
      }
      continue
    }

    const deadlineEscalation = createDeadlineEscalationTransition(currentCase)
    const escalatedCase = deadlineEscalation.nextCase
    const rewardBreakdown = buildMissionRewardBreakdown(
      escalatedCase,
      'unresolved',
      context.nextState.config,
      buildMissionRewardGameContext(context.nextState, context.rewardByCaseId, caseId)
    )
    context.nextState.cases[caseId] = escalatedCase
    context.rewardByCaseId[caseId] = rewardBreakdown
    context.missionResultDraftByCaseId[caseId] = buildUnresolvedCaseOutcomeDraft({
      caseId,
      caseTitle: currentCase.title,
      ...getMissionResultHiddenStateFields(escalatedCase),
      rewards: rewardBreakdown,
      spawnedConsequences:
        escalatedCase.stage !== currentCase.stage
          ? [
              {
                type: 'stage_escalation',
                caseId,
                caseTitle: currentCase.title,
                stage: escalatedCase.stage,
                detail: `Case escalated to stage ${escalatedCase.stage} after deadline expiry.`,
              },
            ]
          : [],
      explanationNotes: [
        'Case deadline expired before successful resolution.',
        ...(localPressureInfluence.auditTag ? [localPressureInfluence.auditTag] : []),
      ],
    })
    recordCaseOutcome(context, caseId, 'unresolved')
    context.eventDrafts.push(
      buildCaseEscalatedEventDraft({
        week: context.sourceState.week,
        caseData: currentCase,
        toStage: escalatedCase.stage,
        rewardBreakdown,
        trigger: 'deadline',
        deadlineRemaining: escalatedCase.deadlineRemaining,
        convertedToRaid: deadlineEscalation.convertedToRaid,
        neighborhoodPressureAuditTag: localPressureInfluence.auditTag,
      })
    )

    if (deadlineEscalation.convertedToRaid && escalatedCase.raid) {
      context.eventDrafts.push({
        type: 'case.raid_converted',
        sourceSystem: 'incident',
        payload: {
          week: context.sourceState.week,
          caseId,
          caseTitle: currentCase.title,
          stage: escalatedCase.stage,
          trigger: 'deadline',
          minTeams: escalatedCase.raid.minTeams,
          maxTeams: escalatedCase.raid.maxTeams,
        },
      })
    }
  }
}

function prepareAgentsForWeek(context: WeeklyExecutionContext) {
  const decrementedAgents = decrementActiveAbilityCooldowns(context.nextState.agents)
  const withPassiveTrustRecovery = recoverTrustDamagePassively(decrementedAgents)
  const withExpiredTrustConsequences = expireBetrayalConsequences(
    withPassiveTrustRecovery,
    context.sourceState.week
  )

  context.nextState = {
    ...context.nextState,
    agents: advanceRecoveryAgentsForWeek({
      week: context.sourceState.week,
      sourceAgents: context.sourceState.agents,
      nextAgents: withExpiredTrustConsequences,
    }),
  }

  const beforeFieldBase = context.nextState
  const afterFieldBase = applyFieldBaseStagingRotationAtWeekOpen(context.nextState)
  const fieldBaseRotationMutated = afterFieldBase !== beforeFieldBase
  context.nextState = fieldBaseRotationMutated
    ? {
        ...afterFieldBase,
        missionRouting: recomputeMissionRouting(afterFieldBase, context.sourceState.week),
      }
    : afterFieldBase
}

function applyPassiveRelationshipDrift(context: WeeklyExecutionContext) {
  const teamByAgentId = new Map<string, string>()

  for (const team of Object.values(context.nextState.teams)) {
    for (const agentId of getTeamMemberIds(team)) {
      teamByAgentId.set(agentId, team.id)
    }
  }

  const nextAgents = { ...context.nextState.agents }
  const processedPairs = new Set<string>()

  for (const [agentId, agent] of Object.entries(context.nextState.agents)) {
    for (const [counterpartId, currentValue] of Object.entries(agent.relationships)) {
      const pairKey = [agentId, counterpartId].sort().join('::')

      if (processedPairs.has(pairKey)) {
        continue
      }
      processedPairs.add(pairKey)

      const counterpart = context.nextState.agents[counterpartId]
      if (!counterpart) {
        continue
      }

      const sameTeam =
        teamByAgentId.get(agentId) !== undefined &&
        teamByAgentId.get(agentId) === teamByAgentId.get(counterpartId)

      if (sameTeam) {
        continue
      }

      const reverseValue = counterpart.relationships[agentId] ?? 0
      const nextForward = driftRelationshipTowardNeutral(currentValue)
      const nextReverse = driftRelationshipTowardNeutral(reverseValue)

      if (nextForward === currentValue && nextReverse === reverseValue) {
        continue
      }

      nextAgents[agentId] = {
        ...nextAgents[agentId]!,
        relationships: {
          ...nextAgents[agentId]!.relationships,
          [counterpartId]: nextForward,
        },
        ...(nextAgents[agentId]!.history
          ? {
              history: {
                ...nextAgents[agentId]!.history,
                bonds: {
                  ...nextAgents[agentId]!.history!.bonds,
                  [counterpartId]: nextForward,
                },
              },
            }
          : {}),
      }
      nextAgents[counterpartId] = {
        ...nextAgents[counterpartId]!,
        relationships: {
          ...nextAgents[counterpartId]!.relationships,
          [agentId]: nextReverse,
        },
        ...(nextAgents[counterpartId]!.history
          ? {
              history: {
                ...nextAgents[counterpartId]!.history,
                bonds: {
                  ...nextAgents[counterpartId]!.history!.bonds,
                  [agentId]: nextReverse,
                },
              },
            }
          : {}),
      }

      context.eventDrafts.push(
        {
          type: 'agent.relationship_changed',
          sourceSystem: 'agent',
          payload: {
            week: context.sourceState.week,
            agentId,
            agentName: agent.name,
            counterpartId,
            counterpartName: counterpart.name,
            previousValue: currentValue,
            nextValue: nextForward,
            delta: Math.round((nextForward - currentValue) * 100) / 100,
            reason: 'passive_drift',
          },
        },
        {
          type: 'agent.relationship_changed',
          sourceSystem: 'agent',
          payload: {
            week: context.sourceState.week,
            agentId: counterpartId,
            agentName: counterpart.name,
            counterpartId: agentId,
            counterpartName: agent.name,
            previousValue: reverseValue,
            nextValue: nextReverse,
            delta: Math.round((nextReverse - reverseValue) * 100) / 100,
            reason: 'passive_drift',
          },
        }
      )
    }
  }

  context.nextState.agents = nextAgents

  // Record relationship history snapshots for trend tracking
  let stateWithHistory = context.nextState
  for (const agent of Object.values(nextAgents)) {
    for (const [counterpartId, relationshipValue] of Object.entries(agent.relationships)) {
      if (agent.id < counterpartId) {
        // Only record once per pair (avoid duplicates)
        stateWithHistory = recordRelationshipSnapshot(
          stateWithHistory,
          {
            agentAId: agent.id,
            agentBId: counterpartId,
            value: relationshipValue,
            modifiers: [],
            state: deriveRelationshipState(relationshipValue),
            stability: deriveRelationshipStability(relationshipValue),
          },
          'passive_drift'
        )
      }
    }
  }
  context.nextState = stateWithHistory
}

/**
 * Drift relationship toward neutral over time when agents aren't on same team.
 * Stability factor (0.3-0.9) affects drift rate: higher stability = slower drift.
 * Default stability of 0.5 means normal drift rate.
 */
function driftRelationshipTowardNeutral(value: number, stability: number = 0.5) {
  if (Math.abs(value) < 0.05) {
    return 0
  }

  // Adjust drift rate based on stability: stable relationships drift slower
  const baseDriftRate = Math.abs(value) >= 1.5 ? 0.08 : 0.06
  const stabilityFactor = (stability - 0.5) * 0.5 + 1.0 // Range: 0.75 (very stable) to 1.25 (fragile)
  const driftRate = baseDriftRate / stabilityFactor

  if (value > 0) {
    return Math.max(0, Math.round((value - driftRate) * 100) / 100)
  }

  return Math.min(0, Math.round((value + driftRate) * 100) / 100)
}

function applySpontaneousRelationshipEvents(context: WeeklyExecutionContext, rng: SeededRng) {
  const result = applySpontaneousChemistryEvent(context.nextState, {
    rng: rng.next,
    week: context.sourceState.week,
    activeTeamIds: context.activeTeamIds,
  })

  context.nextState = result.state
  context.eventDrafts.push(...result.eventDrafts)
}

function settleWeekState(context: WeeklyExecutionContext, rng: SeededRng) {
  const preFatigueAgents = context.nextState.agents

  // SPE-1070 slice 1: clear one-week impairment flags before fatigue is applied
  const clearedAgents: GameState['agents'] = {}
  for (const [agentId, agent] of Object.entries(preFatigueAgents)) {
    const currentFlags = agent.vitals?.statusFlags ?? []
    if (currentFlags.includes('impaired:alcohol')) {
      clearedAgents[agentId] = {
        ...agent,
        vitals: {
          health: agent.vitals?.health ?? 100,
          stress: agent.vitals?.stress ?? 0,
          wounds: agent.vitals?.wounds ?? 0,
          morale: agent.vitals?.morale ?? 50,
          statusFlags: currentFlags.filter((f) => f !== 'impaired:alcohol'),
        },
      }
    } else {
      clearedAgents[agentId] = agent
    }
  }
  context.nextState = { ...context.nextState, agents: clearedAgents }

  const fatiguedAgents = applyAgentFatigue(
    context.nextState.agents,
    context.nextState.teams,
    context.sourceState.config,
    [...context.activeTeamIds],
    context.nextState.cases,
    context.activeTeamStressModifiers,
    { teams: context.sourceState.teams, cases: context.sourceState.cases }
  )
  const directiveAdjustedAgents =
    context.selectedDirectiveId === 'recovery-rotation'
      ? applyRecoveryRotationToAgents(
          fatiguedAgents,
          [...context.activeTeamIds],
          context.nextState.teams
        )
      : fatiguedAgents

  const nextWeek = context.sourceState.week + 1
  const prevWaiverWeek = context.nextState.emergencyGrayMarketWaiverWeek
  let emergencyGrayMarketWaiverWeek = prevWaiverWeek

  if (emergencyGrayMarketWaiverWeek !== undefined && emergencyGrayMarketWaiverWeek < nextWeek) {
    emergencyGrayMarketWaiverWeek = undefined
  }

  context.nextState = {
    ...context.nextState,
    week: nextWeek,
    rngState: rng.getState(),
    agents: directiveAdjustedAgents,
    emergencyGrayMarketWaiverWeek,
    ...(context.nextState.missionRouting
      ? {
          missionRouting: recomputeMissionRouting(
            { ...context.nextState, week: nextWeek },
            nextWeek
          ),
        }
      : {}),
  }

  if (prevWaiverWeek !== undefined && prevWaiverWeek === context.sourceState.week) {
    context.eventDrafts.push({
      type: 'market.emergency_gray_market_waiver_accountability_closed',
      sourceSystem: 'production',
      payload: {
        week: nextWeek,
        waiverGrantWeek: prevWaiverWeek,
        institutionKey: getEmergencyProcurementInstitutionAuditKey(context.nextState),
      },
    })
  }

  const falloutResult = applyEmergencyGrayMarketFalloutTick(context.sourceState, context.nextState)
  context.nextState = falloutResult.nextState
  context.eventDrafts.push(...falloutResult.drafts)

  const stressGainByAgentId = Object.fromEntries(
    Object.keys(context.nextState.agents).map((agentId) => [
      agentId,
      (context.nextState.agents[agentId]?.fatigue ?? 0) - (preFatigueAgents[agentId]?.fatigue ?? 0),
    ])
  )

  applyActiveTriggerCooldowns(context, {
    agentIds: Object.keys(context.nextState.agents),
    triggerEvent: 'OnStressGain',
    stressGainByAgentId,
  })
}

function refreshPartyCards(context: WeeklyExecutionContext) {
  if (!context.nextState.partyCards) {
    return
  }

  const drawResult = drawPartyCardsToHandLimitWithScopedContinuation({
    partyCards: context.nextState.partyCards,
    // Week-start campaign seed/stream are cutover evidence only; never advanced here.
    runSeed: context.sourceState.rngSeed,
    legacyRngState: context.sourceState.rngState,
    week: context.sourceState.week,
  })
  context.nextState = {
    ...context.nextState,
    partyCards: drawResult.nextState,
  }

  if (drawResult.drawnCardIds.length > 0) {
    context.eventDrafts.push({
      type: 'system.party_cards_drawn',
      sourceSystem: 'system',
      payload: {
        week: context.sourceState.week,
        count: drawResult.drawnCardIds.length,
      },
    })
  }
}

function spawnFollowUps(context: WeeklyExecutionContext, rng: SeededRng) {
  const limitSpawnResultToAvailableSlots = <
    TSpawnResult extends {
      state: GameState
      spawnedCaseIds: string[]
      spawnedCases: SpawnedCaseRecord[]
    },
  >(
    stateBeforeSpawn: GameState,
    spawnResult: TSpawnResult
  ): TSpawnResult => {
    const openCaseCount = Object.values(stateBeforeSpawn.cases).filter(
      (currentCase) => currentCase.status !== 'resolved'
    ).length
    const availableSlots = Math.max(0, stateBeforeSpawn.config.maxActiveCases - openCaseCount)

    if (spawnResult.spawnedCases.length <= availableSlots) {
      return spawnResult
    }

    const retainedSpawnedCaseIds = new Set(
      spawnResult.spawnedCaseIds.slice(0, Math.max(0, availableSlots))
    )

    return {
      ...spawnResult,
      state: {
        ...spawnResult.state,
        cases: Object.fromEntries(
          Object.entries(spawnResult.state.cases).filter(
            ([caseId]) => caseId in stateBeforeSpawn.cases || retainedSpawnedCaseIds.has(caseId)
          )
        ),
      },
      spawnedCaseIds: spawnResult.spawnedCaseIds.filter((caseId) =>
        retainedSpawnedCaseIds.has(caseId)
      ),
      spawnedCases: spawnResult.spawnedCases.filter((spawnedCase) =>
        retainedSpawnedCaseIds.has(spawnedCase.caseId)
      ),
    }
  }

  // Only spawn follow-ups for cases that were actually failed or unresolved this tick
  const filteredFailedSources = context.failedSpawnSources.filter((cid) =>
    context.initialCaseIdSet.has(cid)
  )
  const filteredUnresolvedTriggers = context.unresolvedTriggers.filter((cid) =>
    context.initialCaseIdSet.has(cid)
  )

  const failureSpawn = limitSpawnResultToAvailableSlots(
    context.nextState,
    spawnFromFailures(
      context.nextState,
      filteredFailedSources,
      rng.next,
      context.nextState.compromisedAuthority
    )
  )
  context.nextState = { ...failureSpawn.state, rngState: rng.getState() }
  registerSpawnedCases(context, failureSpawn.spawnedCases)
  appendSpawnedCaseEventDrafts(context, context.nextState, failureSpawn.spawnedCases)

  const escalationSpawn = limitSpawnResultToAvailableSlots(
    context.nextState,
    spawnFromEscalations(
      context.nextState,
      filteredUnresolvedTriggers,
      rng.next,
      context.nextState.compromisedAuthority
    )
  )
  context.nextState = { ...escalationSpawn.state, rngState: rng.getState() }
  registerSpawnedCases(context, escalationSpawn.spawnedCases)
  appendSpawnedCaseEventDrafts(context, context.nextState, escalationSpawn.spawnedCases)
}

function generateRecruitmentPool(context: WeeklyExecutionContext, rng: SeededRng) {
  const generatedCandidates = generateCandidates(
    buildRecruitmentGenerationState(
      syncRecruitmentPoolState(context.nextState, context.initialRecruitmentPool)
    ),
    rng.next
  )
  const directiveAdjustedCandidates =
    context.selectedDirectiveId === 'intel-surge'
      ? applyIntelSurgeToCandidates(generatedCandidates)
      : generatedCandidates

  const normalizeGeneratedRecruitmentCandidates = (
    candidates: GameState['candidates'],
    existingIds: ReadonlySet<string>,
    minimumExpiryWeek: number
  ): GameState['candidates'] => {
    const usedIds = new Set(existingIds)

    return candidates.map((candidate) => {
      let nextId = candidate.id
      if (usedIds.has(nextId)) {
        let suffix = 1
        while (usedIds.has(`${candidate.id}-${suffix}`)) {
          suffix += 1
        }
        nextId = `${candidate.id}-${suffix}`
      }

      usedIds.add(nextId)

      return {
        ...candidate,
        id: nextId,
        // Candidates generated during this tick must not immediately expire within the same week boundary.
        expiryWeek: Math.max(candidate.expiryWeek, minimumExpiryWeek),
      }
    })
  }

  const normalizedGeneratedCandidates = normalizeGeneratedRecruitmentCandidates(
    directiveAdjustedCandidates,
    context.initialRecruitmentCandidateIdSet,
    context.nextState.week
  )

  context.generatedRecruitmentCandidates = normalizedGeneratedCandidates
  context.nextState = {
    ...syncRecruitmentPoolState(context.nextState, [
      ...context.initialRecruitmentPool,
      ...normalizedGeneratedCandidates,
    ]),
    rngState: rng.getState(),
  }

  if (normalizedGeneratedCandidates.length > 0) {
    context.eventDrafts.push({
      type: 'system.recruitment_generated',
      sourceSystem: 'system',
      payload: {
        week: context.sourceState.week,
        count: normalizedGeneratedCandidates.length,
      },
    })
  }
}

function expireOldCandidates(context: WeeklyExecutionContext) {
  const expiredScoutedCandidates = context.initialRecruitmentPool.filter(
    (candidate) =>
      context.nextState.week > candidate.expiryWeek &&
      candidate.scoutReport !== undefined &&
      isCandidateHireable(candidate.hireStatus) &&
      !['hired', 'lost'].includes(getCandidateFunnelStage(candidate))
  )
  const nonExpiredCandidates = removeExpiredCandidates(
    context.initialRecruitmentPool,
    context.nextState.week
  )
  const expiredCandidateCount = context.initialRecruitmentPool.length - nonExpiredCandidates.length

  // Ensure we never drop newly generated candidates due to same-tick expiry boundaries.
  const ensuredGeneratedCandidates = context.generatedRecruitmentCandidates.map((candidate) => ({
    ...candidate,
    expiryWeek: Math.max(candidate.expiryWeek, context.nextState.week),
  }))
  context.generatedRecruitmentCandidates = ensuredGeneratedCandidates

  context.nextState = syncRecruitmentPoolState(context.nextState, [
    ...nonExpiredCandidates,
    ...context.generatedRecruitmentCandidates,
  ])

  if (expiredCandidateCount > 0) {
    context.eventDrafts.push({
      type: 'system.recruitment_expired',
      sourceSystem: 'system',
      payload: {
        week: context.sourceState.week,
        count: expiredCandidateCount,
      },
    })
  }

  for (const candidate of expiredScoutedCandidates) {
    context.eventDrafts.push({
      type: 'recruitment.candidate_departed',
      sourceSystem: 'system',
      payload: {
        week: context.sourceState.week,
        candidateId: candidate.id,
        candidateName: candidate.name,
        reason: 'expired_from_consideration',
      },
    })
  }
}

function processRaidPressure(context: WeeklyExecutionContext, rng: SeededRng) {
  const pressureResult = executePressurePipeline(
    {
      sourceState: context.sourceState,
      nextState: context.nextState,
      initialCaseIds: context.initialCaseIds,
      unresolvedTriggers:
        context.selectedDirectiveId === 'lockdown-protocol'
          ? []
          : context.selectedDirectiveId === 'intel-surge' && context.unresolvedTriggers.length > 0
            ? context.unresolvedTriggers.slice(0, context.unresolvedTriggers.length - 1)
            : context.unresolvedTriggers,
    },
    rng.next
  )
  context.nextState = { ...pressureResult.nextState, rngState: rng.getState() }
  registerSpawnedCases(context, pressureResult.spawnedCases)
  appendSpawnedCaseEventDrafts(context, context.nextState, pressureResult.spawnedCases)

  const raidResult = applyRaids(context.nextState, context.initialCaseIds, rng.next)
  context.nextState = { ...raidResult.state, rngState: rng.getState() }
  registerSpawnedCases(context, raidResult.spawnedCases)
  appendSpawnedCaseEventDrafts(context, context.nextState, raidResult.spawnedCases)
}

// SPE-110: Advance construction progress for all open cases with site-generation outputs.
// Runs after logistics queues are advanced so logistics bonus reflects updated stock counts.
// Does not consume inventory stock — read-only logistics check.
function advanceConstructionProgress(context: WeeklyExecutionContext) {
  const logisticsBonus = evaluateConstructionLogisticsBonus(context.nextState)
  const haulingBonus = evaluateConstructionHaulingBonus(context.nextState)
  const factionStates = buildFactionStates(context.nextState)
  const anchorFaction = factionStates.find((f) => f.id === 'threshold_court')
  const interferenceActive =
    anchorFaction !== undefined &&
    evaluateThresholdCourtProxyConflict(anchorFaction).effect === 'proxy_interference'

  for (const currentCase of Object.values(context.nextState.cases)) {
    if (!isCaseUnderConstruction(currentCase)) continue
    if (context.finalizedCaseIds.has(currentCase.id)) continue

    const clockId = getConstructionProgressClockId(currentCase.id)
    const alreadyComplete = doesProgressClockMeetThreshold(
      context.nextState,
      clockId,
      CONSTRUCTION_PROGRESS_MAX
    )
    if (alreadyComplete) continue

    // delta: base +1, + inventory logistics, + hauling labor; 0 total if interference active
    const delta = interferenceActive ? 0 : 1 + logisticsBonus + haulingBonus

    context.nextState = advanceCaseConstructionClock(context.nextState, currentCase, delta)

    // Sync the construction.incomplete spatial flag based on updated clock state
    const nowComplete = doesProgressClockMeetThreshold(
      context.nextState,
      clockId,
      CONSTRUCTION_PROGRESS_MAX
    )
    const existingFlags: string[] = context.nextState.cases[currentCase.id]?.spatialFlags ?? []
    const hasIncompleteFlag = existingFlags.includes(CONSTRUCTION_INCOMPLETE_FLAG)

    if (!nowComplete && !hasIncompleteFlag) {
      context.nextState = {
        ...context.nextState,
        cases: {
          ...context.nextState.cases,
          [currentCase.id]: {
            ...context.nextState.cases[currentCase.id]!,
            spatialFlags: [...existingFlags, CONSTRUCTION_INCOMPLETE_FLAG],
          },
        },
      }
    } else if (nowComplete && hasIncompleteFlag) {
      context.nextState = {
        ...context.nextState,
        cases: {
          ...context.nextState.cases,
          [currentCase.id]: {
            ...context.nextState.cases[currentCase.id]!,
            spatialFlags: existingFlags.filter((f) => f !== CONSTRUCTION_INCOMPLETE_FLAG),
          },
        },
      }
    }

    // SPE-110: Construction progress/stall is observable via clock state and spatialFlags.
    // Dedicated event types will be registered when the event registry is extended (future sprint).
  }
}

// SPE-815: Increment dwell counter for all in-progress cases that carry weird-room packets.
// "In-progress" in the source state means a team was on-site during this week — that is the
// narrowest definition of dwelling. The updated packets are written to nextState so downstream
// readers (UI, future disturbance/staged-interaction paths) see current escalation state.
function advanceWeirdRoomDwell(context: WeeklyExecutionContext) {
  for (const caseId of context.initialCaseIds) {
    const sourceCase = context.sourceState.cases[caseId]
    if (sourceCase.status !== 'in_progress') continue
    const packets = sourceCase.weirdRoomPackets
    if (!packets || packets.length === 0) continue

    const updatedPackets = packets.map(applyDwell)
    const nextCase = context.nextState.cases[caseId] ?? sourceCase
    context.nextState.cases[caseId] = { ...nextCase, weirdRoomPackets: updatedPackets }
  }
}

function advanceQueues(context: WeeklyExecutionContext) {
  const downtimeSlotEffectiveByAgentId: Record<string, DowntimeActivity> = {}
  for (const id of Object.keys(context.nextState.agents)) {
    const agent = context.nextState.agents[id]
    if (!agent) continue
    downtimeSlotEffectiveByAgentId[id] = resolveDowntimeSlotForAgent(agent).effective
  }
  context.downtimeSlotEffectiveByAgentId = downtimeSlotEffectiveByAgentId

  const trainingResult = advanceTrainingQueues(context.nextState)
  context.nextState = trainingResult.state
  context.eventDrafts.push(...trainingResult.eventDrafts)

  const productionResult = advanceProductionQueues(context.nextState)
  context.nextState = productionResult.state
  context.eventDrafts.push(...productionResult.eventDrafts)

  context.nextState = applyEquipmentAutoScrapAtWeekClose(context.nextState)

  // SPE-3181: settle persisted current windows at the authoritative week
  // boundary. settleWeekState already advanced nextState.week; do not spawn
  // work or invent cadence windows on behalf of SPE-3041 or SPE-1071.
  context.nextState = advanceContainmentRequirementsAtWeekClose(context.nextState)

  const containmentInspection = advanceContainmentClassInspectionsAtWeekClose(
    context.nextState,
    context.sourceState.week
  )
  context.nextState = containmentInspection.state
  context.eventDrafts.push(...containmentInspection.eventDrafts)

  const equipmentRecoveryResult = advanceEquipmentDeconstructionQueues(context.nextState)
  context.nextState = equipmentRecoveryResult.state
  context.eventDrafts.push(...equipmentRecoveryResult.eventDrafts)

  // SPE-94: Equipment recovery bottleneck
  const damagedQueue = getDamagedEquipmentQueue(context.nextState)
  const maintenanceCapacity = context.nextState.agency?.maintenanceSpecialistsAvailable ?? 0
  const { recovered, delayed } = applyEquipmentRecoveryBottleneck(damagedQueue, maintenanceCapacity)

  context.nextState.damagedEquipmentQueue = [...delayed]

  // Surface bottleneck/help signals in report notes
  if (damagedQueue.length > 0) {
    // Use a unique event draft for equipment recovery
    const noteDraft: AnyOperationEventDraft = {
      type: 'system.equipment_recovered',
      sourceSystem: 'system',
      payload: {
        week: context.nextState.week,
        content: `Equipment maintenance recovered ${recovered.length} item(s); ${delayed.length} item(s) remain delayed.`,
        recovered,
        delayed,
        maintenanceCapacity,
        damagedCount: damagedQueue.length,
      },
    }
    context.eventDrafts.push(noteDraft)
  }
}

function shiftMarket(context: WeeklyExecutionContext, rng: SeededRng) {
  const marketResult = advanceMarketState(context.nextState, rng.next)
  const directiveAdjustedMarket =
    context.selectedDirectiveId === 'procurement-push'
      ? applyProcurementPushToMarket(marketResult.state.market)
      : marketResult.state.market

  context.nextState = {
    ...marketResult.state,
    market: directiveAdjustedMarket,
    rngState: rng.getState(),
  }
  context.eventDrafts.push(...marketResult.eventDrafts)
}

function applyRecoveryDowntimeAfterMissions(context: WeeklyExecutionContext) {
  const downtimeAssignments: Record<string, DowntimeActivity> = {}
  const snapshot = context.downtimeSlotEffectiveByAgentId
  for (const id of Object.keys(context.nextState.agents)) {
    const agent = context.nextState.agents[id]
    if (!agent) continue
    downtimeAssignments[id] = snapshot?.[id] ?? resolveDowntimeSlotForAgent(agent).effective
  }

  const downtimeResult = advanceRecoveryDowntimeForWeek({
    week: context.sourceState.week,
    sourceAgents: context.nextState.agents,
    sourceTeams: context.nextState.teams,
    downtimeAssignments,
    fundingState: context.nextState.agency?.fundingState,
    replacementPressureState: context.nextState.replacementPressureState,
    supportStaff: context.nextState.supportStaff,
    substancePolicy: context.nextState.config.substancePolicy,
  })

  const fundingDelta = downtimeResult.agencyFundingDelta ?? 0
  if (fundingDelta !== 0) {
    const prevTopFunding = context.nextState.funding ?? context.nextState.agency?.funding ?? 0
    const nextTopFunding = prevTopFunding + fundingDelta
    const agencyBefore = context.nextState.agency
    context.nextState = {
      ...context.nextState,
      agents: downtimeResult.updatedAgents,
      teams: downtimeResult.updatedTeams,
      funding: nextTopFunding,
      ...(agencyBefore
        ? {
            agency: {
              ...agencyBefore,
              funding: (agencyBefore.funding ?? prevTopFunding) + fundingDelta,
            },
          }
        : {}),
    }
  } else {
    context.nextState = {
      ...context.nextState,
      agents: downtimeResult.updatedAgents,
      teams: downtimeResult.updatedTeams,
    }
  }
  context.eventDrafts.push(...downtimeResult.eventDrafts)
}

function applyCourierShellFrontWeeklyResolution(context: WeeklyExecutionContext) {
  const closedWeek = context.sourceState.week
  const pre = context.nextState
  const res = resolveCourierShellFrontWeekly(pre, closedWeek)
  if (!res) return

  const agencyBefore = pre.agency
  if (!agencyBefore) return

  const prevTop = pre.funding ?? 0
  const nextTop = prevTop + res.fundingDelta
  const riskBreakdown = getCourierShellRiskBreakdown(pre, closedWeek)
  const frontBefore = agencyBefore.courierShellFront

  let nextAgency: AgencyState = {
    ...agencyBefore,
    funding: nextTop,
    courierShellFront: res.nextFront,
  }

  if (res.applyCollapseBudgetPressureDebt) {
    const baseFs =
      agencyBefore.fundingState ??
      createInitialFundingState(
        pre.config.fundingBasePerWeek,
        pre.config.fundingPerResolution,
        pre.config.fundingPenaltyPerFail,
        pre.config.fundingPenaltyPerUnresolved,
        nextTop
      )
    const existingWithDebt: FundingState = {
      ...baseFs,
      courierShellBudgetPressureDebt:
        FRONT_BUSINESS_CALIBRATION.courierShellCollapseBudgetPressureDebt,
    }
    nextAgency = {
      ...nextAgency,
      fundingState: normalizeFundingState(nextTop, pre.config, existingWithDebt, closedWeek),
    }
  }

  context.nextState = {
    ...context.nextState,
    funding: nextTop,
    agency: nextAgency,
  }

  context.eventDrafts.push(
    createAgencyFrontBusinessResolvedDraft({
      week: closedWeek,
      kind: 'courierShell',
      statusBefore: frontBefore?.status ?? 'active',
      statusAfter: res.nextFront.status,
      fundingDelta: res.fundingDelta,
      riskScore: riskBreakdown.riskScore,
      lockoutCount: riskBreakdown.lockoutCount,
      residueCount: riskBreakdown.residueCount,
      budgetPressure: riskBreakdown.budgetPressure,
    })
  )
}

function finalizeMissionResults(context: WeeklyExecutionContext) {
  context.missionResultByCaseId = finalizeMissionResultsFromDrafts({
    sourceState: context.sourceState,
    nextState: context.nextState,
    spawnedCases: context.spawnedCases,
    missionResultDraftByCaseId: context.missionResultDraftByCaseId,
    activeTeamStressModifiers: context.activeTeamStressModifiers,
  })

  const standingByFactionId = {
    ...buildFactionStandingMap({
      events: context.sourceState.events,
    }),
  }
  let projectedFactions = context.sourceState.factions
  let previousRecruitUnlocks = getFactionRecruitUnlocks({ factions: projectedFactions })

  for (const missionResult of Object.values(context.missionResultByCaseId)) {
    if (!missionResult) {
      continue
    }

    const reason: 'case.resolved' | 'case.partially_resolved' | 'case.failed' | 'case.escalated' =
      missionResult.outcome === 'success'
        ? 'case.resolved'
        : missionResult.outcome === 'partial'
          ? 'case.partially_resolved'
          : missionResult.outcome === 'fail'
            ? 'case.failed'
            : 'case.escalated'

    for (const standing of missionResult.rewards.factionStanding) {
      const before = standingByFactionId[standing.factionId] ?? 0
      const after = clamp(before + standing.delta, -20, 20)
      standingByFactionId[standing.factionId] = after
      const sourceCase = context.sourceState.cases[missionResult.caseId] as
        (CaseInstance & { contactId?: string; contactName?: string }) | undefined
      const sourceFaction = projectedFactions?.[standing.factionId]
      const sourceContact = sourceCase?.contactId
        ? (sourceFaction?.contacts ?? []).find((contact) => contact.id === sourceCase.contactId)
        : undefined
      const reputationBefore = sourceFaction?.reputation ?? before * 5
      const reputationAfter = clamp(reputationBefore + standing.delta, -100, 100)
      const contactDelta =
        sourceCase?.contactId && missionResult.outcome === 'success'
          ? 6
          : sourceCase?.contactId && missionResult.outcome === 'partial'
            ? 2
            : sourceCase?.contactId
              ? -4
              : undefined
      const contactRelationshipBefore = sourceContact?.relationship
      const contactRelationshipAfter =
        typeof contactRelationshipBefore === 'number' && typeof contactDelta === 'number'
          ? clamp(contactRelationshipBefore + contactDelta, -100, 100)
          : undefined

      context.eventDrafts.push({
        type: 'faction.standing_changed',
        sourceSystem: 'faction',
        payload: {
          week: context.sourceState.week,
          factionId: standing.factionId,
          factionName: getFactionDefinition(standing.factionId)?.label ?? standing.label,
          delta: standing.delta,
          standingBefore: before,
          standingAfter: after,
          reputationBefore,
          reputationAfter,
          reason,
          caseId: missionResult.caseId,
          caseTitle: missionResult.caseTitle,
          contactId: sourceCase?.contactId,
          contactName: sourceCase?.contactName ?? sourceContact?.name,
          contactRelationshipBefore,
          contactRelationshipAfter,
          contactDelta,
        },
      })

      projectedFactions = applyFactionRecruitInteraction(projectedFactions ?? {}, {
        factionId: standing.factionId,
        contactId: sourceCase?.contactId,
        reputationDelta: standing.delta,
        relationshipDelta: contactDelta,
      })

      const nextRecruitUnlocks = getFactionRecruitUnlocks({ factions: projectedFactions })
      for (const unlock of diffFactionRecruitUnlocks(
        previousRecruitUnlocks,
        nextRecruitUnlocks
      ).filter((entry) => entry.factionId === standing.factionId)) {
        context.eventDrafts.push({
          type: 'faction.unlock_available',
          sourceSystem: 'faction',
          payload: {
            week: context.sourceState.week,
            factionId: unlock.factionId,
            factionName: unlock.factionName,
            contactId: unlock.contactId,
            contactName: unlock.contactName,
            label: unlock.label,
            summary: unlock.summary ?? unlock.label,
            disposition: unlock.disposition === 'adversarial' ? 'adversarial' : 'supportive',
          },
        })
      }
      previousRecruitUnlocks = nextRecruitUnlocks
    }
  }
}

// SPE-53: Generate hub simulation state and report notes
function generateAndAttachHubNotes(context: WeeklyExecutionContext) {
  // Only run for main campaign loop (not test stubs)
  if (!context.nextState.factions && !context.nextState.agency) return
  // Use canonical generator, passing last week's hub state if available
  const prevHubState = context.sourceState.hubState
  const hub = generateHubState({ ...context.nextState, prevHubState })
  // Attach hub notes to the next report (before buildReports)
  context.hubNotes = buildHubReportNotes(hub, context.sourceState.week)
  // Persist hub state for next week
  context.nextState.hubState = hub
}

function buildReports(context: WeeklyExecutionContext): BuiltWeeklyReport {
  const anchorInstability = buildAnchorFactionInstabilityNote(
    context.nextState,
    context.sourceState.week
  )

  // SPE-53: Attach hub notes if present
  const hubNotes = context.hubNotes

  // Only include cases that were present at the start of the tick for all report buckets
  const filterInitial = (arr: string[]) => arr.filter((cid) => context.initialCaseIdSet.has(cid))
  const filteredResolved = filterInitial(context.resolvedCases)
  const filteredFailed = filterInitial(context.failedCases)
  const filteredPartial = filterInitial(context.partialCases)
  const filteredUnresolved = filterInitial(context.unresolvedTriggers)
  // Only include spawned cases that are not in the initial case set (i.e., truly new this tick)
  const filteredSpawnedCaseIds = context.spawnedCaseIds.filter(
    (cid) => !context.initialCaseIdSet.has(cid)
  )

  // Only include notes that are not related to unrelated cases (for strict test alignment, keep only anchor/hub notes)
  const filteredNotes = [
    ...(anchorInstability.disposition === 'produced' ? [anchorInstability.note] : []),
    ...(hubNotes ?? []),
  ]

  const report: WeeklyReport = {
    week: context.sourceState.week,
    date: getCampaignDate(
      context.sourceState.week,
      resolveCalendarConfig(context.sourceState.config)
    ),
    rngStateBefore: context.sourceState.rngState,
    rngStateAfter: context.nextState.rngState,
    newCases: [...filteredSpawnedCaseIds],
    progressedCases: filterInitial(context.progressedCases),
    resolvedCases: filteredResolved,
    failedCases: filteredFailed,
    partialCases: filteredPartial,
    unresolvedTriggers: filteredUnresolved,
    spawnedCases: [...filteredSpawnedCaseIds],
    maxStage: Math.max(
      ...Object.values(context.nextState.cases).map((currentCase) => currentCase.stage),
      0
    ),
    avgFatigue: getAverageRosterFatigue(context.nextState.agents),
    teamStatus: buildReportTeamStatus(
      context.nextState.teams,
      context.nextState.agents,
      context.nextState.cases,
      {
        recoveryLookup: {
          teams: context.sourceState.teams,
          cases: context.sourceState.cases,
        },
      }
    ),
    caseSnapshots: buildReportCaseSnapshots(
      { ...context.nextState, knowledge: context.sourceState.knowledge },
      context.missionResultByCaseId,
      context.rewardByCaseId,
      context.performanceByCaseId,
      context.powerImpactByCaseId,
      context.aggregateBattleByCaseId
    ),
    notes: filteredNotes,
  }

  const weekScore = calcWeekScore(report)

  return { report, weekScore }
}

function updateAgencyMetrics(
  context: WeeklyExecutionContext,
  builtReport: BuiltWeeklyReport
): AgencyMetricUpdate {
  const { report, weekScore } = builtReport
  const fundingDelta = computeFundingDelta(report, context.nextState.config, context.rewardByCaseId)
  const lockdownPenalty = context.selectedDirectiveId === 'lockdown-protocol' ? -8 : 0
  const containmentDelta =
    computeContainmentDelta(report, context.nextState.config, context.rewardByCaseId) +
    lockdownPenalty
  const closedWeek = context.sourceState.week

  let prevAgency = context.nextState.agency
  if (!prevAgency || Object.keys(prevAgency).length === 0) {
    prevAgency = context.sourceState.agency
  }
  if (!prevAgency || Object.keys(prevAgency).length === 0) {
    prevAgency = {
      containmentRating: 0,
      clearanceLevel: 1,
      funding: 0,
      supportAvailable: 0,
    }
  }
  prevAgency = canonicalizeAgencyState(prevAgency)

  const operatingCost = hasWeeklyOperatingCostForWeek(prevAgency.fundingState, closedWeek)
    ? 0
    : computeWeeklyOperatingCost(context.nextState, closedWeek)
  const inventoryHoldingCost = hasWeeklyInventoryHoldingCostForWeek(
    prevAgency.fundingState,
    closedWeek
  )
    ? 0
    : computeWeeklyInventoryHoldingCost(context.nextState, closedWeek)
  const nextFunding = Math.max(
    0,
    context.nextState.funding + fundingDelta - operatingCost - inventoryHoldingCost
  )

  const nextContainmentRating = clamp(
    context.nextState.containmentRating + containmentDelta,
    0,
    100
  )
  const cumulativeScore =
    context.sourceState.reports.reduce(
      (sum, currentReport) => sum + calcWeekScore(currentReport),
      0
    ) + weekScore
  const nextClearanceLevel = computeClearanceLevel(
    cumulativeScore,
    context.nextState.config.clearanceThresholds
  )

  if (context.selectedDirectiveId !== null) {
    const definition = getWeeklyDirectiveDefinition(context.selectedDirectiveId)
    context.eventDrafts.push({
      type: 'directive.applied',
      sourceSystem: 'system',
      payload: {
        week: report.week,
        directiveId: context.selectedDirectiveId,
        directiveLabel: definition?.label ?? context.selectedDirectiveId,
      },
    })
  }

  const activeCaseCount = Object.values(context.nextState.cases).filter(
    (currentCase) => currentCase.status !== 'resolved'
  ).length
  const allResolved = activeCaseCount === 0
  const capacityExceeded = activeCaseCount > context.nextState.config.maxActiveCases

  const baseFundingState =
    prevAgency.fundingState ??
    createInitialFundingState(
      context.nextState.config.fundingBasePerWeek,
      context.nextState.config.fundingPerResolution,
      context.nextState.config.fundingPenaltyPerFail,
      context.nextState.config.fundingPenaltyPerUnresolved,
      nextFunding
    )
  const normalizedFundingState = normalizeFundingState(
    nextFunding,
    context.nextState.config,
    baseFundingState,
    closedWeek
  )
  const { state: fundingStateAfterOperatingCost } = applyWeeklyOperatingCostToFundingState(
    normalizedFundingState,
    context.nextState,
    closedWeek
  )
  const { state: fundingStateAfterHoldingCost } = applyWeeklyInventoryHoldingCostToFundingState(
    fundingStateAfterOperatingCost,
    context.nextState,
    closedWeek
  )
  const stateAfterBacklogFulfillment = fulfillPendingProcurementBacklogAtWeekClose(
    {
      ...context.nextState,
      funding: nextFunding,
      agency: {
        ...prevAgency,
        funding: nextFunding,
        fundingState: creditSupplierHaulingShifts(context.sourceState, fundingStateAfterHoldingCost),
      },
    },
    closedWeek
  )
  const fundingStateAfterBacklog =
    stateAfterBacklogFulfillment.agency?.fundingState ?? fundingStateAfterHoldingCost

  // SPE-2704 / SPE-39: hidden-cell funding theft from rival/cell pressure (after ops/holding).
  const rivalPressureForInterference = buildRivalPressure(context.sourceState)
  const hiddenCellInterference = resolveHiddenCellFundingTheftFromPressure(
    rivalPressureForInterference,
    nextFunding
  )
  const fundingStateSyncedForTheft = {
    ...fundingStateAfterBacklog,
    funding: nextFunding,
  }
  const { state: fundingStateAfterHiddenCellTheft, appliedAmount: hiddenCellTheftAmount } =
    applyHiddenCellFundingTheftToFundingState(
      fundingStateSyncedForTheft,
      hiddenCellInterference,
      closedWeek
    )
  const fundingAfterHiddenCellTheft = Math.max(0, fundingStateAfterHiddenCellTheft.funding)

  // SPE-2706 / SPE-39: hidden-cell research rollback (independent of funding theft).
  const researchStateBeforeRollback = context.nextState.researchState
  const hiddenCellResearchRollback = resolveHiddenCellResearchRollbackFromPressure(
    rivalPressureForInterference,
    researchStateBeforeRollback
  )
  const researchStateAfterHiddenCellRollback = researchStateBeforeRollback
    ? applyHiddenCellResearchRollbackToResearchState(
        researchStateBeforeRollback,
        hiddenCellResearchRollback,
        closedWeek
      ).state
    : researchStateBeforeRollback

  // SPE-2707 / SPE-39: hidden-cell panic amplification into ambient globalPressure
  // (after pressure pipeline — bump carries forward; no same-tick major-incident spawn).
  const hiddenCellPanicAmplification = resolveHiddenCellPanicAmplificationFromPressure(
    rivalPressureForInterference
  )
  const panicAmplificationApplied = applyHiddenCellPanicAmplificationToGameState(
    {
      globalPressure: context.nextState.globalPressure,
      lastHiddenCellPanicAmplificationWeek: context.nextState.lastHiddenCellPanicAmplificationWeek,
      lastHiddenCellPanicAmplificationAmount:
        context.nextState.lastHiddenCellPanicAmplificationAmount,
    },
    hiddenCellPanicAmplification,
    closedWeek
  )

  // SPE-2710 / SPE-39: hidden-cell infrastructure compromise into SPE-94 maintenance capacity
  // (after panic — drain carries into next week's equipment-recovery bottleneck).
  const maintenanceBeforeCompromise = Math.max(
    0,
    Math.trunc(prevAgency.maintenanceSpecialistsAvailable ?? 0)
  )
  const hiddenCellInfrastructureCompromise = resolveHiddenCellInfrastructureCompromiseFromPressure(
    rivalPressureForInterference,
    maintenanceBeforeCompromise
  )
  const infrastructureCompromiseApplied = applyHiddenCellInfrastructureCompromiseToAgencyState(
    {
      maintenanceSpecialistsAvailable: prevAgency.maintenanceSpecialistsAvailable,
      lastHiddenCellInfrastructureCompromiseWeek:
        prevAgency.lastHiddenCellInfrastructureCompromiseWeek,
      lastHiddenCellInfrastructureCompromiseAmount:
        prevAgency.lastHiddenCellInfrastructureCompromiseAmount,
    },
    hiddenCellInfrastructureCompromise,
    closedWeek
  )

  // SPE-2714 / SPE-39: covert cell growth + detection narrowing (abstract agency counters).
  const covertGrowthLevelBefore = Math.max(
    0,
    Math.trunc(prevAgency.hiddenCellCovertGrowthLevel ?? 0)
  )
  const detectionNarrowingBefore = Math.max(
    0,
    Math.trunc(prevAgency.hiddenCellDetectionNarrowing ?? 0)
  )
  const hiddenCellCovertGrowth = resolveHiddenCellCovertGrowthFromPressure(
    rivalPressureForInterference,
    covertGrowthLevelBefore,
    detectionNarrowingBefore
  )
  const covertGrowthApplied = applyHiddenCellCovertGrowthToAgencyState(
    {
      hiddenCellCovertGrowthLevel: prevAgency.hiddenCellCovertGrowthLevel,
      hiddenCellDetectionNarrowing: prevAgency.hiddenCellDetectionNarrowing,
      lastHiddenCellCovertGrowthWeek: prevAgency.lastHiddenCellCovertGrowthWeek,
      lastHiddenCellCovertGrowthAmount: prevAgency.lastHiddenCellCovertGrowthAmount,
      lastHiddenCellDetectionNarrowingAmount: prevAgency.lastHiddenCellDetectionNarrowingAmount,
    },
    hiddenCellCovertGrowth,
    closedWeek
  )

  if (
    fundingAfterHiddenCellTheft !== context.nextState.funding ||
    nextContainmentRating !== context.nextState.containmentRating ||
    nextClearanceLevel !== context.nextState.clearanceLevel
  ) {
    context.eventDrafts.push({
      type: 'agency.containment_updated',
      sourceSystem: 'system',
      payload: {
        week: report.week,
        containmentRatingBefore: context.nextState.containmentRating,
        containmentRatingAfter: nextContainmentRating,
        containmentDelta,
        clearanceLevelBefore: context.nextState.clearanceLevel,
        clearanceLevelAfter: nextClearanceLevel,
        fundingBefore: context.nextState.funding,
        fundingAfter: fundingAfterHiddenCellTheft,
        fundingDelta: fundingDelta - hiddenCellTheftAmount,
      },
    })
  }

  // SPE-2718: capture public-display upkeep adequacy from pre-cost funding (post-cost is clamped ≥ 0).
  const fundingBeforeOperatingCost = context.nextState.funding + fundingDelta
  const statusUpkeepEffect = resolveStatusUpkeepDisplayEffectFromAffordability(
    fundingBeforeOperatingCost,
    operatingCost,
    closedWeek
  )

  const nextAgency = {
    ...prevAgency,
    containmentRating: nextContainmentRating,
    clearanceLevel: nextClearanceLevel,
    funding: fundingAfterHiddenCellTheft,
    fundingState: fundingStateAfterHiddenCellTheft,
    lastStatusUpkeepWeek: closedWeek,
    lastStatusUpkeepBand: statusUpkeepEffect.band,
    lastStatusUpkeepFundingBefore: fundingBeforeOperatingCost,
    lastStatusUpkeepOperatingCost: operatingCost,
    ...(infrastructureCompromiseApplied.appliedAmount > 0
      ? {
          maintenanceSpecialistsAvailable:
            infrastructureCompromiseApplied.state.maintenanceSpecialistsAvailable,
          lastHiddenCellInfrastructureCompromiseWeek:
            infrastructureCompromiseApplied.state.lastHiddenCellInfrastructureCompromiseWeek,
          lastHiddenCellInfrastructureCompromiseAmount:
            infrastructureCompromiseApplied.state.lastHiddenCellInfrastructureCompromiseAmount,
        }
      : {}),
    ...(covertGrowthApplied.appliedGrowth > 0 || covertGrowthApplied.appliedNarrowing > 0
      ? {
          hiddenCellCovertGrowthLevel: covertGrowthApplied.state.hiddenCellCovertGrowthLevel,
          hiddenCellDetectionNarrowing: covertGrowthApplied.state.hiddenCellDetectionNarrowing,
          lastHiddenCellCovertGrowthWeek: covertGrowthApplied.state.lastHiddenCellCovertGrowthWeek,
          lastHiddenCellCovertGrowthAmount:
            covertGrowthApplied.state.lastHiddenCellCovertGrowthAmount,
          lastHiddenCellDetectionNarrowingAmount:
            covertGrowthApplied.state.lastHiddenCellDetectionNarrowingAmount,
        }
      : {}),
  }
  return {
    weekScore,
    finalState: {
      ...context.nextState,
      directiveState: recordAppliedDirective(
        context.nextState.directiveState,
        context.sourceState.week,
        context.selectedDirectiveId
      ),
      gameOver: allResolved || capacityExceeded,
      gameOverReason: allResolved
        ? GAME_OVER_REASONS.allResolved
        : capacityExceeded
          ? GAME_OVER_REASONS.capExceeded
          : undefined,
      funding: fundingAfterHiddenCellTheft,
      inventory: stateAfterBacklogFulfillment.inventory,
      events: stateAfterBacklogFulfillment.events,
      containmentRating: nextContainmentRating,
      clearanceLevel: nextClearanceLevel,
      agency: nextAgency,
      researchState: researchStateAfterHiddenCellRollback,
      globalPressure: panicAmplificationApplied.state.globalPressure,
      lastHiddenCellPanicAmplificationWeek:
        panicAmplificationApplied.state.lastHiddenCellPanicAmplificationWeek,
      lastHiddenCellPanicAmplificationAmount:
        panicAmplificationApplied.state.lastHiddenCellPanicAmplificationAmount,
      reports: [...context.sourceState.reports, report],
    },
  }
}

function finalizeEvents(
  context: WeeklyExecutionContext,
  builtReport: BuiltWeeklyReport,
  agencyMetrics: AgencyMetricUpdate
) {
  const reportNoteDrafts = getWeeklyReportNoteDrafts(context)
  const report = {
    ...builtReport.report,
    notes: buildDeterministicReportNotesFromEventDrafts(
      reportNoteDrafts,
      context.sourceState.week,
      context.noteBaseTimestamp
    ),
  }
  // Always overlay canonical agency object
  const canonicalAgency =
    agencyMetrics.finalState.agency && Object.keys(agencyMetrics.finalState.agency).length > 0
      ? agencyMetrics.finalState.agency
      : context.nextState.agency ||
        context.sourceState.agency || {
          containmentRating: 0,
          clearanceLevel: 1,
          funding: 0,
          supportAvailable: 0,
        }
  const finalStateWithReport = {
    ...agencyMetrics.finalState,
    agency: canonicalAgency,
    reports: [...agencyMetrics.finalState.reports.slice(0, -1), report],
  }

  // Only emit intel.report_generated for the current week, not for extra spawned cases
  context.eventDrafts.push({
    type: 'intel.report_generated',
    sourceSystem: 'intel',
    payload: {
      week: report.week,
      resolvedCount: report.resolvedCases.length,
      failedCount: report.failedCases.length,
      partialCount: report.partialCases.length,
      unresolvedCount: report.unresolvedTriggers.length,
      spawnedCount: report.spawnedCases.length,
      noteCount: report.notes.length,
      score: builtReport.weekScore,
    },
  })

  assertExclusiveCaseBuckets(context)
  assertReportEventAlignment(context, report)
  assertReportNoteAlignment(context, report)

  return normalizeGameState(appendOperationEventDrafts(finalStateWithReport, context.eventDrafts))
}

/**
 * Advance the game state by one week.
 * This is a batch simulation step: abstract case resolution, report output, and state updates.
 * It is intentionally not a visual combat loop or action-by-action playback engine.
 */
function reconcileDepartmentWorkshopCompletionReceipts(state: GameState): GameState {
  const workshopReceipts = sanitizeDepartmentWorkshopCompletionOutcomes(
    state.departmentWorkshopCompletionOutcomes
  )
  const workOrders = readDepartmentWorkshopState(state).workOrders
  let cases = state.cases
  let changed = false
  for (const receipt of Object.values(workshopReceipts)) {
    if (!Object.hasOwn(workOrders, receipt.workOrderId)) {
      continue
    }
    const workOrder = workOrders[receipt.workOrderId]
    if (
      !workOrder ||
      workOrder.caseId !== receipt.caseId ||
      workOrder.departmentId !== receipt.departmentId ||
      workOrder.taskType !== receipt.taskType ||
      !Object.hasOwn(cases, receipt.caseId)
    ) {
      continue
    }
    const currentCase = cases[receipt.caseId]
    if (!currentCase || currentCase.status === 'resolved') {
      continue
    }
    const existingIds = Array.isArray(currentCase.departmentWorkshopCompletionWorkOrderIds)
      ? currentCase.departmentWorkshopCompletionWorkOrderIds
      : []
    if (existingIds.includes(receipt.workOrderId)) {
      continue
    }
    if (!changed) {
      cases = { ...cases }
      changed = true
    }
    cases[receipt.caseId] = {
      ...currentCase,
      departmentWorkshopCompletionWorkOrderIds: [
        ...new Set([...existingIds, receipt.workOrderId]),
      ].sort(),
    }
  }
  return changed ? { ...state, cases } : state
}

function reconcileDepartmentWorkshopCaseHandoffs(state: GameState): GameState {
  const receiptReconciled = reconcileDepartmentWorkshopCompletionReceipts(state)
  const finalization = reconcileCaseScopedWorkshopFinalizationHandoffs(
    receiptReconciled,
    productionCatalog
  )
  const withHandoffs =
    finalization.cases !== receiptReconciled.cases
      ? { ...receiptReconciled, cases: finalization.cases as GameState['cases'] }
      : receiptReconciled
  // SPE-2766: enqueue Fabrication after the durable readiness handoff exists.
  const withFabrication = enqueueCaseScopedWorkshopFinalizationFabrication(withHandoffs)
  // SPE-2767: resolve cases once durable Fabrication enqueue proof exists.
  return resolveCaseScopedWorkshopFinalizationCases(withFabrication)
}

export function advanceWeek(
  state: GameState,
  overrideNow?: number,
  publishQueueOrchestrationDeps?: PublishQueueWeeklyOrchestrationDeps
): GameState {
  if (state.gameOver) {
    return ensureNormalizedGameState(reconcileDepartmentWorkshopCaseHandoffs(state))
  }

  const debtAdjustedState = applyCombatStimRecoveryDebtAtWeekClose(state)
  const sourceReports = getSimulationSourceReports(debtAdjustedState.reports)
  const sourceStateBase =
    sourceReports === debtAdjustedState.reports
      ? debtAdjustedState
      : { ...debtAdjustedState, reports: sourceReports }
  const weeklyCivicConsequencePackets = deriveWeeklyCivicConsequencePackets(sourceStateBase)
  const sourceState = {
    ...sourceStateBase,
    cases: degradeMissionIntelRecord(
      sourceStateBase.cases,
      sourceStateBase.week,
      getResearchIntelModifiers(sourceStateBase)
    ),
    civicConsequencePackets: weeklyCivicConsequencePackets,
  }

  // Create a single timingCheckState for the week
  const timingCheckState = createTimingCheckState()

  // SPE-95: Command-coordination friction under pressure
  // Calculate active operations and support shortfall for this week
  const activeCases = Object.values(sourceState.cases).filter(
    (currentCase) => currentCase.status === 'in_progress'
  ).length
  // Use support shortfall from previous week if available, else 0
  const prevReport =
    sourceState.reports && sourceState.reports.length > 0
      ? sourceState.reports[sourceState.reports.length - 1]
      : undefined
  const prevSupportShortfall = prevReport
    ? prevReport.notes.filter((note) => note.type === 'support.shortfall').length
    : 0
  // Coordination friction triggers if (activeCases + prevSupportShortfall) > threshold
  const COORDINATION_OVERLOAD_THRESHOLD = 4 // Bounded, deterministic threshold (tune as needed)
  const coordinationFrictionActive =
    activeCases + prevSupportShortfall > COORDINATION_OVERLOAD_THRESHOLD
  let coordinationFrictionReason = undefined
  if (coordinationFrictionActive) {
    coordinationFrictionReason = `Coordination overload: ${activeCases} active ops + ${prevSupportShortfall} support shortfall (threshold ${COORDINATION_OVERLOAD_THRESHOLD})`
  }

  const rng = createSeededRng(sourceState.rngState)
  const noteBaseTimestamp =
    overrideNow !== undefined && Number.isFinite(overrideNow) ? Math.trunc(overrideNow) : undefined
  const context = createWeeklyExecutionContext(sourceState, noteBaseTimestamp)

  prepareAgentsForWeek(context)
  resolveAssignments(context, rng, timingCheckState)
  // SPE-95: If coordination friction is active, deterministically downgrade one follow-through outcome
  if (coordinationFrictionActive) {
    // Find a 'success' in context.resolvedCases and downgrade to 'partial' (if any)
    const downgradeCaseId = context.resolvedCases.find((cid) => {
      const mission = context.missionResultDraftByCaseId[cid]
      return mission && mission.outcome === 'success'
    })
    if (downgradeCaseId) {
      downgradeResolvedCaseToPartial(
        context,
        downgradeCaseId,
        'Command-coordination friction under pressure reduced operation follow-through this week.'
      )
    }
  }
  escalateCases(context, timingCheckState)
  assertExclusiveCaseBuckets(context)
  settleWeekState(context, rng)
  refreshPartyCards(context)
  spawnFollowUps(context, rng)
  generateRecruitmentPool(context, rng)
  expireOldCandidates(context)
  processRaidPressure(context, rng)
  if (context.nextState.districtScheduleState?.selectorVersion === 'district-window.v1') {
    const activityState = context.nextState
    const activity = generateAmbientCases(activityState, rng.next, {
      ...getWeeklyCaseGenerationLocalPackets(activityState),
      getCivicConsequencePackets: () => deriveWeeklyCivicConsequencePackets(activityState),
      worldActivityOnly: true,
    })
    context.nextState = { ...activity.state, rngState: rng.getState() }
    registerSpawnedCases(context, activity.spawnedCases)
    appendSpawnedCaseEventDrafts(context, context.nextState, activity.spawnedCases)
  }
  advanceQueues(context)
  // SPE-110: Construction progress mutation — after logistics queues, before relationship drift.
  advanceConstructionProgress(context)
  // SPE-815: Weird-room dwell escalation — increments dwell counter for every in-progress case with weird rooms.
  advanceWeirdRoomDwell(context)
  applyPassiveRelationshipDrift(context)
  applySpontaneousRelationshipEvents(context, rng)
  shiftMarket(context, rng)
  finalizeMissionResults(context)
  const combatStimExpiry = expireCombatStimOverdrivesAtWeekClose(
    context.nextState,
    context.sourceState.week
  )
  context.nextState = combatStimExpiry.state
  context.eventDrafts.push(...combatStimExpiry.eventDrafts)
  applyRecoveryDowntimeAfterMissions(context)
  applyCourierShellFrontWeeklyResolution(context)
  // SPE-53: Generate hub simulation and attach notes
  generateAndAttachHubNotes(context)

  let builtReport = buildReports(context)
  // SPE-95: Surface a coordination friction note if active
  if (coordinationFrictionActive && builtReport.report) {
    const note: ReportNote = {
      id: `note-coordination-friction-${state.week}`,
      content:
        'Command-coordination friction under pressure reduced operation follow-through this week.',
      timestamp: Date.now(),
      type: 'system.week_delta',
      metadata: {
        reason: coordinationFrictionReason ?? '',
        week: sourceState.week,
      },
    }
    builtReport = {
      ...builtReport,
      report: {
        ...builtReport.report,
        notes: [...(builtReport.report.notes || []), note],
      },
    }
  }
  const agencyMetrics = updateAgencyMetrics(context, builtReport)

  const result = finalizeEvents(context, builtReport, agencyMetrics)

  // SPE-854 slice 4: accumulate weekly corroboration/contradiction on persisted intake reports.
  const intakeCorroborationWeek = sourceState.week

  // Patch: preserve unknown fields from input state for testability.
  const stateWithUnknownFields = state as unknown as Record<string, unknown>
  const resultWithUnknownFields = result as unknown as Record<string, unknown>
  for (const key of Object.keys(stateWithUnknownFields)) {
    if (!(key in resultWithUnknownFields)) {
      resultWithUnknownFields[key] = stateWithUnknownFields[key]
    }
  }

  const inputWeeklyState = state as AdvanceWeekState
  const outputWeeklyState = resultWithUnknownFields as unknown as AdvanceWeekState

  // SPE-2753: campaign week-close owns one pure workshop-processing tick.
  // SPE-3119 accrues facility maintenance immediately before that tick and
  // passes transient dependency gates; the tick owns only workshop registries.
  // SPE-2913 / SPE-2998: the 4th-arg feed is the topology projection. Input
  // and output come from separate staging placements. A persisted
  // departmentLocalStaging cache cannot override missing or conflicting topology.
  // SPE-3148 gates staff through canonical capacity on the workshop input snapshot.
  // Cache cleanup/materialization remains independent of transient archive filtering;
  // unusable analysis staff cannot regain capacity through campaign fallback.
  const specialistLaborFeed = resolveWeekCloseSpecialistLaborOperatorSlots(inputWeeklyState)
  const specialistLaborGateInputs = projectWorkshopAllocatedLabor(
    inputWeeklyState,
    specialistLaborFeed.operators
  )
  const facilityMaintenance = resolveFacilityMaintenanceWeekClose(
    inputWeeklyState.facilityLayoutSnapshot,
    inputWeeklyState.facilityMaintenanceState,
    sourceState.week
  )
  if (facilityMaintenance.state !== undefined) {
    outputWeeklyState.facilityMaintenanceState = facilityMaintenance.state
  } else {
    delete outputWeeklyState.facilityMaintenanceState
  }
  const workshopProcessingTick = processDepartmentWorkshopTick(
    inputWeeklyState,
    undefined,
    undefined,
    projectProductionFacilitySectionStaging(),
    undefined,
    undefined,
    facilityMaintenance.dependencies,
    undefined,
    undefined,
    undefined,
    undefined,
    specialistLaborGateInputs,
    projectDepartmentWorkshopDisorderByDepartment(inputWeeklyState.facilityLayoutSnapshot)
  )
  outputWeeklyState.staffTimeAllocations = finishWorkshopStaffTimeWindow(
    inputWeeklyState,
    sourceState.week
  )
  if (workshopProcessingTick.state === 'advanced') {
    outputWeeklyState.departmentWorkshopWorkOrders = workshopProcessingTick.workshopState.workOrders
    outputWeeklyState.departmentWorkshopSnapshots = workshopProcessingTick.workshopState.snapshots
  }
  if (specialistLaborFeed.derivedSlots !== undefined) {
    outputWeeklyState.specialistOperatorSlots = specialistLaborFeed.derivedSlots
  } else if (specialistLaborFeed.clearCache) {
    delete outputWeeklyState.specialistOperatorSlots
  }
  const workshopCompletionOutcomes = registerDepartmentWorkshopCompletionOutcomes(
    outputWeeklyState,
    workshopProcessingTick.completedWorkOrderIds,
    sourceState.week,
    composeFacilityMaintenanceWorkshopQuality(
      workshopProcessingTick.completedWorkOrderIds,
      facilityMaintenance.dependencyAvailability,
      deriveSpecialistLaborQualityConditionsByWorkOrderId(
        workshopProcessingTick.completedWorkOrderIds,
        specialistLaborGateInputs
      )
    )
  )
  if (workshopCompletionOutcomes.registeredWorkOrderIds.length > 0) {
    outputWeeklyState.departmentWorkshopCompletionOutcomes = workshopCompletionOutcomes.outcomes
  }

  if (facilityMaintenance.state !== undefined || facilityMaintenance.burden !== undefined) {
    const lastReportIndex = result.reports.length - 1
    const lastReport = result.reports[lastReportIndex]
    if (lastReport) {
      const impact = facilityMaintenance.dependencyAvailability ?? 'baseline'
      const totalDebt = facilityMaintenance.state?.maintenanceDebt ?? 0
      const workshopEffect =
        impact === 'unavailable'
          ? 'workshop processing paused'
          : impact === 'degraded'
            ? 'workshop progress capped at one unit'
            : 'workshop processing unchanged'
      const note: ReportNote = {
        id: `note-facility-maintenance-${sourceState.week}`,
        type: 'system.week_delta',
        timestamp: buildReportNoteTimestamp(
          lastReport.week,
          lastReport.notes.length,
          noteBaseTimestamp
        ),
        content: `Facility maintenance: ${facilityMaintenance.roomCount ?? 'unknown'} rooms; debt +${facilityMaintenance.accruedDebt}, total ${totalDebt}; pathways ${facilityMaintenance.collapse.firedPathwayIds.map((id) => id.replaceAll('_', ' ')).join(', ') || 'none'}; ${workshopEffect}.`,
        metadata: {
          source: 'facility_maintenance',
          week: sourceState.week,
          roomCount: facilityMaintenance.roomCount ?? null,
          accruedDebt: facilityMaintenance.accruedDebt,
          maintenanceDebt: totalDebt,
          ...(facilityMaintenance.collapse.firedPathwayIds.length > 0
            ? { pathways: facilityMaintenance.collapse.firedPathwayIds }
            : {}),
          workshopDependency: impact,
          upkeepLoad: facilityMaintenance.burden?.upkeepLoad ?? null,
          staffingMinimum: facilityMaintenance.burden?.staffingMinimum ?? null,
        },
      }
      result.reports = result.reports.map((report, index) =>
        index === lastReportIndex
          ? { ...report, notes: [...report.notes.filter((entry) => entry.id !== note.id), note] }
          : report
      )
    }
  }

  // SPE-1028: durable unsafe receipts feed one parent-linked follow-up case each.
  // Consume markers make replay/save-load a no-op; quality grades do not spawn.
  const unsafeSecondaryIncidents =
    reconcileDepartmentWorkshopUnsafeSecondaryIncidents(outputWeeklyState)
  if (unsafeSecondaryIncidents.spawnedWorkOrderIds.length > 0) {
    outputWeeklyState.cases = unsafeSecondaryIncidents.state.cases
    outputWeeklyState.departmentWorkshopUnsafeSecondaryIncidents =
      unsafeSecondaryIncidents.state.departmentWorkshopUnsafeSecondaryIncidents
  }

  const prerequisiteCompletions = reconcileCaseScopedPrerequisiteProcessingCompletions({
    ...outputWeeklyState,
    cases: inputWeeklyState.cases,
  })
  if (prerequisiteCompletions.completedWorkOrderIds.length > 0) {
    outputWeeklyState.inventory = prerequisiteCompletions.inventory
    outputWeeklyState.caseScopedPrerequisiteProcessingReservations =
      prerequisiteCompletions.reservations
  }

  // SPE-2761: completion wins any same-week terminal race. Only explicit,
  // provenance-matched failed/cancelled proof releases exact reserved inputs.
  const cancelledSupply = cancelResolvedEclipseSupply(
    inputWeeklyState,
    outputWeeklyState,
    builtReport.report.resolvedCases
  )
  if (cancelledSupply) {
    outputWeeklyState.caseScopedPrerequisiteProcessingTerminalSignals = cancelledSupply
  }
  const prerequisiteReleases = reconcileCaseScopedPrerequisiteProcessingReservationReleases({
    ...outputWeeklyState,
    cases: inputWeeklyState.cases,
  })
  if (prerequisiteReleases.releasedWorkOrderIds.length > 0) {
    outputWeeklyState.inventory = prerequisiteReleases.inventory
    outputWeeklyState.caseScopedPrerequisiteProcessingReservations =
      prerequisiteReleases.reservations
  }

  // SPE-2764: only orders that passed canonical terminal provenance and exact
  // reservation release leave workshop lanes. Missing reservations also admit
  // prior-release saves. Durable provenance remains, and freed slots wait for
  // the next workshop tick.
  const terminalWorkshopWorkOrderIds = listCanonicalTerminalPrerequisiteProcessingWorkOrderIds(
    outputWeeklyState
  ).filter((workOrderId) => !prerequisiteReleases.reservations[workOrderId])
  const workshopTerminalCleanup = reconcileDepartmentWorkshopTerminalLanes(
    outputWeeklyState,
    [...new Set([...terminalWorkshopWorkOrderIds, ...prerequisiteReleases.releasedWorkOrderIds])]
  )
  if (workshopTerminalCleanup.state === 'cleaned') {
    outputWeeklyState.departmentWorkshopSnapshots = workshopTerminalCleanup.workshopState.snapshots
  }

  // SPE-2760: output credit precedes one deterministic successor attempt per
  // case. The reconciler delegates all mutable writes to the existing atomic
  // activation seam and is safe to replay after save/load.
  const prerequisiteSuccessors = reconcileCaseScopedPrerequisiteProcessingSuccessors({
    ...outputWeeklyState,
    cases: inputWeeklyState.cases,
  })
  if (prerequisiteSuccessors.activatedWorkOrderIds.length > 0 && prerequisiteSuccessors.inventory) {
    outputWeeklyState.inventory = prerequisiteSuccessors.inventory
    outputWeeklyState.caseScopedPrerequisiteProcessingReservations =
      prerequisiteSuccessors.reservations
    outputWeeklyState.departmentWorkshopWorkOrders = prerequisiteSuccessors.workshopWorkOrders
    outputWeeklyState.departmentWorkshopSnapshots = prerequisiteSuccessors.workshopSnapshots
  }

  // SPE-2755: case records are the sole receipt consumer. Reconciliation
  // verifies authored work-order provenance and is safe on replays/save-load.
  Object.assign(outputWeeklyState, reconcileDepartmentWorkshopCaseHandoffs(outputWeeklyState))

  // SPE-2741: advance persisted rivals for the week that just closed. Pressure
  // ownership remains explicit; production uses deterministic zero-pressure inputs.
  const normalizedRivalPackets = normalizeRivalExpeditionProgressRegistry(
    inputWeeklyState.rivalExpeditionProgressPackets,
    {
      campaignWeek: sourceState.week,
      minimumActiveAdvancedWeek: sourceState.week - 1,
      maximumAdvancedWeek: sourceState.week - 1,
    }
  )
  const rivalWeekClose = advanceRivalExpeditionRegistryAtWeekClose(
    normalizedRivalPackets,
    inputWeeklyState.rivalExpeditionClues,
    sourceState.week,
    Object.fromEntries(
      Object.keys(normalizedRivalPackets).map((expeditionId) => [
        expeditionId,
        { casualties: 0, pacePenalty: 0 },
      ])
    )
  )
  outputWeeklyState.rivalExpeditionProgressPackets = rivalWeekClose.packets
  outputWeeklyState.rivalExpeditionClues = rivalWeekClose.clues

  // SPE-3018 + SPE-3020: advance persisted historical-route replays once for the
  // week that just closed, then resolve terminal → ended with the owned
  // week-close ordinary-world consequence policy. Already-ended siblings stay
  // SPE-3009 identity no-ops.
  // SPE-3024: after advance/resolve, activate matching calendar/start-condition
  // candidates into approaching records (idempotent; inactive SPE-1392 fail-closed).
  // Newly activated records stay approaching until the next week-close advance.
  // SPE-3027: activation reads the multi-site memory-graph registry (legacy
  // single historicalRouteMemoryGraph dual-reads into the registry).
  const weekCloseHistoricalRouteMemoryGraphs = normalizeHistoricalRouteMemoryGraphsFromGameState({
    historicalRouteMemoryGraphs: inputWeeklyState.historicalRouteMemoryGraphs,
    historicalRouteMemoryGraph: inputWeeklyState.historicalRouteMemoryGraph,
  })
  const afterHistoricalRouteWeekClose = applyHistoricalRouteReplayRegistryAtWeekClose(
    inputWeeklyState.historicalRouteReplays
  )
  outputWeeklyState.historicalRouteReplays = activateHistoricalRouteReplayRegistryForCalendarWeek(
    afterHistoricalRouteWeekClose,
    weekCloseHistoricalRouteMemoryGraphs,
    normalizeHistoricalRouteReplayActivationCandidates(
      inputWeeklyState.historicalRouteReplayActivationCandidates
    ),
    sourceState.week
  )
  outputWeeklyState.historicalRouteReplayActivationCandidates =
    normalizeHistoricalRouteReplayActivationCandidates(
      inputWeeklyState.historicalRouteReplayActivationCandidates
    )
  outputWeeklyState.historicalRouteMemoryGraphs = weekCloseHistoricalRouteMemoryGraphs
  // Drop SPE-3024 legacy single-graph field after canonicalize into the registry.
  delete outputWeeklyState.historicalRouteMemoryGraph

  // SPE-2720: one graph-local consequence-driven mutation at week-close.
  // Missing/empty legacy state remains a no-op and does not couple into other systems.
  const nextAuthorityGraphState = applyAuthorityGraphWeekClose(
    inputWeeklyState.authorityGraphState,
    result.week
  )
  if (
    inputWeeklyState.authorityGraphState !== undefined ||
    nextAuthorityGraphState.graph.edges.length > 0
  ) {
    outputWeeklyState.authorityGraphState = nextAuthorityGraphState
  }
  const authorityMissionAccessMutated =
    nextAuthorityGraphState.lastMutationWeek === result.week &&
    nextAuthorityGraphState.mutationHistory.at(-1)?.week === result.week &&
    nextAuthorityGraphState.mutationHistory.at(-1)?.channel === 'mission_access'
  if (outputWeeklyState.missionRouting && authorityMissionAccessMutated) {
    outputWeeklyState.missionRouting = recomputeMissionRouting(outputWeeklyState, result.week)
  }

  if (inputWeeklyState.civicConsequencePackets !== undefined) {
    outputWeeklyState.civicConsequencePackets = [...inputWeeklyState.civicConsequencePackets]
  } else {
    delete outputWeeklyState.civicConsequencePackets
  }

  // SPE-540 slice 5: Persist authority sources across ticks.
  // Persistent sources from queued events are extracted and merged into civicAuthoritySources
  // so they survive even if the originating events are later consumed from the queue.
  // Non-persistent (recurring) sources are intentionally not extracted here.
  const persistedFromEvents = extractPersistentAuthoritySourceInputsFromEvents(
    getRuntimeAuthorityIngestEvents(inputWeeklyState),
    { acceptedEventTypes: ['encounter.follow_up'] }
  )
  const mergedAuthoritySources = mergeAuthoritySourceInputs(
    inputWeeklyState.civicAuthoritySources ?? [],
    persistedFromEvents
  )

  if (mergedAuthoritySources.length > 0) {
    outputWeeklyState.civicAuthoritySources = mergedAuthoritySources
  } else if ('civicAuthoritySources' in outputWeeklyState) {
    delete resultWithUnknownFields.civicAuthoritySources
  }

  const priorIntakeReports = inputWeeklyState.informationIntakeReports ?? {}
  if (Object.keys(priorIntakeReports).length > 0) {
    const nextIntakeReports = applyWeeklyIntakeCorroborationTick(
      priorIntakeReports,
      intakeCorroborationWeek,
      inputWeeklyState.cases,
      outputWeeklyState.cases
    )
    outputWeeklyState.informationIntakeReports = nextIntakeReports

    // SPE-854 slice 7: project weekly intake verification narratives into report notes.
    const lastWeeklyReport = result.reports[result.reports.length - 1]
    const intakeVerificationNotes = buildWeeklyIntakeVerificationReportNotes({
      priorReports: priorIntakeReports,
      nextReports: nextIntakeReports,
      week: intakeCorroborationWeek,
      sequenceStart: (lastWeeklyReport?.notes?.length ?? 0) + 1,
      baseTimestamp: noteBaseTimestamp,
      casesById: outputWeeklyState.cases,
    })
    if (intakeVerificationNotes.length > 0 && result.reports.length > 0) {
      const reports = [...result.reports]
      const lastReportIndex = reports.length - 1
      const lastReport = reports[lastReportIndex]
      reports[lastReportIndex] = {
        ...lastReport,
        notes: [...(lastReport.notes ?? []), ...intakeVerificationNotes],
      }
      result.reports = reports
    }
  }

  // SPE-2105 slice 3: expire extranormal monitoring windows and advance monitor_only closure.
  const currentExtranormalEvents = outputWeeklyState.extranormalEventRecords ?? {}
  if (Object.keys(currentExtranormalEvents).length > 0) {
    outputWeeklyState.extranormalEventRecords = applyWeeklyExtranormalEventMonitoringTick(
      currentExtranormalEvents,
      result.week
    )
  }

  // SPE-2104 slice 3: advance intake disposition when custody review due week is reached.
  const currentMinorAnomalyItems = outputWeeklyState.minorAnomalyItemRecords ?? {}
  if (Object.keys(currentMinorAnomalyItems).length > 0) {
    outputWeeklyState.minorAnomalyItemRecords = applyWeeklyMinorAnomalyItemDispositionTick(
      currentMinorAnomalyItems,
      result.week
    )
  }

  // SPE-2106 slice 3: advance site lifecycle when monitoring cadence due week is reached.
  const currentUnexplainedLocations = outputWeeklyState.unexplainedLocationRecords ?? {}
  if (Object.keys(currentUnexplainedLocations).length > 0) {
    outputWeeklyState.unexplainedLocationRecords = applyWeeklyUnexplainedLocationLifecycleTick(
      currentUnexplainedLocations,
      result.week
    )
  }

  // SPE-2108 slice 3: expire retention decay timers and advance rediscovery due-week loops.
  const currentSelfCensoringInformation = outputWeeklyState.selfCensoringInformationRecords ?? {}
  if (Object.keys(currentSelfCensoringInformation).length > 0) {
    outputWeeklyState.selfCensoringInformationRecords = applyWeeklySelfCensoringInformationTick(
      currentSelfCensoringInformation,
      result.week
    )
  }

  // SPE-2109 slice 3: apply scheduled public-disclosure awareness/fallout transitions.
  const currentPublicDisclosureRecords = outputWeeklyState.publicDisclosureRecords ?? {}
  if (Object.keys(currentPublicDisclosureRecords).length > 0) {
    outputWeeklyState.publicDisclosureRecords = applyWeeklyPublicDisclosureProgressionTick(
      currentPublicDisclosureRecords,
      result.week
    )
  }

  // SPE-1343 slice 3: myth-as-infrastructure ops projection on persisted truth-layer records.
  const currentTruthLayerRecords = outputWeeklyState.truthLayerRecords ?? {}
  if (Object.keys(currentTruthLayerRecords).length > 0) {
    const truthLayerTick = applyWeeklyTruthLayerTick(
      currentTruthLayerRecords,
      result.week,
      outputWeeklyState.truthLayerWeeklyProjectionSnapshots
    )
    outputWeeklyState.truthLayerRecords = truthLayerTick.records
    outputWeeklyState.truthLayerWeeklyProjectionSnapshots = truthLayerTick.snapshots
  }

  // SPE-1347 slice 4: lifecycle projection + contradiction accumulation on persisted cover-story records.
  const currentCoverStoryRecords = outputWeeklyState.coverStoryRecords ?? {}
  if (Object.keys(currentCoverStoryRecords).length > 0) {
    const coverStoryTick = applyWeeklyCoverStoryTick(
      currentCoverStoryRecords,
      result.week,
      outputWeeklyState.coverStoryWeeklyProjectionSnapshots,
      {
        contradictionInput: {
          priorIntakeReports,
          nextIntakeReports: outputWeeklyState.informationIntakeReports ?? priorIntakeReports,
          truthLayerRecords: outputWeeklyState.truthLayerRecords,
          ruleDocumentComplianceRecords: outputWeeklyState.ruleDocumentComplianceRecords,
          extranormalEventRecords: outputWeeklyState.extranormalEventRecords,
          cases: outputWeeklyState.cases,
        },
      }
    )
    outputWeeklyState.coverStoryRecords = coverStoryTick.records
    outputWeeklyState.coverStoryWeeklyProjectionSnapshots = coverStoryTick.snapshots
  }

  // SPE-2110 slice 3 / SPE-2497 slice 5: advance readiness-gated pattern-source intake pipeline + surface transitions.
  const priorPatternSourceSeriesRecords = outputWeeklyState.patternSourceSeriesRecords ?? {}
  if (Object.keys(priorPatternSourceSeriesRecords).length > 0) {
    outputWeeklyState.patternSourceSeriesRecords = applyWeeklyPatternSourceSeriesIntakeTick(
      priorPatternSourceSeriesRecords,
      result.week
    )
  }

  const nextPatternSourceSeriesRecords = outputWeeklyState.patternSourceSeriesRecords ?? {}
  if (Object.keys(nextPatternSourceSeriesRecords).length > 0 && result.reports.length > 0) {
    const lastWeeklyReport = result.reports[result.reports.length - 1]
    const patternSourceSeriesTransitionNotes = buildWeeklyPatternSourceSeriesTransitionReportNotes({
      priorRecords: priorPatternSourceSeriesRecords,
      nextRecords: nextPatternSourceSeriesRecords,
      week: result.week,
      sequenceStart: (lastWeeklyReport?.notes?.length ?? 0) + 1,
      baseTimestamp: noteBaseTimestamp,
    })

    if (patternSourceSeriesTransitionNotes.length > 0) {
      const reports = [...result.reports]
      const lastReportIndex = reports.length - 1
      const lastReport = reports[lastReportIndex]
      reports[lastReportIndex] = {
        ...lastReport,
        notes: [...(lastReport.notes ?? []), ...patternSourceSeriesTransitionNotes],
      }
      result.reports = reports
    }
  }

  // SPE-2493 slice 2: modifiable data-pack governance tick (re-validation + needs_revision observation).
  const currentModifiableDataPackRecords = outputWeeklyState.modifiableDataPackRecords ?? {}
  if (Object.keys(currentModifiableDataPackRecords).length > 0) {
    const modifiableDataPackTick = applyWeeklyModifiableDataPackGovernanceTick(
      currentModifiableDataPackRecords,
      result.week
    )
    outputWeeklyState.modifiableDataPackRecords = modifiableDataPackTick.records

    if (modifiableDataPackTick.receipts.length > 0 && result.reports.length > 0) {
      const lastWeeklyReport = result.reports[result.reports.length - 1]
      const modifiableDataPackNotes = buildWeeklyModifiableDataPackGovernanceReportNotes({
        receipts: modifiableDataPackTick.receipts,
        records: modifiableDataPackTick.records,
        week: result.week,
        sequenceStart: (lastWeeklyReport?.notes?.length ?? 0) + 1,
        baseTimestamp: noteBaseTimestamp,
      })

      if (modifiableDataPackNotes.length > 0) {
        const reports = [...result.reports]
        const lastReportIndex = reports.length - 1
        const lastReport = reports[lastReportIndex]
        reports[lastReportIndex] = {
          ...lastReport,
          notes: [...(lastReport.notes ?? []), ...modifiableDataPackNotes],
        }
        result.reports = reports
      }
    }
  }

  // SPE-2500 slice 4: modifiable data-pack publish-queue enqueue tick.
  const postGovernanceModifiableDataPackRecords = outputWeeklyState.modifiableDataPackRecords ?? {}
  if (Object.keys(postGovernanceModifiableDataPackRecords).length > 0) {
    const publishQueueEnqueueTick = applyWeeklyModifiableDataPackPublishQueueEnqueueTick(
      postGovernanceModifiableDataPackRecords,
      outputWeeklyState.publishQueueRecords ?? {},
      result.week
    )
    outputWeeklyState.publishQueueRecords = publishQueueEnqueueTick.records

    if (publishQueueEnqueueTick.receipts.length > 0 && result.reports.length > 0) {
      const lastWeeklyReport = result.reports[result.reports.length - 1]
      const publishQueueEnqueueNotes = buildWeeklyModifiableDataPackPublishQueueEnqueueReportNotes({
        receipts: publishQueueEnqueueTick.receipts,
        records: postGovernanceModifiableDataPackRecords,
        week: result.week,
        sequenceStart: (lastWeeklyReport?.notes?.length ?? 0) + 1,
        baseTimestamp: noteBaseTimestamp,
      })

      if (publishQueueEnqueueNotes.length > 0) {
        const reports = [...result.reports]
        const lastReportIndex = reports.length - 1
        const lastReport = reports[lastReportIndex]
        reports[lastReportIndex] = {
          ...lastReport,
          notes: [...(lastReport.notes ?? []), ...publishQueueEnqueueNotes],
        }
        result.reports = reports
      }
    }
  }

  // SPE-2485 / SPE-2491: publish-queue execution tick (dry-run default; live when configured).
  const currentPublishQueueRecords = outputWeeklyState.publishQueueRecords ?? {}
  if (Object.keys(currentPublishQueueRecords).length > 0) {
    const publishQueueTick = applyWeeklyPublishQueueExecutionTickOrchestrated(
      currentPublishQueueRecords,
      result.week,
      publishQueueOrchestrationDeps
    )
    outputWeeklyState.publishQueueRecords = publishQueueTick.records
    outputWeeklyState.publishQueueExecutionReceipts = mergePublishQueueExecutionReceipts(
      outputWeeklyState.publishQueueExecutionReceipts,
      publishQueueTick.receipts,
      { records: publishQueueTick.records }
    )

    if (publishQueueTick.receipts.length > 0 && result.reports.length > 0) {
      const lastWeeklyReport = result.reports[result.reports.length - 1]
      const publishQueueNotes = buildWeeklyPublishQueueExecutionReportNotes({
        receipts: publishQueueTick.receipts,
        records: publishQueueTick.records,
        week: result.week,
        sequenceStart: (lastWeeklyReport?.notes?.length ?? 0) + 1,
        baseTimestamp: noteBaseTimestamp,
      })

      if (publishQueueNotes.length > 0) {
        const reports = [...result.reports]
        const lastReportIndex = reports.length - 1
        const lastReport = reports[lastReportIndex]
        reports[lastReportIndex] = {
          ...lastReport,
          notes: [...(lastReport.notes ?? []), ...publishQueueNotes],
        }
        result.reports = reports
      }
    }
  }

  // SPE-2122 slice 3: decay registration backlog on persisted population emergence records.
  const currentMassAnomalousPopulationEmergenceRecords =
    outputWeeklyState.massAnomalousPopulationEmergenceRecords ?? {}
  if (Object.keys(currentMassAnomalousPopulationEmergenceRecords).length > 0) {
    outputWeeklyState.massAnomalousPopulationEmergenceRecords =
      applyWeeklyPopulationEmergenceGovernanceTick(
        currentMassAnomalousPopulationEmergenceRecords,
        result.week
      )
  }

  // SPE-2114 slice 3: scheduled reclassification-state transitions on entity welfare records.
  const priorEntityWelfareReclassificationRecords =
    outputWeeklyState.entityWelfareReclassificationRecords ?? {}
  const currentEntityWelfareReclassificationRecords = priorEntityWelfareReclassificationRecords
  if (Object.keys(currentEntityWelfareReclassificationRecords).length > 0) {
    outputWeeklyState.entityWelfareReclassificationRecords =
      applyWeeklyEntityWelfareReclassificationTick(
        currentEntityWelfareReclassificationRecords,
        result.week
      )
  }

  // SPE-2520: authored weekly evidence progression for durable person-status records.
  const priorAffiliationPersonStatusRecords = outputWeeklyState.affiliationPersonStatusRecords ?? {}
  if (Object.keys(priorAffiliationPersonStatusRecords).length > 0) {
    outputWeeklyState.affiliationPersonStatusRecords =
      applyWeeklyAffiliationPersonStatusProgressionTick(
        priorAffiliationPersonStatusRecords,
        result.week
      )
  }

  // SPE-2490 slice 5: surface post-tick entity welfare reclassification transitions in weekly report notes.
  const nextEntityWelfareReclassificationRecords =
    outputWeeklyState.entityWelfareReclassificationRecords ?? {}
  if (
    Object.keys(nextEntityWelfareReclassificationRecords).length > 0 &&
    result.reports.length > 0
  ) {
    const lastWeeklyReport = result.reports[result.reports.length - 1]
    const entityWelfareReclassificationTransitionNotes =
      buildWeeklyEntityWelfareReclassificationTransitionReportNotes({
        priorRecords: priorEntityWelfareReclassificationRecords,
        nextRecords: nextEntityWelfareReclassificationRecords,
        week: result.week,
        sequenceStart: (lastWeeklyReport?.notes?.length ?? 0) + 1,
        baseTimestamp: noteBaseTimestamp,
      })

    if (entityWelfareReclassificationTransitionNotes.length > 0) {
      const reports = [...result.reports]
      const lastReportIndex = reports.length - 1
      const lastReport = reports[lastReportIndex]
      reports[lastReportIndex] = {
        ...lastReport,
        notes: [...(lastReport.notes ?? []), ...entityWelfareReclassificationTransitionNotes],
      }
      result.reports = reports
    }
  }

  // SPE-2520: surface post-tick durable person-status evidence progression in weekly report notes.
  const nextAffiliationPersonStatusRecords = outputWeeklyState.affiliationPersonStatusRecords ?? {}
  if (Object.keys(nextAffiliationPersonStatusRecords).length > 0 && result.reports.length > 0) {
    const lastWeeklyReport = result.reports[result.reports.length - 1]
    const affiliationPersonStatusProgressionNotes =
      buildWeeklyAffiliationPersonStatusProgressionReportNotes({
        priorRecords: priorAffiliationPersonStatusRecords,
        nextRecords: nextAffiliationPersonStatusRecords,
        week: result.week,
        sequenceStart: (lastWeeklyReport?.notes?.length ?? 0) + 1,
        baseTimestamp: noteBaseTimestamp,
      })

    if (affiliationPersonStatusProgressionNotes.length > 0) {
      const reports = [...result.reports]
      const lastReportIndex = reports.length - 1
      const lastReport = reports[lastReportIndex]
      reports[lastReportIndex] = {
        ...lastReport,
        notes: [...(lastReport.notes ?? []), ...affiliationPersonStatusProgressionNotes],
      }
      result.reports = reports
    }
  }

  // SPE-2111 slice 3: disposal compliance, scheduled awareness-band, and occlusion pursuit on visual-trigger hazards.
  const priorVisualTriggerHazardRecords = outputWeeklyState.visualTriggerHazardRecords ?? {}
  const currentVisualTriggerHazardRecords = priorVisualTriggerHazardRecords
  if (Object.keys(currentVisualTriggerHazardRecords).length > 0) {
    outputWeeklyState.visualTriggerHazardRecords = applyWeeklyVisualTriggerHazardTick(
      currentVisualTriggerHazardRecords,
      result.week
    )
  }

  // SPE-2489 slice 5: surface post-tick visual-trigger hazard transitions in weekly report notes.
  const nextVisualTriggerHazardRecords = outputWeeklyState.visualTriggerHazardRecords ?? {}
  if (Object.keys(nextVisualTriggerHazardRecords).length > 0 && result.reports.length > 0) {
    const lastWeeklyReport = result.reports[result.reports.length - 1]
    const visualTriggerHazardTransitionNotes = buildWeeklyVisualTriggerHazardTransitionReportNotes({
      priorRecords: priorVisualTriggerHazardRecords,
      nextRecords: nextVisualTriggerHazardRecords,
      week: result.week,
      sequenceStart: (lastWeeklyReport?.notes?.length ?? 0) + 1,
      baseTimestamp: noteBaseTimestamp,
    })

    if (visualTriggerHazardTransitionNotes.length > 0) {
      const reports = [...result.reports]
      const lastReportIndex = reports.length - 1
      const lastReport = reports[lastReportIndex]
      reports[lastReportIndex] = {
        ...lastReport,
        notes: [...(lastReport.notes ?? []), ...visualTriggerHazardTransitionNotes],
      }
      result.reports = reports
    }
  }

  // SPE-2577 slice 1: elapsed propagation + optional authored platform view/uptime deltas on spe947* maps.
  const priorSpe947Maps = extractSpe947EvaluatorPersistenceMaps(outputWeeklyState)
  const hasSpe947WeeklyMaps =
    Object.keys(priorSpe947Maps.spe947PlatformRecords).length > 0 ||
    Object.keys(priorSpe947Maps.spe947CounterMemeticPlans).length > 0
  if (hasSpe947WeeklyMaps) {
    const nextSpe947Maps = applyWeeklySpe947EvaluatorTick(priorSpe947Maps, result.week)
    outputWeeklyState.spe947PlatformRecords = nextSpe947Maps.spe947PlatformRecords
    outputWeeklyState.spe947CounterMemeticPlans = nextSpe947Maps.spe947CounterMemeticPlans
  }

  // SPE-2624 slice 3: optional authored graph elapsed-week deltas on spe956PropagationGraphRecords.
  const priorSpe956GraphRecords = extractSpe956PropagationGraphRecords(outputWeeklyState)
  if (Object.keys(priorSpe956GraphRecords).length > 0) {
    const nextSpe956GraphRecords = applyWeeklySpe956PropagationGraphTick(
      priorSpe956GraphRecords,
      result.week
    )
    if (nextSpe956GraphRecords !== priorSpe956GraphRecords) {
      outputWeeklyState.spe956PropagationGraphRecords = nextSpe956GraphRecords
    }
  }

  // SPE-2643: optional authored elapsed-week deltas on five SPE-956 participatory channel maps.
  const priorSpe956ChannelMaps = {
    spe956SurvivorInformalRegistryRecords:
      extractSpe956SurvivorInformalRegistryRecords(outputWeeklyState),
    spe956CollectiveMemoryChannelRecords:
      extractSpe956CollectiveMemoryChannelRecords(outputWeeklyState),
    spe956HotlineChannelRecords: extractSpe956HotlineChannelRecords(outputWeeklyState),
    spe956AsyncDiscussionSurfaceRecords:
      extractSpe956AsyncDiscussionSurfaceRecords(outputWeeklyState),
    spe956CommunityAdvisoryBodyRecords:
      extractSpe956CommunityAdvisoryBodyRecords(outputWeeklyState),
  }
  const hasSpe956ChannelRecords =
    Object.keys(priorSpe956ChannelMaps.spe956SurvivorInformalRegistryRecords).length > 0 ||
    Object.keys(priorSpe956ChannelMaps.spe956CollectiveMemoryChannelRecords).length > 0 ||
    Object.keys(priorSpe956ChannelMaps.spe956HotlineChannelRecords).length > 0 ||
    Object.keys(priorSpe956ChannelMaps.spe956AsyncDiscussionSurfaceRecords).length > 0 ||
    Object.keys(priorSpe956ChannelMaps.spe956CommunityAdvisoryBodyRecords).length > 0
  let nextSpe956ChannelMapsForNotes = priorSpe956ChannelMaps
  if (hasSpe956ChannelRecords) {
    const nextSpe956ChannelMaps = applyWeeklySpe956ParticipatoryChannelTick(
      priorSpe956ChannelMaps,
      result.week
    )
    nextSpe956ChannelMapsForNotes = nextSpe956ChannelMaps
    if (nextSpe956ChannelMaps !== priorSpe956ChannelMaps) {
      if (
        nextSpe956ChannelMaps.spe956SurvivorInformalRegistryRecords !==
        priorSpe956ChannelMaps.spe956SurvivorInformalRegistryRecords
      ) {
        outputWeeklyState.spe956SurvivorInformalRegistryRecords =
          nextSpe956ChannelMaps.spe956SurvivorInformalRegistryRecords
      }
      if (
        nextSpe956ChannelMaps.spe956CollectiveMemoryChannelRecords !==
        priorSpe956ChannelMaps.spe956CollectiveMemoryChannelRecords
      ) {
        outputWeeklyState.spe956CollectiveMemoryChannelRecords =
          nextSpe956ChannelMaps.spe956CollectiveMemoryChannelRecords
      }
      if (
        nextSpe956ChannelMaps.spe956HotlineChannelRecords !==
        priorSpe956ChannelMaps.spe956HotlineChannelRecords
      ) {
        outputWeeklyState.spe956HotlineChannelRecords =
          nextSpe956ChannelMaps.spe956HotlineChannelRecords
      }
      if (
        nextSpe956ChannelMaps.spe956AsyncDiscussionSurfaceRecords !==
        priorSpe956ChannelMaps.spe956AsyncDiscussionSurfaceRecords
      ) {
        outputWeeklyState.spe956AsyncDiscussionSurfaceRecords =
          nextSpe956ChannelMaps.spe956AsyncDiscussionSurfaceRecords
      }
      if (
        nextSpe956ChannelMaps.spe956CommunityAdvisoryBodyRecords !==
        priorSpe956ChannelMaps.spe956CommunityAdvisoryBodyRecords
      ) {
        outputWeeklyState.spe956CommunityAdvisoryBodyRecords =
          nextSpe956ChannelMaps.spe956CommunityAdvisoryBodyRecords
      }
    }
  }

  // SPE-2646: surface post-tick participatory channel elapsed-week transitions in weekly report notes.
  if (hasSpe956ChannelRecords && result.reports.length > 0) {
    const lastWeeklyReport = result.reports[result.reports.length - 1]
    const spe956ChannelTransitionNotes = buildWeeklySpe956ParticipatoryChannelTransitionReportNotes(
      {
        priorMaps: priorSpe956ChannelMaps,
        nextMaps: nextSpe956ChannelMapsForNotes,
        week: result.week,
        sequenceStart: (lastWeeklyReport?.notes?.length ?? 0) + 1,
        baseTimestamp: noteBaseTimestamp,
      }
    )

    if (spe956ChannelTransitionNotes.length > 0) {
      const reports = [...result.reports]
      const lastReportIndex = reports.length - 1
      const lastReport = reports[lastReportIndex]
      reports[lastReportIndex] = {
        ...lastReport,
        notes: [...(lastReport.notes ?? []), ...spe956ChannelTransitionNotes],
      }
      result.reports = reports
    }
  }

  // SPE-2615 / SPE-2616 / SPE-2617: week-close media-economy aggregate orchestrate (SPE-2577 pattern peer).
  // Persisted commercialization actors feed the tick; empty actors ⇒ no-op (no invent).
  // Shared economy maps mutate when an authored weekly delta applies (SPE-2617).
  const mediaEconomyWeekClose = applyWeeklySpe947MediaEconomyTick({
    actors: listSpe947MediaEconomyCommercializationActors(
      outputWeeklyState.spe947MediaEconomyCommercializationActors
    ),
    maps: {
      spe947PostCaseMediaCases: outputWeeklyState.spe947PostCaseMediaCases,
      spe947MediaEconomyWeights: outputWeeklyState.spe947MediaEconomyWeights,
      spe947MediaEconomyContinuityBindings: outputWeeklyState.spe947MediaEconomyContinuityBindings,
    },
    week: result.week,
    lastWeeklyTickWeek: outputWeeklyState.spe947MediaEconomyLastWeeklyTickWeek,
  })
  if (mediaEconomyWeekClose.lastWeeklyTickWeek !== undefined) {
    outputWeeklyState.spe947MediaEconomyLastWeeklyTickWeek =
      mediaEconomyWeekClose.lastWeeklyTickWeek
  }
  if (mediaEconomyWeekClose.mapsMutated) {
    outputWeeklyState.spe947MediaEconomyWeights =
      mediaEconomyWeekClose.maps.spe947MediaEconomyWeights ?? {}
    outputWeeklyState.spe947MediaEconomyContinuityBindings =
      mediaEconomyWeekClose.maps.spe947MediaEconomyContinuityBindings ?? {}
  }

  // SPE-2596 slice 1: surface post-tick spe947* plan/platform transitions in weekly report notes.
  const nextSpe947MapsForNotes = extractSpe947EvaluatorPersistenceMaps(outputWeeklyState)
  if (
    (Object.keys(nextSpe947MapsForNotes.spe947PlatformRecords).length > 0 ||
      Object.keys(nextSpe947MapsForNotes.spe947CounterMemeticPlans).length > 0) &&
    result.reports.length > 0
  ) {
    const lastWeeklyReport = result.reports[result.reports.length - 1]
    const spe947TransitionNotes = buildWeeklySpe947EvaluatorTransitionReportNotes({
      priorPlatforms: priorSpe947Maps.spe947PlatformRecords,
      nextPlatforms: nextSpe947MapsForNotes.spe947PlatformRecords,
      priorPlans: priorSpe947Maps.spe947CounterMemeticPlans,
      nextPlans: nextSpe947MapsForNotes.spe947CounterMemeticPlans,
      week: result.week,
      sequenceStart: (lastWeeklyReport?.notes?.length ?? 0) + 1,
      baseTimestamp: noteBaseTimestamp,
    })

    if (spe947TransitionNotes.length > 0) {
      const reports = [...result.reports]
      const lastReportIndex = reports.length - 1
      const lastReport = reports[lastReportIndex]
      reports[lastReportIndex] = {
        ...lastReport,
        notes: [...(lastReport.notes ?? []), ...spe947TransitionNotes],
      }
      result.reports = reports
    }
  }

  // SPE-2116 slice 4: substitution-policy hardening and confidence erosion on naming-hazard descriptors.
  const currentNamingHazardDescriptors = outputWeeklyState.namingHazardDescriptorRecords ?? {}
  if (Object.keys(currentNamingHazardDescriptors).length > 0) {
    outputWeeklyState.namingHazardDescriptorRecords = applyWeeklyNamingHazardDescriptorTick(
      currentNamingHazardDescriptors,
      result.week
    )
  }

  // SPE-854 / SPE-2406 slice 1: surface intake ↔ naming-hazard cross-link labels in weekly report notes.
  const nextIntakeReportsForCrossLink = outputWeeklyState.informationIntakeReports ?? {}
  const nextNamingHazardDescriptorsForCrossLink =
    outputWeeklyState.namingHazardDescriptorRecords ?? {}
  if (
    Object.keys(nextIntakeReportsForCrossLink).length > 0 &&
    Object.keys(nextNamingHazardDescriptorsForCrossLink).length > 0 &&
    result.reports.length > 0
  ) {
    const lastWeeklyReport = result.reports[result.reports.length - 1]
    const crossLinkNotes = buildWeeklyIntakeNamingHazardCrossLinkReportNotes({
      nextReports: nextIntakeReportsForCrossLink,
      nextDescriptors: nextNamingHazardDescriptorsForCrossLink,
      week: result.week,
      sequenceStart: (lastWeeklyReport?.notes?.length ?? 0) + 1,
      baseTimestamp: noteBaseTimestamp,
    })

    if (crossLinkNotes.length > 0) {
      const reports = [...result.reports]
      const lastReportIndex = reports.length - 1
      const lastReport = reports[lastReportIndex]
      reports[lastReportIndex] = {
        ...lastReport,
        notes: [...(lastReport.notes ?? []), ...crossLinkNotes],
      }
      result.reports = reports
    }
  }

  // SPE-854 / SPE-2470 slice 1: surface intake ↔ extranormal event cross-link labels in weekly report notes.
  const nextExtranormalEventsForCrossLink = outputWeeklyState.extranormalEventRecords ?? {}
  if (
    Object.keys(nextIntakeReportsForCrossLink).length > 0 &&
    Object.keys(nextExtranormalEventsForCrossLink).length > 0 &&
    result.reports.length > 0
  ) {
    const lastWeeklyReport = result.reports[result.reports.length - 1]
    const extranormalCrossLinkNotes = buildWeeklyIntakeExtranormalCrossLinkReportNotes({
      nextReports: nextIntakeReportsForCrossLink,
      nextEvents: nextExtranormalEventsForCrossLink,
      week: result.week,
      sequenceStart: (lastWeeklyReport?.notes?.length ?? 0) + 1,
      baseTimestamp: noteBaseTimestamp,
    })

    if (extranormalCrossLinkNotes.length > 0) {
      const reports = [...result.reports]
      const lastReportIndex = reports.length - 1
      const lastReport = reports[lastReportIndex]
      reports[lastReportIndex] = {
        ...lastReport,
        notes: [...(lastReport.notes ?? []), ...extranormalCrossLinkNotes],
      }
      result.reports = reports
    }
  }

  // SPE-854 slice 1: surface intake ↔ minor anomaly item cross-link labels in weekly report notes.
  const nextMinorAnomalyItemsForCrossLink = outputWeeklyState.minorAnomalyItemRecords ?? {}
  if (
    Object.keys(nextIntakeReportsForCrossLink).length > 0 &&
    Object.keys(nextMinorAnomalyItemsForCrossLink).length > 0 &&
    result.reports.length > 0
  ) {
    const lastWeeklyReport = result.reports[result.reports.length - 1]
    const minorAnomalyCrossLinkNotes = buildWeeklyIntakeMinorAnomalyCrossLinkReportNotes({
      nextReports: nextIntakeReportsForCrossLink,
      nextItems: nextMinorAnomalyItemsForCrossLink,
      week: result.week,
      sequenceStart: (lastWeeklyReport?.notes?.length ?? 0) + 1,
      baseTimestamp: noteBaseTimestamp,
    })

    if (minorAnomalyCrossLinkNotes.length > 0) {
      const reports = [...result.reports]
      const lastReportIndex = reports.length - 1
      const lastReport = reports[lastReportIndex]
      reports[lastReportIndex] = {
        ...lastReport,
        notes: [...(lastReport.notes ?? []), ...minorAnomalyCrossLinkNotes],
      }
      result.reports = reports
    }
  }

  // SPE-854 slice 1: surface intake ↔ unexplained location cross-link labels in weekly report notes.
  const nextUnexplainedLocationsForCrossLink = outputWeeklyState.unexplainedLocationRecords ?? {}
  if (
    Object.keys(nextIntakeReportsForCrossLink).length > 0 &&
    Object.keys(nextUnexplainedLocationsForCrossLink).length > 0 &&
    result.reports.length > 0
  ) {
    const lastWeeklyReport = result.reports[result.reports.length - 1]
    const unexplainedLocationCrossLinkNotes =
      buildWeeklyIntakeUnexplainedLocationCrossLinkReportNotes({
        nextReports: nextIntakeReportsForCrossLink,
        nextLocations: nextUnexplainedLocationsForCrossLink,
        week: result.week,
        sequenceStart: (lastWeeklyReport?.notes?.length ?? 0) + 1,
        baseTimestamp: noteBaseTimestamp,
      })

    if (unexplainedLocationCrossLinkNotes.length > 0) {
      const reports = [...result.reports]
      const lastReportIndex = reports.length - 1
      const lastReport = reports[lastReportIndex]
      reports[lastReportIndex] = {
        ...lastReport,
        notes: [...(lastReport.notes ?? []), ...unexplainedLocationCrossLinkNotes],
      }
      result.reports = reports
    }
  }

  // SPE-2702 / SPE-39: distant archive-signature reappearance → cross-jurisdiction coordination packets.
  const nextIntakeReportsForCoordination = outputWeeklyState.informationIntakeReports ?? {}
  if (Object.keys(nextIntakeReportsForCoordination).length > 0 && result.reports.length > 0) {
    const lastWeeklyReport = result.reports[result.reports.length - 1]
    const coordinationNotes = buildWeeklyCrossJurisdictionCoordinationReportNotes({
      reports: nextIntakeReportsForCoordination,
      cases: result.cases,
      week: result.week,
      sequenceStart: (lastWeeklyReport?.notes?.length ?? 0) + 1,
      baseTimestamp: noteBaseTimestamp,
    })

    if (coordinationNotes.length > 0) {
      const reports = [...result.reports]
      const lastReportIndex = reports.length - 1
      const lastReport = reports[lastReportIndex]
      reports[lastReportIndex] = {
        ...lastReport,
        notes: [...(lastReport.notes ?? []), ...coordinationNotes],
      }
      result.reports = reports
    }
  }

  // SPE-2704 / SPE-2706 / SPE-2707 / SPE-2710 / SPE-39: hidden-cell interference → weekly notes.
  // Funding history + research/panic/infra markers key off the closed week (sourceState.week).
  if (result.reports.length > 0) {
    const lastWeeklyReport = result.reports[result.reports.length - 1]
    const closedWeekForInterference = sourceState.week
    // Same pressure inputs as updateAgencyMetrics apply path (pre-append ranking).
    const rivalPressureForNotes = buildRivalPressure(sourceState)
    const appliedTheft = findHiddenCellFundingTheftAmountForWeek(
      result.agency?.fundingState,
      closedWeekForInterference
    )
    const fundingBeforeTheft = result.funding + appliedTheft
    const appliedInfraCompromise = findHiddenCellInfrastructureCompromiseAmountForWeek(
      result.agency,
      closedWeekForInterference
    )
    const maintenanceBeforeCompromise =
      Math.max(0, Math.trunc(result.agency?.maintenanceSpecialistsAvailable ?? 0)) +
      appliedInfraCompromise
    const noteSequenceBase = lastWeeklyReport?.notes?.length ?? 0
    const hiddenCellFundingNotes = buildWeeklyHiddenCellInterferenceReportNotes({
      fundingState: result.agency?.fundingState,
      rivalPressure: rivalPressureForNotes,
      fundingBeforeTheft,
      week: closedWeekForInterference,
      sequenceStart: noteSequenceBase + 1,
      baseTimestamp: noteBaseTimestamp,
    })
    const hiddenCellResearchNotes = buildWeeklyHiddenCellResearchRollbackReportNotes({
      researchState: result.researchState,
      rivalPressure: rivalPressureForNotes,
      week: closedWeekForInterference,
      sequenceStart: noteSequenceBase + hiddenCellFundingNotes.length + 1,
      baseTimestamp: noteBaseTimestamp,
    })
    const hiddenCellPanicNotes = buildWeeklyHiddenCellPanicAmplificationReportNotes({
      gameState: result,
      rivalPressure: rivalPressureForNotes,
      week: closedWeekForInterference,
      sequenceStart:
        noteSequenceBase + hiddenCellFundingNotes.length + hiddenCellResearchNotes.length + 1,
      baseTimestamp: noteBaseTimestamp,
    })
    const hiddenCellInfrastructureNotes = buildWeeklyHiddenCellInfrastructureCompromiseReportNotes({
      agency: result.agency,
      rivalPressure: rivalPressureForNotes,
      maintenanceBeforeCompromise,
      week: closedWeekForInterference,
      sequenceStart:
        noteSequenceBase +
        hiddenCellFundingNotes.length +
        hiddenCellResearchNotes.length +
        hiddenCellPanicNotes.length +
        1,
      baseTimestamp: noteBaseTimestamp,
    })
    const appliedCovertGrowth = findHiddenCellCovertGrowthAmountForWeek(
      result.agency,
      closedWeekForInterference
    )
    const appliedDetectionNarrowing = findHiddenCellDetectionNarrowingAmountForWeek(
      result.agency,
      closedWeekForInterference
    )
    const covertGrowthLevelBefore =
      Math.max(0, Math.trunc(result.agency?.hiddenCellCovertGrowthLevel ?? 0)) - appliedCovertGrowth
    const detectionNarrowingBefore =
      Math.max(0, Math.trunc(result.agency?.hiddenCellDetectionNarrowing ?? 0)) -
      appliedDetectionNarrowing
    const hiddenCellCovertGrowthNotes = buildWeeklyHiddenCellCovertGrowthReportNotes({
      agency: result.agency,
      rivalPressure: rivalPressureForNotes,
      covertGrowthLevelBefore: Math.max(0, covertGrowthLevelBefore),
      detectionNarrowingBefore: Math.max(0, detectionNarrowingBefore),
      week: closedWeekForInterference,
      sequenceStart:
        noteSequenceBase +
        hiddenCellFundingNotes.length +
        hiddenCellResearchNotes.length +
        hiddenCellPanicNotes.length +
        hiddenCellInfrastructureNotes.length +
        1,
      baseTimestamp: noteBaseTimestamp,
    })
    const hiddenCellNotes = [
      ...hiddenCellFundingNotes,
      ...hiddenCellResearchNotes,
      ...hiddenCellPanicNotes,
      ...hiddenCellInfrastructureNotes,
      ...hiddenCellCovertGrowthNotes,
    ]

    if (hiddenCellNotes.length > 0) {
      const reports = [...result.reports]
      const lastReportIndex = reports.length - 1
      const lastReport = reports[lastReportIndex]
      reports[lastReportIndex] = {
        ...lastReport,
        notes: [...(lastReport.notes ?? []), ...hiddenCellNotes],
      }
      result.reports = reports
    }
  }

  // SPE-2718 / SPE-39: status upkeep / public-display costs → weekly note when underfunded.
  if (result.reports.length > 0) {
    const lastWeeklyReport = result.reports[result.reports.length - 1]
    const closedWeekForStatusUpkeep = sourceState.week
    const statusUpkeepNotes = buildWeeklyStatusUpkeepDisplayReportNotes({
      agency: result.agency,
      fundingState: result.agency?.fundingState,
      week: closedWeekForStatusUpkeep,
      sequenceStart: (lastWeeklyReport?.notes?.length ?? 0) + 1,
      baseTimestamp: noteBaseTimestamp,
    })

    if (statusUpkeepNotes.length > 0) {
      const reports = [...result.reports]
      const lastReportIndex = reports.length - 1
      const lastReport = reports[lastReportIndex]
      const nextNotes = [...(lastReport.notes ?? []), ...statusUpkeepNotes]
      reports[lastReportIndex] = {
        ...lastReport,
        notes: nextNotes,
      }
      result.reports = reports

      // Keep intel.report_generated.noteCount aligned with post-emit weekly notes.
      const closedWeek = lastReport.week
      const events = [...result.events]
      for (let i = events.length - 1; i >= 0; i -= 1) {
        const event = events[i]
        if (
          event.type === 'intel.report_generated' &&
          event.payload &&
          typeof event.payload === 'object' &&
          'week' in event.payload &&
          event.payload.week === closedWeek
        ) {
          events[i] = {
            ...event,
            payload: {
              ...event.payload,
              noteCount: nextNotes.length,
            },
          }
          result.events = events
          break
        }
      }
    }
  }

  // SPE-1908 / SPE-2429 slice 2 + SPE-2439 slice 4 + SPE-2440 slice 5: surface coercive protocol ↔ integrated health cross-reconciliation in weekly report notes.
  const nextCoerciveProtocolsForReconciliation =
    outputWeeklyState.coerciveContainedPersonProtocolRecords ?? {}
  const nextIntegratedHealthBundlesForReconciliation =
    outputWeeklyState.containedPersonIntegratedHealthBundles ?? {}
  const nextSurveillanceTuningRecordsForReconciliation =
    outputWeeklyState.surveillanceInterventionTuningRecords ?? {}
  const nextPsychologicalResilienceRecordsForReconciliation =
    outputWeeklyState.psychologicalResilienceRecords ?? {}
  if (
    Object.keys(nextCoerciveProtocolsForReconciliation).length > 0 &&
    Object.keys(nextIntegratedHealthBundlesForReconciliation).length > 0 &&
    result.reports.length > 0
  ) {
    const lastWeeklyReport = result.reports[result.reports.length - 1]
    const reconciliationNotes =
      buildWeeklyCoerciveProtocolIntegratedHealthReconciliationReportNotes({
        nextProtocols: nextCoerciveProtocolsForReconciliation,
        nextBundles: nextIntegratedHealthBundlesForReconciliation,
        nextSurveillanceTuningRecords: nextSurveillanceTuningRecordsForReconciliation,
        nextPsychologicalResilienceRecords: nextPsychologicalResilienceRecordsForReconciliation,
        week: result.week,
        sequenceStart: (lastWeeklyReport?.notes?.length ?? 0) + 1,
        baseTimestamp: noteBaseTimestamp,
      })

    if (reconciliationNotes.length > 0) {
      const reports = [...result.reports]
      const lastReportIndex = reports.length - 1
      const lastReport = reports[lastReportIndex]
      reports[lastReportIndex] = {
        ...lastReport,
        notes: [...(lastReport.notes ?? []), ...reconciliationNotes],
      }
      result.reports = reports
    }
  }

  // SPE-2115 slice 3: cadence-based missed-session streak and channel degradation on therapeutic care records.
  const currentTherapeuticCareRecords =
    outputWeeklyState.containedPersonTherapeuticCareRecords ?? {}
  if (Object.keys(currentTherapeuticCareRecords).length > 0) {
    outputWeeklyState.containedPersonTherapeuticCareRecords = applyWeeklyTherapeuticCareTick(
      currentTherapeuticCareRecords,
      result.week
    )
  }

  // SPE-1882 slice 3/5: deterministic tradeoff and coercion-risk projections on protocol records.
  const currentCoerciveProtocolRecords =
    outputWeeklyState.coerciveContainedPersonProtocolRecords ?? {}
  if (Object.keys(currentCoerciveProtocolRecords).length > 0) {
    const coerciveProtocolTick = applyWeeklyCoerciveProtocolTick(
      currentCoerciveProtocolRecords,
      result.week,
      outputWeeklyState.coerciveContainedPersonProtocolWeeklyProjectionSnapshots
    )
    outputWeeklyState.coerciveContainedPersonProtocolRecords = coerciveProtocolTick.records
    outputWeeklyState.coerciveContainedPersonProtocolWeeklyProjectionSnapshots =
      coerciveProtocolTick.snapshots
  }

  // SPE-848 slice 3: intervention-level and horizon-outcome advance on surveillance tuning records.
  const currentSurveillanceInterventionTuningRecords =
    outputWeeklyState.surveillanceInterventionTuningRecords ?? {}
  if (Object.keys(currentSurveillanceInterventionTuningRecords).length > 0) {
    outputWeeklyState.surveillanceInterventionTuningRecords =
      applyWeeklySurveillanceInterventionTuningTick(
        currentSurveillanceInterventionTuningRecords,
        result.week
      )
  }

  // SPE-1615 slice 3: depletion-band advance on psychological resilience records.
  const currentPsychologicalResilienceRecords =
    outputWeeklyState.psychologicalResilienceRecords ?? {}
  if (Object.keys(currentPsychologicalResilienceRecords).length > 0) {
    outputWeeklyState.psychologicalResilienceRecords =
      applyWeeklyPsychologicalResilienceDepletionTick(
        currentPsychologicalResilienceRecords,
        result.week
      )
  }

  // SPE-1309 slice 4: merge SPE-2108 propagation-resistance tags into linked exposure channels.
  let currentCognitiveHazardExposureRecords = outputWeeklyState.cognitiveHazardExposureRecords ?? {}
  const currentSelfCensoringForCognitiveHazardCompose =
    outputWeeklyState.selfCensoringInformationRecords ?? {}
  if (
    Object.keys(currentCognitiveHazardExposureRecords).length > 0 &&
    Object.keys(currentSelfCensoringForCognitiveHazardCompose).length > 0
  ) {
    currentCognitiveHazardExposureRecords =
      composeSelfCensoringPropagationIntoCognitiveHazardExposureRecords(
        currentCognitiveHazardExposureRecords,
        currentSelfCensoringForCognitiveHazardCompose
      )
    outputWeeklyState.cognitiveHazardExposureRecords = currentCognitiveHazardExposureRecords
  }

  // SPE-1309 slice 3: memory-impairment-band advance on cognitive hazard exposure records.
  if (Object.keys(currentCognitiveHazardExposureRecords).length > 0) {
    outputWeeklyState.cognitiveHazardExposureRecords = applyWeeklyCognitiveHazardExposureTick(
      currentCognitiveHazardExposureRecords,
      result.week
    )
  }

  // SPE-1309 slice 5: surface agent/knowledge/procedure simulation triggers from post-tick projections.
  const priorCognitiveHazardExposureRecords = sourceState.cognitiveHazardExposureRecords ?? {}
  const nextCognitiveHazardExposureRecordsForTriggers =
    outputWeeklyState.cognitiveHazardExposureRecords ?? {}
  if (
    Object.keys(nextCognitiveHazardExposureRecordsForTriggers).length > 0 &&
    result.reports.length > 0
  ) {
    const lastWeeklyReport = result.reports[result.reports.length - 1]
    const cognitiveHazardSimulationTriggerNotes =
      buildWeeklyCognitiveHazardSimulationTriggerReportNotes({
        nextRecords: nextCognitiveHazardExposureRecordsForTriggers,
        priorRecords: priorCognitiveHazardExposureRecords,
        week: result.week,
        sequenceStart: (lastWeeklyReport?.notes?.length ?? 0) + 1,
        baseTimestamp: noteBaseTimestamp,
      })

    if (cognitiveHazardSimulationTriggerNotes.length > 0) {
      const reports = [...result.reports]
      const lastReportIndex = reports.length - 1
      const lastReport = reports[lastReportIndex]
      reports[lastReportIndex] = {
        ...lastReport,
        notes: [...(lastReport.notes ?? []), ...cognitiveHazardSimulationTriggerNotes],
      }
      result.reports = reports
    }
  }

  // SPE-1309 slice 7: agent vitals side-effects from active simulation trigger summaries.
  if (Object.keys(nextCognitiveHazardExposureRecordsForTriggers).length > 0) {
    outputWeeklyState.agents = applyCognitiveHazardSimulationTriggerVitalsToAgents({
      agents: outputWeeklyState.agents ?? sourceState.agents,
      nextRecords: nextCognitiveHazardExposureRecordsForTriggers,
      priorRecords: priorCognitiveHazardExposureRecords,
    })
  }

  // SPE-1888 slice 5 + SPE-1882 slice 13: welfare-debt creation from regimen/custody anchors and compromised-care protocol records.
  const coerciveProcedureExecutionDrafts = resolveCoerciveProcedureExecutionDrafts(
    outputWeeklyState.containedPersonMedicationRegimenRecords,
    outputWeeklyState.containedPersonCustodyStatusRecords,
    result.week,
    outputWeeklyState.coerciveContainedPersonProtocolRecords
  )
  if (coerciveProcedureExecutionDrafts.length > 0) {
    outputWeeklyState.welfareDebtAccountingRecords = applyCoerciveProcedureWelfareDebtCreationTick(
      outputWeeklyState.welfareDebtAccountingRecords ?? {},
      coerciveProcedureExecutionDrafts
    )
  }

  // SPE-1888 slice 3: mitigation-state transitions and severity drift on welfare-debt accounting records.
  const currentWelfareDebtAccountingRecords = outputWeeklyState.welfareDebtAccountingRecords ?? {}
  if (Object.keys(currentWelfareDebtAccountingRecords).length > 0) {
    outputWeeklyState.welfareDebtAccountingRecords = applyWeeklyWelfareDebtAccountingTick(
      currentWelfareDebtAccountingRecords,
      result.week
    )
  }

  // SPE-1888 slice 8: surface welfare-debt cross-link labels in weekly report notes.
  const nextWelfareDebtRecordsForCrossLink = outputWeeklyState.welfareDebtAccountingRecords ?? {}
  const nextBundlesForWelfareDebtCrossLink =
    outputWeeklyState.containedPersonIntegratedHealthBundles ?? {}
  const nextCoerciveProtocolsForWelfareDebtCrossLink =
    outputWeeklyState.coerciveContainedPersonProtocolRecords ?? {}
  const nextFactionEthicsRecordsForCrossLink = outputWeeklyState.factionEthicsRecords ?? {}
  const nextAccountabilityMatrixRecordsForCrossLink =
    outputWeeklyState.accountabilityMatrixRecords ?? {}
  if (
    Object.keys(nextWelfareDebtRecordsForCrossLink).length > 0 &&
    (Object.keys(nextBundlesForWelfareDebtCrossLink).length > 0 ||
      Object.keys(nextCoerciveProtocolsForWelfareDebtCrossLink).length > 0 ||
      Object.keys(nextFactionEthicsRecordsForCrossLink).length > 0 ||
      Object.keys(nextAccountabilityMatrixRecordsForCrossLink).length > 0) &&
    result.reports.length > 0
  ) {
    const lastWeeklyReport = result.reports[result.reports.length - 1]
    const welfareDebtCrossLinkNotes = buildWeeklyWelfareDebtAccountingCrossLinkReportNotes({
      nextRecords: nextWelfareDebtRecordsForCrossLink,
      nextBundles: nextBundlesForWelfareDebtCrossLink,
      nextCoerciveProtocolRecords: nextCoerciveProtocolsForWelfareDebtCrossLink,
      factionEthicsRecords: nextFactionEthicsRecordsForCrossLink,
      accountabilityMatrixRecords: nextAccountabilityMatrixRecordsForCrossLink,
      week: result.week,
      sequenceStart: (lastWeeklyReport?.notes?.length ?? 0) + 1,
      baseTimestamp: noteBaseTimestamp,
    })

    if (welfareDebtCrossLinkNotes.length > 0) {
      const reports = [...result.reports]
      const lastReportIndex = reports.length - 1
      const lastReport = reports[lastReportIndex]
      reports[lastReportIndex] = {
        ...lastReport,
        notes: [...(lastReport.notes ?? []), ...welfareDebtCrossLinkNotes],
      }
      result.reports = reports
    }
  }

  // SPE-2117 slice 3: cadence-due recurrenceCount and lastOccurrenceWeek advance on recurrent catastrophes.
  const currentRecurrentCatastropheRecords = outputWeeklyState.recurrentCatastropheRecords ?? {}
  if (Object.keys(currentRecurrentCatastropheRecords).length > 0) {
    outputWeeklyState.recurrentCatastropheRecords = applyWeeklyRecurrentCatastropheTick(
      currentRecurrentCatastropheRecords,
      result.week
    )
  }

  // SPE-868 slice 4/7: retrospective creation for recurrence closeout refs and qualifying incidents.
  const currentPostIncidentReviewRecords = outputWeeklyState.postIncidentReviewRecords ?? {}
  const currentPostIncidentReviewRecommendationRecords =
    outputWeeklyState.postIncidentReviewRecommendationRecords ?? {}
  const currentPostIncidentReviewRecommendationActionRecords =
    outputWeeklyState.postIncidentReviewRecommendationActionRecords ?? {}
  const recurrentCatastrophesForReviewCreation = outputWeeklyState.recurrentCatastropheRecords ?? {}
  const qualifyingIncidentReviewDrafts = resolveQualifyingIncidentReviewDraftsFromEventDrafts(
    context.eventDrafts,
    sourceState.cases,
    result.week
  )
  if (
    Object.keys(recurrentCatastrophesForReviewCreation).length > 0 ||
    qualifyingIncidentReviewDrafts.length > 0
  ) {
    outputWeeklyState.postIncidentReviewRecords = applyWeeklyPostIncidentReviewCreationTick(
      currentPostIncidentReviewRecords,
      recurrentCatastrophesForReviewCreation,
      result.week,
      qualifyingIncidentReviewDrafts
    )
    outputWeeklyState.postIncidentReviewRecords =
      applyWeeklyPostIncidentReviewCloseoutRewardBranchTick(
        currentPostIncidentReviewRecords,
        outputWeeklyState.postIncidentReviewRecords
      )
    outputWeeklyState.postIncidentReviewRecords = applyWeeklyPostIncidentReviewFollowOnArtifactTick(
      currentPostIncidentReviewRecords,
      outputWeeklyState.postIncidentReviewRecords
    )
    outputWeeklyState.postIncidentReviewRecommendationRecords =
      applyWeeklyPostIncidentReviewFollowOnRecommendationRegistryTick(
        currentPostIncidentReviewRecommendationRecords,
        currentPostIncidentReviewRecords,
        outputWeeklyState.postIncidentReviewRecords
      )
    outputWeeklyState.postIncidentReviewRecommendationActionRecords =
      applyWeeklyPostIncidentReviewFollowOnRecommendationActionTick(
        outputWeeklyState,
        currentPostIncidentReviewRecommendationActionRecords,
        currentPostIncidentReviewRecommendationRecords,
        outputWeeklyState.postIncidentReviewRecommendationRecords
      )

    const stateAfterFollowOnTrainingEnqueue =
      applyWeeklyPostIncidentReviewFollowOnTrainingEnqueueTick(
        outputWeeklyState,
        currentPostIncidentReviewRecords,
        outputWeeklyState.postIncidentReviewRecords
      )
    outputWeeklyState.trainingQueue = stateAfterFollowOnTrainingEnqueue.trainingQueue
    outputWeeklyState.agents = stateAfterFollowOnTrainingEnqueue.agents
    outputWeeklyState.funding = stateAfterFollowOnTrainingEnqueue.funding
    outputWeeklyState.events = stateAfterFollowOnTrainingEnqueue.events

    const stateAfterCloseoutRewardBranchPayout =
      applyWeeklyPostIncidentReviewCloseoutRewardBranchPayoutTick(
        stateAfterFollowOnTrainingEnqueue,
        currentPostIncidentReviewRecords,
        outputWeeklyState.postIncidentReviewRecords,
        result.week
      )
    outputWeeklyState.funding = stateAfterCloseoutRewardBranchPayout.funding
    if (stateAfterCloseoutRewardBranchPayout.agency) {
      outputWeeklyState.agency = stateAfterCloseoutRewardBranchPayout.agency
    }

    // SPE-868 slice 11: project follow-on artifact narratives into weekly report notes.
    const lastWeeklyReportForFollowOn = result.reports[result.reports.length - 1]
    const followOnReportNotes = buildWeeklyPostIncidentReviewFollowOnReportNotes({
      priorReviews: currentPostIncidentReviewRecords,
      nextReviews: outputWeeklyState.postIncidentReviewRecords,
      week: result.week,
      sequenceStart: (lastWeeklyReportForFollowOn?.notes?.length ?? 0) + 1,
      baseTimestamp: noteBaseTimestamp,
    })
    if (followOnReportNotes.length > 0 && result.reports.length > 0) {
      const reports = [...result.reports]
      const lastReportIndex = reports.length - 1
      const lastReport = reports[lastReportIndex]
      reports[lastReportIndex] = {
        ...lastReport,
        notes: [...(lastReport.notes ?? []), ...followOnReportNotes],
      }
      result.reports = reports
    }

    // SPE-868 slice 30: project closeout reward payout lines into weekly report notes.
    const lastWeeklyReportForPayout = result.reports[result.reports.length - 1]
    const payoutReportNotes = buildWeeklyPostIncidentReviewCloseoutRewardPayoutReportNotes({
      priorReviews: currentPostIncidentReviewRecords,
      nextReviews: outputWeeklyState.postIncidentReviewRecords,
      nextFundingState: stateAfterCloseoutRewardBranchPayout.agency?.fundingState,
      week: result.week,
      sequenceStart:
        (lastWeeklyReportForPayout?.notes?.length ?? 0) + followOnReportNotes.length + 1,
      baseTimestamp: noteBaseTimestamp,
    })
    if (payoutReportNotes.length > 0 && result.reports.length > 0) {
      const reports = [...result.reports]
      const lastReportIndex = reports.length - 1
      const lastReport = reports[lastReportIndex]
      reports[lastReportIndex] = {
        ...lastReport,
        notes: [...(lastReport.notes ?? []), ...payoutReportNotes],
      }
      result.reports = reports
    }
  }

  // SPE-2123 slice 3: compliance-decay band state transitions on rule-document compliance records.
  const priorRuleDocumentComplianceRecords = outputWeeklyState.ruleDocumentComplianceRecords ?? {}
  if (Object.keys(priorRuleDocumentComplianceRecords).length > 0) {
    outputWeeklyState.ruleDocumentComplianceRecords = applyWeeklyRuleDocumentComplianceTick(
      priorRuleDocumentComplianceRecords,
      result.week
    )
  }

  // SPE-1310 slice 3–4: apply case lifecycle transitions from weekly intake/registry/compliance sources.
  const priorCasesForLifecycle = outputWeeklyState.cases ?? {}
  if (Object.keys(priorCasesForLifecycle).length > 0) {
    const lifecycleTick = applyWeeklyCaseLifecycleTick(priorCasesForLifecycle, {
      week: result.week,
      priorIntakeReports,
      nextIntakeReports: outputWeeklyState.informationIntakeReports ?? priorIntakeReports,
      extranormalEventRecords: outputWeeklyState.extranormalEventRecords,
      priorRuleDocumentComplianceRecords,
      nextRuleDocumentComplianceRecords: outputWeeklyState.ruleDocumentComplianceRecords,
      priorRecurrentCatastropheRecords: currentRecurrentCatastropheRecords,
      nextRecurrentCatastropheRecords: outputWeeklyState.recurrentCatastropheRecords,
    })
    if (lifecycleTick.changed) {
      outputWeeklyState.cases = lifecycleTick.cases
    }
  }

  // SPE-1889 slice 5: wire therapeutic-care records into integrated health bundles.
  const therapeuticCareRecordsForBundleCompose =
    outputWeeklyState.containedPersonTherapeuticCareRecords ?? {}
  const medicationRegimenRecordsForBundleCompose =
    outputWeeklyState.containedPersonMedicationRegimenRecords ?? {}
  const custodyStatusRecordsForBundleCompose =
    outputWeeklyState.containedPersonCustodyStatusRecords ?? {}
  const welfareDebtAccountingRecordsForBundleCompose =
    outputWeeklyState.welfareDebtAccountingRecords ?? {}
  let currentIntegratedHealthBundles =
    outputWeeklyState.containedPersonIntegratedHealthBundles ?? {}
  const hasTherapeuticCareRecords = Object.keys(therapeuticCareRecordsForBundleCompose).length > 0
  const hasMedicationRegimenRecords =
    Object.keys(medicationRegimenRecordsForBundleCompose).length > 0
  const hasCustodyStatusRecords = Object.keys(custodyStatusRecordsForBundleCompose).length > 0
  const hasWelfareDebtAccountingRecords =
    Object.keys(welfareDebtAccountingRecordsForBundleCompose).length > 0
  const hasIntegratedHealthBundles = Object.keys(currentIntegratedHealthBundles).length > 0
  if (
    hasTherapeuticCareRecords ||
    hasMedicationRegimenRecords ||
    hasCustodyStatusRecords ||
    hasWelfareDebtAccountingRecords ||
    hasIntegratedHealthBundles
  ) {
    if (hasTherapeuticCareRecords || hasIntegratedHealthBundles) {
      const derivedTherapeuticCareBundleFragments = deriveTherapeuticCareBundleFragmentsFromRecords(
        therapeuticCareRecordsForBundleCompose
      )
      currentIntegratedHealthBundles = composeTherapeuticCareIntoIntegratedHealthBundles(
        currentIntegratedHealthBundles,
        derivedTherapeuticCareBundleFragments
      )
    }

    if (hasMedicationRegimenRecords || hasIntegratedHealthBundles) {
      const derivedMedicationRegimenBundleFragments =
        deriveMedicationRegimenBundleFragmentsFromRecords(medicationRegimenRecordsForBundleCompose)
      currentIntegratedHealthBundles = composeMedicationRegimenIntoIntegratedHealthBundles(
        currentIntegratedHealthBundles,
        derivedMedicationRegimenBundleFragments
      )
    }

    if (hasCustodyStatusRecords || hasIntegratedHealthBundles) {
      const derivedCustodyStatusBundleFragments = deriveCustodyStatusBundleFragmentsFromRecords(
        custodyStatusRecordsForBundleCompose
      )
      currentIntegratedHealthBundles = composeCustodyStatusIntoIntegratedHealthBundles(
        currentIntegratedHealthBundles,
        derivedCustodyStatusBundleFragments
      )
    }

    if (hasWelfareDebtAccountingRecords || hasIntegratedHealthBundles) {
      const derivedWelfareDebtBundleFragments = deriveWelfareDebtBundleFragmentsFromRecords(
        welfareDebtAccountingRecordsForBundleCompose
      )
      currentIntegratedHealthBundles = composeWelfareDebtIntoIntegratedHealthBundles(
        currentIntegratedHealthBundles,
        derivedWelfareDebtBundleFragments
      )
    }

    outputWeeklyState.containedPersonIntegratedHealthBundles = currentIntegratedHealthBundles
  }

  // SPE-2122 slice 5: wire population-emergence-derived normalization inputs into disclosure records.
  const currentDisclosureRecordsForCompose = outputWeeklyState.publicDisclosureRecords ?? {}
  if (Object.keys(currentDisclosureRecordsForCompose).length > 0) {
    const derivedPopulationEmergenceNormalizationInputs =
      deriveNormalizationInputsFromPopulationEmergenceRecords(
        outputWeeklyState.massAnomalousPopulationEmergenceRecords,
        { week: result.week }
      )

    outputWeeklyState.publicDisclosureRecords =
      composePopulationEmergenceNormalizationIntoDisclosureRecords(
        currentDisclosureRecordsForCompose,
        derivedPopulationEmergenceNormalizationInputs
      )
  }

  // SPE-861 slice 2: surface post-tick public-disclosure trust outcomes in weekly report notes.
  const nextPublicDisclosureRecordsForTrustOutcome = outputWeeklyState.publicDisclosureRecords ?? {}
  if (
    Object.keys(nextPublicDisclosureRecordsForTrustOutcome).length > 0 &&
    result.reports.length > 0
  ) {
    const lastWeeklyReport = result.reports[result.reports.length - 1]
    const postExposureTrustDelta = buildRivalPressure(result).postExposureTrustDelta
    const trustOutcomeNotes = buildWeeklyPublicDisclosureTrustOutcomeReportNotes({
      nextRecords: nextPublicDisclosureRecordsForTrustOutcome,
      postureChoices: inputWeeklyState.publicDisclosurePostureChoices,
      postExposureTrustDelta,
      week: result.week,
      sequenceStart: (lastWeeklyReport?.notes?.length ?? 0) + 1,
      baseTimestamp: noteBaseTimestamp,
    })

    let appendedDisclosureNotes = trustOutcomeNotes

    const segmentedTrustNotes = buildWeeklyPublicDisclosureSegmentedTrustOutcomeReportNotes({
      nextRecords: nextPublicDisclosureRecordsForTrustOutcome,
      postureChoices: inputWeeklyState.publicDisclosurePostureChoices,
      postExposureTrustDelta,
      week: result.week,
      sequenceStart: (lastWeeklyReport?.notes?.length ?? 0) + appendedDisclosureNotes.length + 1,
      baseTimestamp: noteBaseTimestamp,
    })

    appendedDisclosureNotes = [...appendedDisclosureNotes, ...segmentedTrustNotes]

    if (appendedDisclosureNotes.length > 0) {
      const reports = [...result.reports]
      const lastReportIndex = reports.length - 1
      const lastReport = reports[lastReportIndex]
      reports[lastReportIndex] = {
        ...lastReport,
        notes: [...(lastReport.notes ?? []), ...appendedDisclosureNotes],
      }
      result.reports = reports
    }
  }

  // SPE-1265: Decay rumor packets each week; drop packets below the 0.05 signal threshold.
  const decayedRumorPackets = decayRumorPackets(inputWeeklyState.rumorPackets ?? [], result.week)
  if (decayedRumorPackets.length > 0) {
    outputWeeklyState.rumorPackets = decayedRumorPackets
  } else if ('rumorPackets' in outputWeeklyState) {
    delete resultWithUnknownFields.rumorPackets
  }

  // SPE-1266: Decay credit packets each week; drop packets below the 0.05 signal threshold.
  const decayedCreditPackets = decayCreditPackets(inputWeeklyState.creditPackets ?? [], result.week)
  if (decayedCreditPackets.length > 0) {
    outputWeeklyState.creditPackets = decayedCreditPackets
  } else if ('creditPackets' in outputWeeklyState) {
    delete resultWithUnknownFields.creditPackets
  }

  // SPE-1267: Decay access packets each week; drop packets below the 0.05 signal threshold.
  const decayedAccessPackets = decayAccessPackets(inputWeeklyState.accessPackets ?? [], result.week)
  if (decayedAccessPackets.length > 0) {
    outputWeeklyState.accessPackets = decayedAccessPackets
  } else if ('accessPackets' in outputWeeklyState) {
    delete resultWithUnknownFields.accessPackets
  }

  // SPE-95: Patch output state for test assertions
  if (coordinationFrictionActive) {
    if (result.agency) {
      result.agency.coordinationFrictionActive = true
      result.agency.coordinationFrictionReason = coordinationFrictionReason
    }
    result.coordinationFrictionActive = true
    result.coordinationFrictionReason = coordinationFrictionReason
  } else {
    if (result.agency) {
      result.agency.coordinationFrictionActive = false
      result.agency.coordinationFrictionReason = undefined
    }
    result.coordinationFrictionActive = false
    result.coordinationFrictionReason = undefined
  }
  // SPE-3119: reconcile after all post-finalize note producers, not only when
  // an unrelated status-upkeep hook happens to append a note.
  if (facilityMaintenance.state !== undefined || facilityMaintenance.burden !== undefined) {
    const report = result.reports.at(-1)
    if (report) {
      result.events = result.events.map((event) =>
        event.type === 'intel.report_generated' && event.payload.week === report.week
          ? { ...event, payload: { ...event.payload, noteCount: report.notes.length } }
          : event
      )
    }
  }
  return advanceSupplierHaulingShifts(state, result)
}
