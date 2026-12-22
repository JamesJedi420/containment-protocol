import type { CampaignCommandIdentityState } from './campaignCommandIdentity'
import type { OperationNoticeStates } from './operationNoticeState'
import type { ProtectedRemoteWorkStation } from './protectedRemoteWorkLab'
import type { CustomDifficultyOverrides, DifficultyProfileId } from './difficultyProfileResolver'
import type { IsolatedScenarioRunState } from './isolatedScenarioRunner'
import type { ScenarioDefinitionBinding } from './scenarioDefinitionResolver'
import type { SharedUniverseCanonReleaseBinding } from './sharedUniverseCanonReleaseBinding'
import type { ContainmentRequirementRegistry } from './containmentRequirementFulfillment'
import type { MaintenanceConversionLedger } from './facilityMaintenanceConversion'
import type { StaffTimeLedger } from './staffTimeAllocation'
import type { FacilityMaintenanceState } from './facilityMaintenanceWeekClose'
import type { FacilityMaintenanceRecoveryResources } from './facilityMaintenanceRecovery'
import type {
  RivalExpeditionClueRegistry,
  RivalExpeditionProgressRegistry,
} from './rivalExpeditionProgress'
import type { HistoricalRouteReplayRegistry } from './historicalRouteReplay'
import type { HistoricalRouteReplayActivationCandidateList } from './historicalRouteReplayActivation'
import type {
  HistoricalRouteMemoryGraph,
  HistoricalRouteMemoryGraphRegistry,
} from './historicalRouteMemory'
import type {
  DepartmentWorkshopCompletionOutcomeRegistry,
  DepartmentWorkshopSnapshotRegistry,
  DepartmentWorkshopWorkOrderRegistry,
} from './departmentWorkshopQueue'
import type { DepartmentWorkshopUnsafeSecondaryIncidentRegistry } from './departmentWorkshopUnsafeIncident'
import type {
  CaseScopedPrerequisiteProcessingOrderRegistry,
  CaseScopedPrerequisiteProcessingReservationRegistry,
  CaseScopedPrerequisiteProcessingTerminalSignalRegistry,
  CaseScopedWorkshopFinalizationHandoff,
  CaseScopedWorkshopFinalizationRequest,
} from './prerequisiteProcessingOrders'
import type { EquipmentGradeId, EquipmentGradeVisibility } from './equipmentGrade'
import type { EquipmentGradeFabricationExplanationCode } from './equipmentGradeFabrication'
import type {
  EquipmentGradeRecoveryExplanationCode,
  EquipmentRecoveryCondition,
  EquipmentRecoveryPathId,
} from './equipmentGradeRecovery'
import type { EquipmentAutoScrapPolicy } from './equipmentAutoScrap'
import type { EquipmentInstanceRegistry } from './equipmentInstance'
import type { ContainmentBarrierIntegrityRegistry } from './containmentBarrierIntegrity'
import type { FacilityStockpile } from './facilityStockpile'
import type { DepartmentLocalStaging } from './departmentLocalStaging'
import type { SpecialistOperatorSlot } from './specialistLaborRegistry'
import type { FacilityLayoutSnapshot } from './facilityLayoutStrategy'
import type { FacilityStockPlacement } from './facilityStockAccess'
import type { FacilityStockCondition } from './facilityStockSpoilage'
import type { FacilityEmergencyCaches } from './facilityEmergencyCache'
import type { FacilityStockOverflow } from './facilityStockOverflow'
import type { FacilityStockPreparedness } from './facilityStockPreparedness'
import type { FacilityProtectionGoods } from './facilityProtectionGoods'
import type { FacilityRestrictedObjectRelease } from './facilityRestrictedObjectRelease'
import type { FacilityRestrictedAssetCheckouts } from './restrictedAssetFieldCheckout'
import type { FacilityOutboundScreenHolds } from './containmentZoneOutboundScreening'
import type { FacilitySecureContainedSubjectTransfers } from './secureContainedSubjectTransfer'
import type { FacilityAuthorizedContainedSubjectExcursions } from './authorizedContainedSubjectExcursion'
import type { FacilityBreachOriginRecoveries } from './breachOriginRecovery'
import type { FacilityProtectedRemoteWorkCells } from './protectedRemoteWorkCell'
import type { FacilityOperationalPlanExecutions } from './operationalPlanExecution'
import type { FacilitySecuredNodes } from './facilitySecuredNodes'
import type { FacilityStockQuarantine } from './facilityStockQuarantine'
import type { FacilityHaulingLabor } from './facilityHaulingLabor'
import type { FacilityWarehouseLots } from './facilityWarehouseLots'
import type { FacilityTypedOverflowLoss } from './facilityTypedOverflowLoss'
import type { FacilityInventoryMismatch } from './facilityInventoryMismatch'
import type { FacilityStorageCapacity } from './facilityStorageCapacity'
import type { VolatileActionHoldRecords } from './volatileActionHoldRecords'

// --- Legacy enums/types for stabilityLayer compat ---
export type DeploymentHardBlockerCode =
  | 'missing-coverage'
  | 'missing-certification'
  | 'invalid-loadout-gate'
  | 'site-clearance-required'
  | 'dual-loyalty-restricted'
  | 'protected-status-restricted'
  | 'revocation-restricted'
  | 'team-state-incompatible'
  | 'training-blocked'
  | 'recovery-required'
  | 'routing-state-blocked'
  | 'capacity-locked'

export type DeploymentSoftRiskCode =
  | 'low-cohesion-band'
  | 'high-fatigue-burden'
  | 'weakest-link-risk'
  | 'strategic-mismatch'
  | 'budget-pressure'
  | 'attrition-pressure'
  | 'intel-uncertainty'

export type DeploymentReadinessCategory =
  'mission_ready' | 'conditional' | 'hard_blocked' | 'temporarily_blocked' | 'recovery_required'

export type MissionCategory =
  | 'containment_breach'
  | 'investigation_lead'
  | 'civilian_infrastructure_incident'
  | 'faction_hostile_activity'
  | 'strategic_opportunity'

export type MissionPriorityBand = 'critical' | 'high' | 'normal' | 'low'

export type MissionRoutingBlockerCode =
  | 'missing-coverage'
  | 'training-blocked'
  | 'missing-certification'
  | 'invalid-loadout-gate'
  | 'authority-mission-access-restricted'
  | 'site-clearance-required'
  | 'dual-loyalty-restricted'
  | 'protected-status-restricted'
  | 'revocation-restricted'
  | 'fatigue-over-threshold'
  | 'team-state-incompatible'
  | 'recovery-required'
  | 'routing-state-blocked'
  | 'capacity-locked'
  | 'no-valid-team'
  | 'no-eligible-teams'

export type MissionRoutingStateKind = 'queued' | 'shortlisted' | 'assigned' | 'deferred' | 'blocked'

/** SPE-16 slice 5: player weekly triage intent on the cases board (distinct from team assignment). */
export type MissionTriageDisposition = 'route' | 'defer' | 'ignore'

export interface MissionTimeCostSummary {
  missionId: string
  plannedStartWeek: number
  expectedTravelWeeks: number
  expectedSetupWeeks: number
  expectedResolutionWeeks: number
  expectedRecoveryWeeks: number
  expectedTotalWeeks: number
  timeCostReasonCodes: string[]
}

export interface MissionRejectedTeamRecord {
  teamId: string
  reasonCode: string
}

export interface MissionRoutingRecord {
  missionId: string
  templateId: string
  category: MissionCategory
  kind: CaseKind
  status: CaseStatus
  generatedWeek: number
  deadlineRemaining: number
  durationWeeks: number
  weeksRemaining?: number
  stage: number
  difficulty: StatBlock
  weights: WeightBlock
  requiredRoles?: TeamCoverageRole[]
  requiredTags: string[]
  preferredTags: string[]
  assignedTeamIds: string[]
  intakeSource: MissionIntakeSource
  priority: MissionPriorityBand
  priorityReasonCodes: string[]
  triageScore: number
  routingState: MissionRoutingStateKind
  routingBlockers: MissionRoutingBlockerCode[]
  timeCostSummary?: MissionTimeCostSummary
  lastTriageWeek?: number
  lastRoutedWeek?: number
  lastCandidateTeamIds: string[]
  lastRejectedTeamIds: MissionRejectedTeamRecord[]
  playerDisposition?: MissionTriageDisposition
  playerDispositionWeek?: number
  triageIgnored?: boolean
  id?: string
  state?: MissionRoutingStateKind
  blockers?: MissionRoutingBlockerCode[]
}

export interface MissionRoutingState {
  orderedMissionIds: string[]
  missions: Record<string, MissionRoutingRecord>
  nextGeneratedSequence: number
}

export type MissionIntakeSource =
  'scripted' | 'escalation' | 'pressure' | 'faction' | 'contract' | 'tutorial'

export interface TeamDeploymentReadinessState {
  teamId: string
  readinessCategory: DeploymentReadinessCategory
  readinessScore: number
  hardBlockers: DeploymentHardBlockerCode[]
  softRisks: DeploymentSoftRiskCode[]
  nicheSummary?: TeamNicheSummary
  intelPenalty?: number
  /** SPE-1701: summed bounded carry-in readiness adjustment (first in-contract week only). */
  deploymentCarryInReadinessDelta?: number
  /** SPE-1701: carry-in reason codes contributing to the team delta. */
  deploymentCarryInCodes?: string[]
  coverageCompleteness: {
    required: string[]
    covered: string[]
    missing: string[]
  }
  cohesionBand: string
  minimumMemberReadiness: number
  averageFatigue: number
  estimatedDeployWeeks: number
  estimatedRecoveryWeeks: number
  computedWeek: number
}

export type AgentAvailabilityState = 'idle' | 'assigned' | 'training' | 'recovering' | 'unavailable'

export interface AgentDeploymentReadinessSnapshot {
  agentId: string
  deployable: boolean
  availabilityState: AgentAvailabilityState
  fatigue: number
  loadoutReadiness: string
  certificationReadiness: string
  trainingLockReason?: string
}

export interface DeploymentEligibilityResult {
  eligible: boolean
  hardBlockers: DeploymentHardBlockerCode[]
  softRisks: DeploymentSoftRiskCode[]
  intelPenalty: number
  timeCostSummary: MissionTimeCostSummary
  weakestLinkContributors: string[]
  explanationNotes: string[]
  agentSnapshots?: AgentDeploymentReadinessSnapshot[]
  readinessState?: TeamDeploymentReadinessState
}
// --- Sim/advanceWeek compatibility types ---
export type ResolutionOutcomeWithDetails = ResolutionOutcome & {
  rewards?: IncidentToCampaignPacket['rewards']
  falloutTags?: IncidentToCampaignPacket['falloutTags']
  powerImpact?: PowerImpactSummary
  injuries?: IncidentToCampaignPacket['injuries']
}

export interface WeeklyCaseResolutionStrategy {
  assignedAgents: NonNullable<GameState['agents'][string]>[]
  assignedAgentLeaderBonuses: Record<string, LeaderBonus>
  activeTeamStressModifiers: Record<string, number>
  outcome: ResolutionOutcomeWithDetails
  campaignToIncident?: unknown
  incidentToCampaign?: unknown
}
// Add missing types for sim/advanceWeek compatibility
export type KnowledgeTier = 'unknown' | 'fragmented' | 'partial' | 'confirmed'
// SPE-64: Explicit cross-scale handoff contracts

/**
 * Explicit contract for campaign → incident/operation handoff.
 * Contains only the bounded, deterministic state needed for incident resolution.
 */
export interface CampaignToIncidentPacket {
  campaignId: string
  week: number
  caseId: string
  caseTitle: string
  teamId: string
  teamSnapshot: Team // snapshot of team at handoff
  campaignDirectives: string[] // e.g., directive tags or ids
  knowledgeState: KnowledgeState
  // Add other minimal, explicit fields as needed
}

/**
 * Explicit contract for incident/operation → campaign fallout/result handoff.
 * Contains only the bounded, deterministic effects to apply to campaign state.
 */
export interface IncidentToCampaignPacket {
  caseId: string
  teamId: string
  outcome: string // e.g., 'success', 'partial', 'fail', etc.
  rewards: unknown // Use MissionRewardBreakdown or similar if available
  falloutTags?: string[] // Optional: tags for modular fallout handling
  performanceSummary?: PerformanceMetricSummary
  powerImpact?: PowerImpactSummary
  injuries?: unknown // Use MissionInjuryRecord[] or similar if available
  // Add other minimal, explicit fields as needed
}

// Canonical legitimacy/access state for bounded gating (SPE-53 legitimacy pass)
export interface LegitimacyState {
  /** Institutional authorization posture. Existing values remain stable for persisted campaigns. */
  sanctionLevel: 'sanctioned' | 'covert' | 'tolerated' | 'unsanctioned'
  /** Operational exposure posture, distinct from institutional authorization (SPE-2719). */
  operationalCoverLevel?: 'open' | 'deniable' | 'compromised'
  accessReason?: string
  falloutRisk?: 'none' | 'risk' | 'costly'
}

// src/domain/models.ts
import type { OperationEvent } from './events/types'
import type { HubState } from './hub/hubState'
import type { PartyCardState } from './partyCards/models'
import type { WeakestLinkMissionResolutionResult } from './weakestLinkResolution'
import type {
  Agent,
  AgentPowerImpact,
  AgentPerformanceOutput,
  FatigueBand,
  MarketPressure,
  PerformanceMetricSummary,
  ProtocolGlobalModifiers,
  ProtocolScope,
  ProtocolTier,
  ProtocolType,
} from './agent/models'
import type { BeliefTrackState } from './beliefTracks'
import type { KnowledgeState, KnowledgeStateMap } from './knowledge'
import type { InformationIntakeReportRecord } from './informationIntakeReport'
import type { ExtranormalEventRecord } from './extranormalEventRegistry'
import type { UnexplainedLocationRecord } from './unexplainedLocationRegistry'
import type { MinorAnomalyRecord } from './minorAnomalyItemRegistry'
import type { NamingHazardDescriptorRecord } from './namingHazardDescriptorRegistry'
import type { RecurrentCatastropheRecord } from './recurrentCatastropheAmeliorationRegistry'
import type { PostIncidentReviewRecord } from './postIncidentReviewRegistry'
import type { PostIncidentReviewRecommendationActionRecord } from './postIncidentReviewRecommendationActionRegistry'
import type { PostIncidentReviewRecommendationRecord } from './postIncidentReviewRecommendationRegistry'
import type { RuleDocumentComplianceRecord } from './ruleDocumentComplianceContainmentRegistry'
import type { SelfCensoringInformationRecord } from './selfCensoringInformationRegistry'
import type { PublicDisclosureRecord } from './publicDisclosureStateRegistry'
import type { PublicDisclosurePostureChoicesMap } from './publicDisclosurePostureChoice'
import type {
  TruthLayerRecord,
  TruthLayerWeeklyProjectionSnapshot,
} from './truthLayerRecordRegistry'
import type {
  CoverStoryRecord,
  CoverStoryWeeklyProjectionSnapshot,
} from './coverStoryLifecycleRegistry'
import type { PatternSourceSeriesRecord } from './patternSourceSeriesRegistry'
import type { PopulationEmergenceRecord } from './massAnomalousPopulationEmergenceRegistry'
import type { AffiliationPersonStatusRecord } from './affiliationPersonStatusRecords'
import type { AffiliationFileWorkQueueActionRecord } from './affiliationFileWorkQueueActionRecords'
import type { AffiliationFileWorkQueueEvidenceResolutionRecord } from './affiliationFileWorkQueueEvidenceResolutionRecords'
import type { AffiliationFileWorkQueueRepairActionRecord } from './affiliationFileWorkQueueRepairActionRecords'
import type { AffiliationFileWorkQueueReleaseActionRecord } from './affiliationFileWorkQueueReleaseActionRecords'
import type { AffiliationFileWorkQueueReleaseOutcomeRecord } from './affiliationFileWorkQueueReleaseOutcomeRecords'
import type { AffiliationFileWorkQueueReleaseFulfillmentRecord } from './affiliationFileWorkQueueReleaseFulfillmentRecords'
import type { AffiliationFileWorkQueueReleasePackageRecord } from './affiliationFileWorkQueueReleasePackageRecords'
import type { AffiliationFileWorkQueueFileReleaseDeliveryRecord } from './affiliationFileWorkQueueFileReleaseDeliveryRecords'
import type { AffiliationFileWorkQueueNonMissionEnforcementRecord } from './affiliationFileWorkQueueNonMissionEnforcementRecords'
import type { AffiliationFileWorkQueueEvidenceRepairWorkflow } from './affiliationFileWorkQueueEvidenceRepairWorkflows'
import type { EntityWelfareReclassificationRecord } from './entityWelfareReclassificationRegistry'
import type { PublishQueueRecord } from './publishAutomationCreditingHooks'
import type { PublishQueueExecutionReceipt } from './publishQueueExecutor'
import type { ModifiableDataPackRecord } from './modifiableDataPackValidation'
import type { TherapeuticCareScheduleRecord } from './containedPersonTherapeuticCareRegistry'
import type {
  CoerciveProtocolRecord,
  CoerciveProtocolWeeklyProjectionSnapshot,
} from './coerciveContainedPersonProtocolRegistry'
import type { CustodyStatusRecord } from './containedPersonCustodyStatusRegistry'
import type { MedicationRegimenRecord } from './containedPersonMedicationRegimenRegistry'
import type { FactionEthicsMatrixRecord } from './factionEthicsMatrixRegistry'
import type { MoralLegalAccountabilityMatrixRecord } from './moralLegalAccountabilityMatrixRegistry'
import type { WelfareDebtAccountingRecord } from './welfareDebtAccountingRegistry'
import type { ContainedPersonIntegratedHealthBundle } from './containedPersonIntegratedHealthBundleRegistry'
import type { SurveillanceInterventionTuningRecord } from './surveillanceCapacityInterventionTuningRegistry'
import type { PsychologicalResilienceRecord } from './psychologicalResilienceRegistry'
import type { CognitiveHazardExposureRecord } from './cognitiveHazardEngine'
import type { VisualTriggerHazardRecord } from './visualTriggerHazardRegistry'
import type {
  Spe947ContentArtifactRecordsMap,
  Spe947ContentOwnerRecordsMap,
  Spe947CounterMemeticPlanRecordsMap,
  Spe947FootageExposureBindingRecordsMap,
  Spe947OperationRecordsMap,
  Spe947PlatformRecordsMap,
  Spe947PostCaseMediaCaseRecordsMap,
  Spe947TakedownResistanceBindingRecordsMap,
  Spe947VisualTriggerHazardBindingRecordsMap,
} from './spe947EvaluatorPersistence'
import type {
  Spe947MediaEconomyContinuityBindingRecordsMap,
  Spe947MediaEconomyWeightRecordsMap,
} from './spe947MediaEconomyContinuity'
import type { Spe947MediaEconomyCommercializationActorRecordsMap } from './spe947MediaEconomySimulator'
import type { Spe956PropagationGraphRecordsMap } from './spe956PropagationGraphPersistence'
import type { AuthorityGraphState } from './authorityGraphPersistence'
import type {
  Spe956AsyncDiscussionSurfaceRecordsMap,
  Spe956CollectiveMemoryChannelRecordsMap,
  Spe956CommunityAdvisoryBodyRecordsMap,
  Spe956HotlineChannelRecordsMap,
  Spe956SurvivorInformalRegistryRecordsMap,
} from './spe956ParticipatoryChannelPersistence'
import type { Spe956IncidentBaselineRecordsMap } from './spe956IncidentBaselinePersistence'
import type { SquadMetadata } from './squadMetadata'
import type { SquadKitTemplate } from './squadKitTemplate'
import type { SquadKitAssignment } from './squadKitAssignment'
// SPE-59: Export KnowledgeState for projection/report typing
export type { KnowledgeState }

// Re-export all agent-related types
export type {
  Agent,
  AgentActiveProtocol,
  AgentAppliedKit,
  AgentAbility,
  AgentAbilityState,
  AgentAbilityTrigger,
  AgentAssignmentStatus,
  AgentAssignmentState,
  AgentGrowthStats,
  AgentHistory,
  AgentHistoryCounters,
  AgentHistoryEntry,
  AgentIdentity,
  AgentPerformance,
  AgentPerformanceBlendBreakdown,
  ExactPotentialTier,
  AgentPowerImpact,
  AgentPerformanceOutput,
  AgentProgression,
  PotentialIntel,
  PotentialIntelConfidence,
  PotentialIntelSource,
  AgentReadinessProfile,
  AgentRole,
  AgentSimulationPurpose,
  AgentScoreBreakdown,
  AgentServiceRecord,
  AgentTrait,
  AgentTraitModifierKey,
  AgentVitals,
  DomainStats,
  EquipmentSlots,
  FatigueBand,
  HireStatus,
  LegacyStatDomain,
  MarketPressure,
  PerformanceMetricSummary,
  PotentialTier,
  ProtocolGlobalModifiers,
  ProtocolScope,
  ProtocolTier,
  ProtocolType,
  RecruitCategory,
  RoleDomainWeights,
  SkillTree,
  StatDomain,
} from './agent/models'
import type {
  AgentCandidateData as RecruitmentAgentData,
  Candidate as RecruitmentCandidate,
  CandidateBase as RecruitmentCandidateBase,
  CandidateCategory as RecruitmentCandidateCategory,
  CandidateEvaluation as RecruitmentCandidateEvaluation,
  SpecialistCandidateData,
  StaffCandidateData as RecruitmentStaffData,
} from './recruitment'

export type {
  PartyCardDefinition,
  PartyCardEffect,
  PartyCardPlay,
  PartyCardResolutionBonus,
  PartyCardState,
  PartyCardTarget,
} from './partyCards/models'

export type {
  DistortionCarrier,
  DistortionInsight,
  DistortionState,
  DistortionThresholds,
} from './shared/distortion'

export type {
  CanonicalTag,
  ConditionCarrierKind,
  ConditionDefinition,
  ConditionKey,
  TagFamily,
} from './shared/tags'

export type {
  ConsequenceKey,
  ConsequenceRoute,
  ContestResolution,
  ContestResolutionInput,
  ExclusiveOutcomeType,
  OutcomeBand,
  OutcomeThresholds,
} from './shared/outcomes'

export type {
  CountermeasureCheck,
  ModifierCap,
  ModifierResult,
  ModifierSource,
  ResistanceProfile,
  ThreatFamily,
} from './shared/modifiers'

export type {
  AgentCandidateRole,
  CandidateCostEstimate,
  CandidateLegacyStats,
  CandidatePipelineStatus,
  CandidatePotentialTier,
  CandidateRevealLevel,
  CandidateScoutStage,
  CandidateScoutReport,
  SpecialistCandidateData,
  StaffCandidateSpecialty,
} from './recruitment'

export type { MissionResultInput } from './missionResults'

export {
  buildCandidateEvaluation,
  CANDIDATE_REVEAL_THRESHOLDS,
  deriveCandidateCostEstimate,
  getCandidateOverall,
  revealCandidate,
  getCandidateWeeklyCost,
  getCandidateScoutCost,
  isCandidateFieldVisible,
  isCandidateHireable,
  isCandidateScoutable,
  normalizeCandidateCategory,
  normalizeCandidateHireStatus,
  normalizeStaffCandidateSpecialty,
  previewCandidate,
  resolveCandidateActualPotentialTier,
  scoreToCandidatePotentialTier,
} from './recruitment'

export type Id = string

export type StatKey = 'combat' | 'investigation' | 'utility' | 'social'
export type StatBlock = Record<StatKey, number> & Record<string, number>
export type WeightBlock = Record<StatKey, number> & Record<string, number>
export const BASE_STAT_MAX = 100

export const CASE_MODES = ['threshold', 'probability', 'deterministic', 'standard'] as const
export type CaseMode = (typeof CASE_MODES)[number]
export const CASE_KINDS = ['case', 'raid', 'standard', 'anomaly'] as const
export type CaseKind = (typeof CASE_KINDS)[number]
export type CaseStatus = 'open' | 'in_progress' | 'resolved'

export type AgentAssignmentStateKind = 'idle' | 'assigned' | 'recovery' | 'training'
/** Compact team finite-state machine for the MVP deployment loop. */
export type TeamState = 'ready' | 'deployed' | 'resolving' | 'recovering'
export const TEAM_COVERAGE_ROLES = [
  'containment',
  'investigator',
  'support',
  'tactical',
  'technical',
] as const
export type TeamCoverageRole = (typeof TEAM_COVERAGE_ROLES)[number]

export type ValidationIssueCode =
  | 'no-selected-teams'
  | 'insufficient-raid-teams'
  | 'no-active-members'
  | 'invalid-team'
  | 'stale-member-reference'
  | 'training-blocked'
  | 'invalid-leader'
  | 'duplicate-membership'
  | 'deploy-conflict'
  | 'missing-required-roles'
  | 'missing-required-tags'

export interface ValidationIssue {
  code: ValidationIssueCode
  detail: string
}

export interface ValidationResult {
  valid: boolean
  requiredRoles: TeamCoverageRole[]
  coveredRoles: TeamCoverageRole[]
  satisfiedRoles: TeamCoverageRole[]
  missingRoles: TeamCoverageRole[]
  requiredTags: string[]
  coveredTags: string[]
  missingTags: string[]
  activeAgentIds: Id[]
  /** Includes agents unavailable due to terminal status (dead/resigned). */
  inactiveAgentIds: Id[]
  /** Legacy compatibility alias; mirrors `inactiveAgentIds`. */
  deadAgentIds: Id[]
  trainingAgentIds: Id[]
  issues: ValidationIssue[]
}

export type TeamCategory =
  | 'containment_strike_team'
  | 'investigation_cell'
  | 'liaison_stabilization_unit'
  | 'balanced_rapid_response_team'

export type TeamCohesionBand = 'strong' | 'steady' | 'unstable' | 'fragile'

export type OperativeNicheKey = 'recon' | 'containment' | 'support'

export interface TeamNicheSummary {
  protectedNiches: OperativeNicheKey[]
  hybridNiches: OperativeNicheKey[]
  substituteNiches: OperativeNicheKey[]
  missingNiches: OperativeNicheKey[]
  overlappingNiches: OperativeNicheKey[]
  summaryLines: string[]
}

export interface TeamCohesionSummary {
  cohesionScore: number
  cohesionBand: TeamCohesionBand
  chemistryScore: number
  coordinationScore: number
  trustScore: number
  fatiguePenalty: number
  cohesionFlags: string[]
}

export interface TeamCompositionState {
  category?: TeamCategory
  requiredCoverageRoles: TeamCoverageRole[]
  coveredRoles: TeamCoverageRole[]
  missingRoles: TeamCoverageRole[]
  nicheSummary?: TeamNicheSummary
  compositionValid: boolean
  validationIssues: ValidationIssue[]
  cohesion: TeamCohesionSummary
}

export interface TeamDerivedStats {
  /** Summary metric for UI only. Resolution logic must not use this as a canonical score. */
  overall: number
  fieldPower: number
  containment: number
  investigation: number
  support: number
  cohesion: number
  chemistryScore: number
  readiness: number
}

export interface TeamResolutionProfile {
  fieldPower: number
  containment: number
  investigation: number
  support: number
}

/** Relationship state determined by value thresholds. */
export type RelationshipState = 'hostile' | 'strained' | 'neutral' | 'friendly' | 'intimate'

export interface Relationship {
  agentAId: string
  agentBId: string
  value: number
  modifiers: string[]
  state: RelationshipState
  /** Stability (0-1) affects how quickly relationships drift. Higher = more resistant to change. */
  stability: number
}

export interface TeamChemistryProfile {
  relationships: Relationship[]
  raw: number
  bonus: number
  pairs: number
  average: number
  /** Overall team cohesion (0-1): average value + density bonus accounting for relationship strength distribution. */
  cohesion: number
}

/**
 * Historical snapshot of relationship value at a specific week.
 * Used for trend analysis and chemistry inspector visualization.
 */
export interface RelationshipSnapshot {
  week: number
  agentAId: string
  agentBId: string
  value: number
  modifiers: string[]
  trustDamage?: number
  reason?:
    | 'mission_success'
    | 'mission_partial'
    | 'mission_fail'
    | 'passive_drift'
    | 'external_event'
    | 'reconciliation'
    | 'spontaneous_event'
    | 'betrayal'
}

/**
 * Directional modifier representation for asymmetric relationship effects.
 * Allows A's perspective on the relationship to differ from B's perspective.
 */
export interface DirectionalModifier {
  modifier: string
  fromAgent: string // agentAId or agentBId, indicating which agent "owns" this perspective
  strength?: number // Optional override on base strength (default 1.0)
}

/**
 * Input parameters for chemistry prediction simulation.
 * Used to test roster changes without mutating game state.
 */
export interface ChemistryPredictionInput {
  baseTeamId: string

  /** Canonical site-space state for bounded spatial logic (SPE-57) */
  siteLayer?: 'exterior' | 'transition' | 'interior'
  visibilityState?: 'clear' | 'obstructed' | 'exposed'
  transitionType?: 'open-approach' | 'threshold' | 'chokepoint'
  /** Optional: bounded spatial flags for deterministic effects */
  spatialFlags?: string[]
  proposedAgentIds: string[]
  currentAgents: Record<string, Agent>
  currentTeams: Record<string, Team>
}

/**
 * Results from chemistry prediction.
 */
export interface ChemistryPredictionResult {
  currentChemistry: TeamChemistryProfile
  predictedChemistry: TeamChemistryProfile
  delta: number
  agentsRemoved: Agent[]
  agentsAdded: Agent[]
}

export interface LeaderBonus {
  /**
   * Team-level effectiveness multiplier applied after role bucket aggregation.
   * 1 is neutral; values above/below 1 improve or degrade team execution.
   */
  effectivenessMultiplier: number
  /**
   * Deterministic control over uncertain incident swings.
   * Positive values improve probability-mode case outcomes.
   */
  eventModifier: number
  /**
   * Post-operation learning multiplier applied to participating agents.
   */
  xpBonus: number
  /**
   * Post-operation stress/fatigue modifier applied to participating agents.
   * Negative values reduce stress; positive values increase it.
   */
  stressModifier: number
}

export interface SynergyEffect {
  /**
   * Additive modifier applied after the raw team role-output buckets are aggregated.
   */
  resolutionBonus?: Partial<TeamResolutionProfile>
  /**
   * Flat additive score modifier applied after role-output weighting.
   */
  scoreBonus?: number
  /**
   * Summary-only cohesion lift for UI/readability surfaces.
   */
  cohesionBonus?: number
}

export interface Synergy {
  id: string
  label: string
  requiredTags: string[]
  threshold: number
  effect: SynergyEffect
}

export interface ActiveSynergy extends Synergy {
  matchedTags: string[]
}

export interface TeamSynergyProfile {
  active: ActiveSynergy[]
  resolutionBonus: TeamResolutionProfile
  scoreBonus: number
  cohesionBonus: number
  /** Additional score bonus from party training bond depth. Only non-zero when
   * synergies are active AND agents have trained together (trainedRelationships). */
  bondDepthBonus?: number
}

export interface TeamStatus {
  /** Current FSM state for the squad. */
  state: TeamState
  /** Canonical assignment pointer for the team's active case. */
  assignedCaseId?: Id | null
}

export interface TeamPowerInventoryEntry {
  itemId: string
  name: string
  equippedCount: number
  activeContextCount: number
  stockOnHand: number
  totalEffectScale: number
  tags: string[]
}

export interface TeamPowerKitSummary {
  id: string
  label: string
  contributorIds: Id[]
  contributorCount: number
  matchedItemIds: string[]
  matchedTags: string[]
  activeThresholds: number[]
  highestActiveThreshold: number
  statModifiers: Record<string, number>
  effectivenessMultiplier: number
  stressImpactMultiplier: number
  moraleRecoveryDelta: number
}

export interface TeamPowerProtocolSummary {
  id: string
  label: string
  type: ProtocolType
  tier: ProtocolTier
  scope: ProtocolScope
  contributorIds: Id[]
  contributorCount: number
  unlockReasons: string[]
  globalModifiers: ProtocolGlobalModifiers
  statModifiers: Record<string, number>
  effectivenessMultiplier: number
  stressImpactMultiplier: number
  moraleRecoveryDelta: number
}

export interface TeamPowerSummary {
  inventory: readonly TeamPowerInventoryEntry[]
  kits: readonly TeamPowerKitSummary[]
  protocols: readonly TeamPowerProtocolSummary[]
  statModifiers: Record<string, number>
  effectivenessMultiplier: number
  stressImpactMultiplier: number
  moraleRecoveryDelta: number
}

export interface PowerImpactSummary extends AgentPowerImpact {
  notes: string[]
}

export type MissionResolutionKind = 'success' | 'partial' | 'fail' | 'unresolved'

export interface MissionRewardFactor {
  id: string
  label: string
  value: number
  detail: string
}

export interface MissionRewardInventoryGrant {
  kind: 'equipment' | 'material'
  itemId: string
  label: string
  quantity: number
  tags: string[]
}

export interface MissionRewardFactionStanding {
  factionId: string
  label: string
  delta: number
  overlapTags: string[]
}

export type AgencyStandingDangerBand = 'routine' | 'elevated' | 'high' | 'extreme'

export interface AgencyStandingFactor {
  id: 'danger' | 'outcome' | 'duration' | 'repeat'
  label: string
  multiplier: number
  detail: string
}

export interface AgencyStandingAward {
  points: number
  rawPoints: number
  basePoints: number
  dangerScore: number
  dangerBand: AgencyStandingDangerBand
  dangerMultiplier: number
  outcomeMultiplier: number
  durationMultiplier: number
  repeatMultiplier: number
  priorSimilarCompletions: number
  repeatKey: string
  factors: readonly AgencyStandingFactor[]
  summary: string
}

export interface MissionRewardBreakdown {
  outcome: MissionResolutionKind
  caseType: string

  /** Canonical site-space state for bounded spatial logic (SPE-57) */
  siteLayer?: 'exterior' | 'transition' | 'interior'
  visibilityState?: 'clear' | 'obstructed' | 'exposed'
  transitionType?: 'open-approach' | 'threshold' | 'chokepoint'
  /** Optional: bounded spatial flags for deterministic effects */
  spatialFlags?: string[]
  caseTypeLabel: string
  operationValue: number
  factors: readonly MissionRewardFactor[]
  fundingDelta: number
  containmentDelta: number
  strategicValueDelta: number
  reputationDelta: number
  /** Present on newly resolved operations; optional for legacy persisted reports. */
  agencyStanding?: AgencyStandingAward
  inventoryRewards: readonly MissionRewardInventoryGrant[]
  factionStanding: readonly MissionRewardFactionStanding[]
  label: string
  reasons: readonly string[]
}

export interface MissionPenaltyBreakdown {
  fundingLoss: number
  containmentLoss: number
  reputationLoss: number
  strategicLoss: number
}

export interface MissionTeamUsage {
  teamId: Id
  teamName?: string
}

export interface MissionFatigueChange {
  teamId: Id
  teamName?: string
  before: number
  after: number
  delta: number
  stressModifier: number
}

export interface MissionInjuryRecord {
  agentId: Id
  agentName: string
  severity: string
  damage: number
}

export interface MissionSpawnedConsequence {
  type: 'stage_escalation' | 'follow_up_case' | 'queued_follow_up'
  caseId: Id
  caseTitle?: string
  stage?: number
  trigger?:
    | 'failure'
    | 'unresolved'
    | 'raid_pressure'
    | 'world_activity'
    | 'faction_offer'
    | 'faction_pressure'
    | 'pressure_threshold'
    | 'workshop_unsafe'
  detail: string
}

export interface ContactEventRef {
  eventId: Id
  type: string
  week: number
}

export interface ContactModifier {
  id?: Id
  label: string
  description: string
  effect?: string
  value?: number
  hidden?: boolean
}

export interface ContactReward {
  id?: Id
  label: string
  count?: number
}

export type ReputationTier = 'hostile' | 'unfriendly' | 'neutral' | 'friendly' | 'allied'

export type ContractStrategyTag = 'income' | 'materials' | 'research' | 'progression'

export type ContractRiskLevel = 'low' | 'medium' | 'moderate' | 'high' | 'severe' | 'extreme'

export interface ContractResearchUnlock {
  id: Id
  label: string
  description?: string
}

export interface ContractMaterialDrop {
  itemId: Id
  label: string
  quantity: number
}

export interface ContractRewardPackage {
  funding: number
  materials?: ContractMaterialDrop[]
  research?: ContractResearchUnlock[]
}

export type ContractModifierEffect =
  | 'success_bonus'
  | 'reward_bonus'
  | 'injury_risk'
  | 'death_risk'
  | 'deadline_pressure'
  | (string & {})

export interface ContractModifier {
  id: Id
  label: string
  description?: string
  effect?: ContractModifierEffect
  value?: number
  conditions?: string[]
  successModifier?: number
  injuryRiskModifier?: number
  deathRiskModifier?: number
  rewardMultiplier?: number
}

export interface ContractRequirements {
  recommendedClasses: string[]
  discouragedClasses: string[]
}

export interface ContractChainDefinition {
  nextContracts?: string[]
  unlockConditions?: Array<{
    type: string
    templateId?: string
    contractTemplateId?: string
    outcome?: MissionResolutionKind
    minimumOutcome?: MissionResolutionKind
    researchId?: string
    factionId?: string
    minTier?: ReputationTier
    minimumTier?: ReputationTier
    unlockId?: string
  }>
}

/**
 * SPE-1654: compact field-staging quality (0 = absent, 3 = strong). Integer ladder only.
 */
export interface FieldBaseStagingQuality {
  safety: number
  medical: number
  supply: number
  extractionAccess: number
}

/**
 * SPE-1654: bounded staging packet attached to expedition-style contracts / active cases.
 * SPE-99: consumed by `expeditionRecoveryNode` for deployed recovery-mode validity.
 */
export interface FieldBaseStagingPacket {
  label: string
  quality: FieldBaseStagingQuality
}

/** SPE-99: deployed recovery-mode taxonomy derived from fieldBase staging quality. */
export type ExpeditionRecoveryMode =
  'unsafe_pause' | 'ordinary_rest' | 'active_recovery' | 'sanctuary_recovery'

export const EXPEDITION_RECOVERY_MODES: readonly ExpeditionRecoveryMode[] = [
  'unsafe_pause',
  'ordinary_rest',
  'active_recovery',
  'sanctuary_recovery',
]

export function isExpeditionRecoveryMode(value: unknown): value is ExpeditionRecoveryMode {
  return (
    typeof value === 'string' && (EXPEDITION_RECOVERY_MODES as readonly string[]).includes(value)
  )
}

export interface ContractOffer {
  id: Id
  templateId: Id
  caseTemplateId: Id
  name: string
  description: string
  factionId?: Id
  contactId?: Id
  caseDifficulty: StatBlock
  difficulty: number
  strategyTag: ContractStrategyTag
  riskLevel: ContractRiskLevel
  durationWeeks: number
  rewards: ContractRewardPackage
  requirements: ContractRequirements
  modifiers: ContractModifier[]
  chain: ContractChainDefinition
  lootTableId?: string
  generatedWeek?: number
  /** SPE-1654: optional field staging — rotation, supply scaling, and SPE-99 recovery validity. */
  fieldBase?: FieldBaseStagingPacket
}

export interface ContractHistoryRecord {
  completions: number
  bestOutcome: MissionResolutionKind | 'none'
  lastOutcome?: MissionResolutionKind
  lastCompletedWeek?: number
}

/**
 * SPE-1496: bounded enum of post-contract player intents.
 * Values are deliberately small and deterministic — they bias later contract
 * suggestion/order through `getNextIntentSelectionBias` and never trigger a
 * planner or freeform recap. Add cases sparingly.
 */
export type ContractNextIntent =
  | 'chase-lead'
  | 'stabilize-staff'
  | 'repair-agency'
  | 'pursue-faction'
  | 'prepare-equipment'
  | 'answer-emergency'

export type ContractDebriefChangedEntityKind =
  'staff' | 'subject' | 'route' | 'evidence' | 'faction'

export interface ContractDebriefChangedEntity {
  kind: ContractDebriefChangedEntityKind
  id: string
  label: string
  detail: string
}

export interface ContractDebriefUnresolvedClock {
  id: string
  label: string
  detail: string
}

export interface ContractDebriefStrategicOption {
  intent: ContractNextIntent
  label: string
  reason: string
}

/**
 * SPE-1496: compact deterministic record emitted for one completed contract operation.
 * Surfaces the changed entities, unresolved clocks, and bounded strategic options the
 * player needs to set a next intent — without a freeform prose recap layer.
 */
export interface ContractDebriefRecord {
  caseId: Id
  caseTitle: string
  contractTemplateId: Id
  factionId?: Id
  factionLabel?: string
  outcome: MissionResolutionKind
  week: number
  summary: string
  changedEntities: ContractDebriefChangedEntity[]
  unresolvedClocks: ContractDebriefUnresolvedClock[]
  strategicOptions: ContractDebriefStrategicOption[]
}

export interface ActiveContractRuntime {
  contractId?: Id
  offerId?: Id
  caseId?: Id
  templateId?: Id
  startedWeek?: number
  name?: string
  description?: string
  factionId?: Id
  contactId?: Id
  strategyTag?: ContractStrategyTag
  riskLevel?: ContractRiskLevel
  caseDifficulty?: StatBlock
  rewards?: ContractRewardPackage
  lootTableId?: string
  requirements?: ContractRequirements
  modifiers?: ContractModifier[]
  chain?: ContractChainDefinition
  /** SPE-1654: copied from offer at launch for deterministic staging hooks. */
  fieldBase?: FieldBaseStagingPacket
}

export interface ContractSystemState {
  debriefRecords?: ContractDebriefRecord[]
  generatedWeek: number
  offers: ContractOffer[]
  history: Record<string, ContractHistoryRecord>
  unlockedResearchIds: string[]
  active?: Record<string, ActiveContractRuntime>
  /**
   * SPE-1496: bounded post-contract player intent. When set, `buildSelectionScore`
   * applies a deterministic bias to align next contract offers with the chosen
   * direction. `null`/absent means no bias.
   */
  nextIntent?: ContractNextIntent | null
  /** SPE-1496: campaign week the next intent was captured (informational/debug). */
  nextIntentCapturedWeek?: number
}

export interface Contact {
  id: Id
  name: string
  label?: string
  role: string
  status: 'active' | 'inactive' | 'hostile'
  relationship: number
  disposition?: string
  minTier?: 'hostile' | 'unfriendly' | 'neutral' | 'friendly' | 'allied'
  maxTier?: 'hostile' | 'unfriendly' | 'neutral' | 'friendly' | 'allied'
  rewardId?: Id
  summary?: string
  focusTags?: string[]
  modifiers?: ContactModifier[]
  rewards?: ContactReward[]
  history: {
    interactions: ContactEventRef[]
  }
}

export interface FactionRuntimeState {
  id?: Id
  name?: string
  label?: string
  reputation?: number
  reputationTier?: 'hostile' | 'unfriendly' | 'neutral' | 'friendly' | 'allied'
  contacts?: Contact[]
  history?: {
    missionsCompleted: number
    missionsFailed: number
    successRate: number
    interactionLog: ContactEventRef[]
  }
  knownModifiers?: ContactModifier[]
  hiddenModifierCount?: number
  availableFavors?: ContactReward[]
  recruitUnlocks?: Array<{
    factionId: Id
    factionName: string
    contactId?: Id
    contactName?: string
    label: string
    summary?: string
    disposition?: string
    rewardId: Id
  }>
  lore?: {
    discovered: Array<{ label: string; summary: string }>
    remainingCount: number
  }
}

export interface MissionResult {
  caseId: Id
  caseTitle: string
  teamsUsed: readonly MissionTeamUsage[]
  outcome: MissionResolutionKind
  hiddenState?: 'hidden' | 'revealed' | 'displaced'
  detectionConfidence?: number
  counterDetection?: boolean
  displacementTarget?: Id | null
  route?: string | null
  weakestLink?: WeakestLinkMissionResolutionResult
  performanceSummary: PerformanceMetricSummary
  powerImpact?: PowerImpactSummary
  rewards: MissionRewardBreakdown
  penalties: MissionPenaltyBreakdown
  fatigueChanges: readonly MissionFatigueChange[]
  injuries: readonly MissionInjuryRecord[]
  fatalities?: readonly MissionFatalityRecord[]
  spawnedConsequences: readonly MissionSpawnedConsequence[]
  explanationNotes: readonly string[]
}

/** A team is the unit assigned to cases. Raids assign multiple teams. */
export interface Team {
  id: Id
  name: string
  /**
   * Canonical squad container for the backend team simulation layer.
   * Hydrated onto runtime state even when older saves only contain `agentIds`.
   */
  memberIds?: Id[]
  leaderId?: Id | null
  derivedStats?: TeamDerivedStats
  status?: TeamStatus

  /**
   * Legacy compatibility alias kept so existing routes/tests do not break.
   * Runtime state mirrors this from `memberIds`.
   */
  agentIds: Id[]

  /** Optional equipment tags (e.g., "van", "lab-kit"). */
  tags: string[]
  category?: TeamCategory | string
  deploymentReadinessState?: TeamDeploymentReadinessState
  compositionState?: unknown
  recoveryPressure?: number
}

export type CandidateBase = RecruitmentCandidateBase

export type CandidateCategory = RecruitmentCandidateCategory

export type PersonBase = RecruitmentCandidateBase

export type CandidateEvaluation = RecruitmentCandidateEvaluation

export type AgentData = RecruitmentAgentData

export interface InstructorData {
  role: 'instructor'
  name: string
  efficiency: number
  instructorSpecialty: StatKey
  assignedAgentId?: string
}

export type StaffData =
  (RecruitmentStaffData & { role?: 'staff'; operationalPostId?: string }) | InstructorData

export type FieldTechData = SpecialistCandidateData

export type AnalystData = SpecialistCandidateData

export type Candidate = RecruitmentCandidate

export interface PartialResolutionRule {
  /** Mission-specific stage increase after partial resolution; omission means zero. */
  stageDelta?: number
}

export interface SpawnRule {
  /** Legacy escalation type discriminator used by older fixtures. */
  type?: string

  /** Stage increase applied to the parent case. */
  stageDelta?: number

  /** Reset/override the deadline after escalation (optional). */
  deadlineResetWeeks?: number

  /** Child-case spawn count range. */
  spawnCount?: { min: number; max: number }

  /** Template IDs to spawn from. */
  spawnTemplateIds?: string[]

  /** Optional: convert parent case to raid at/above stage threshold. */
  convertToRaidAtStage?: number
}

export interface CaseTemplate {
  templateId: string
  title: string
  description: string

  mode: CaseMode
  kind: CaseKind

  /** Difficulty by category: antagonists/puzzles/hazards/social complications. */
  difficulty: StatBlock

  /** Weights define what matters (combat-heavy vs investigation-heavy). */
  weights: WeightBlock

  /**
   * Commitment length once a team is assigned.
   * The case resolves ONLY when the full duration completes.
   */
  durationWeeks: number

  /**
   * How long the case can remain unassigned before "unresolved" triggers.
   * Unresolved is stronger than fail (by design).
   */
  deadlineWeeks: number

  tags: string[]
  distortion?: import('./shared/distortion').DistortionState[]

  /** Deterministic gate: hard requirements (e.g., "medium", "occultist"). */
  requiredTags?: string[]
  factionId?: string
  contactId?: string
  contract?: { templateId?: string; [key: string]: unknown }

  /** Baseline team role coverage required to attempt the case effectively. */
  requiredRoles?: TeamCoverageRole[]

  /** Soft preferences: additive bonuses for matching tools/skills. */
  preferredTags?: string[]

  onPartial?: PartialResolutionRule
  onFail: SpawnRule
  onUnresolved: SpawnRule

  /** Optional explicit pressure contribution used by pressure pipeline and intel surfaces. */
  pressureValue?: number

  /** Optional explicit region affinity used by pressure pipeline and intel surfaces. */
  regionTag?: string

  /** Only relevant when kind === "raid". */
  raid?: { minTeams: number; maxTeams: number }

  /**
   * SPE-2113: authored concealment activation rows (normalized in `buildCaseTemplateCatalog`).
   * Copied onto spawned `CaseInstance` records for weekly `resolveConcealmentActivation`.
   */
  concealmentTriggers?: readonly import('./hiddenStateActivation').ConcealmentActivationTrigger[]

  /** SPE-521 slice 2: authored weekly infiltration probe action plan (normalized in catalog build). */
  infiltrationProbePlan?: import('./infiltrationProbe').InfiltrationProbePlan

  /** SPE-521 slice 3: authored cover identity profile (normalized in catalog build). */
  infiltrationCoverProfile?: import('./infiltrationCover').InfiltrationCoverProfile

  /** SPE-2163 slice 2: registry id for mission-resolution stealth tradeoff fallout. */
  stealthLeaveBehindId?: string
}

/** SPE-1701: deterministic deployment carry-in stamped at team→case assignment. */
export type DeploymentCarryInCode =
  'residue-therapy-foregone' | 'well-rested-stable-energy' | 'off-books-courier-lockout'

export interface AgentDeploymentCarryInStamp {
  readinessDelta: number
  code: DeploymentCarryInCode
  stampedWeek: number
}

export interface CaseInstance {
  /**
   * SPE-38: True if this operation suffered a support shortfall this week (deterministic, for fallout/penalty).
   */
  supportShortfall?: boolean
  id: Id
  templateId: string

  title: string
  description: string

  mode: CaseMode
  kind: CaseKind
  status: CaseStatus

  /**
   * SPE-2755: completed department-workshop work orders durably applied to
   * this case. This is a receipt-consumer ledger only; it does not resolve or
   * reprioritize the case.
   */
  departmentWorkshopCompletionWorkOrderIds?: Id[]
  /**
   * SPE-2765: authored final production recipe and the exact case-owned
   * prerequisite workshop orders whose completion can unlock its handoff.
   */
  departmentWorkshopFinalizationRequest?: CaseScopedWorkshopFinalizationRequest
  /**
   * SPE-2765: durable readiness handoff only. Fabrication and case resolution
   * remain explicit downstream owners.
   */
  departmentWorkshopFinalizationHandoff?: CaseScopedWorkshopFinalizationHandoff
  /**
   * SPE-2766: production queue entry id created when the durable handoff was
   * consumed into global Fabrication. Presence blocks re-enqueue on replay.
   */
  departmentWorkshopFinalizationFabricationQueueId?: Id

  difficulty: StatBlock
  weights: WeightBlock

  tags: string[]
  distortion?: import('./shared/distortion').DistortionState[]
  requiredTags: string[]
  requiredRoles?: TeamCoverageRole[]
  preferredTags: string[]
  threatFamily?: import('./shared/modifiers').ThreatFamily
  intelConfidence?: number
  intelUncertainty?: number
  intelLastUpdatedWeek?: number
  consequences?: import('./shared/outcomes').ConsequenceKey[]
  severeHit?: import('./shared/outcomes').ConsequenceKey[]
  escalationBand?: import('./shared/outcomes').OutcomeBand
  counterExplanation?: string
  beliefTracks?: BeliefTrackState
  factionId?: string
  contactId?: string
  contract?: { templateId?: string; [key: string]: unknown }
  majorIncident?: ActiveMajorIncidentRuntime
  escalationLevel?: number
  threatDrift?: number
  timePressure?: number

  /** Escalates with failure/unresolved; increases difficulty/spread. */
  stage: number

  durationWeeks: number
  weeksRemaining?: number

  deadlineWeeks: number
  deadlineRemaining: number

  /** For normal cases: 0..1 teams; for raids: 0..N teams. */
  assignedTeamIds: Id[]
  hiddenState?: 'hidden' | 'revealed' | 'displaced'
  detectionConfidence?: number
  counterDetection?: boolean
  displacementTarget?: Id | null
  route?: string | null
  /** SPE-2303: authored anti-scan compartment token for bypass alignment (mirrors `route`). */
  compartment?: string | null
  /** SPE-2284: known-but-unresolved hidden-state scouting nodes across weekly passes. */
  hiddenStateScoutingReconCache?: import('./hiddenStateScoutingReconCache').HiddenStateScoutingReconCache
  /** SPE-2285: false-entity / structural-illusion lifecycle overlay. */
  hiddenStateIllusionState?: import('./hiddenStateIllusionLifecycle').HiddenStateIllusionState
  /** SPE-521 slice 1: covert objective progress while under cover (0–1). */
  infiltrationProbeProgress?: number
  /** SPE-521 slice 1: accumulated site awareness while infiltrating (0–1). */
  infiltrationAwareness?: number
  infiltrationStage?: 'probing' | 'exposed' | 'violent'
  /** SPE-2113: authored concealment activation rules evaluated by `resolveConcealmentActivation`. */
  concealmentTriggers?: readonly import('./hiddenStateActivation').ConcealmentActivationTrigger[]
  /** SPE-521 slice 2: weekly infiltration probe action plan copied from template at spawn. */
  infiltrationProbePlan?: import('./infiltrationProbe').InfiltrationProbePlan
  /** SPE-521 deferred UX: player override for next weekly probe action (cleared when unset). */
  infiltrationWeeklyProbeActionOverride?: import('./infiltrationProbe').InfiltrationProbeAction
  /** SPE-521 slice 3: cover identity profile copied from template at spawn. */
  infiltrationCoverProfile?: import('./infiltrationCover').InfiltrationCoverProfile
  /** SPE-521 follow-up: player cover stance for next infiltration encounter prep. */
  infiltrationEncounterCoverStance?: import('./infiltrationEncounterCoverStance').InfiltrationEncounterCoverStance
  /** SPE-2163 slice 2: stealth tradeoff row copied from template at spawn. */
  stealthLeaveBehindId?: string

  onPartial?: PartialResolutionRule
  onFail: SpawnRule
  onUnresolved: SpawnRule

  /** Optional explicit pressure contribution used by pressure pipeline and intel surfaces. */
  pressureValue?: number

  /** Optional explicit region affinity used by pressure pipeline and intel surfaces. */
  regionTag?: string

  raid?: { minTeams: number; maxTeams: number }

  /**
   * SPE-1701: per-agent deployment carry-in stamped when teams are assigned; consumed in
   * `buildTeamDeploymentReadinessState` only while `weeksRemaining === durationWeeks` (first in-contract week).
   */
  deploymentCarryInByAgentId?: Record<Id, AgentDeploymentCarryInStamp>

  // Added for spatial/visibility/transition support (SPE-57, SPE-XX)
  siteLayer?: 'exterior' | 'transition' | 'interior'
  visibilityState?: 'clear' | 'obstructed' | 'exposed'
  transitionType?: 'open-approach' | 'threshold' | 'chokepoint'
  spatialFlags?: string[]
  /** Resolved map-layer from the site-generation pipeline. Populated by applySiteGenerationToCase. */
  mapLayer?: import('./siteGeneration/mapMetadata').MapLayerResult
  /** Runtime weird-room state packets attached to this site. Populated by applySiteGenerationToCase. */
  weirdRoomPackets?: WeirdRoomPacket[]

  /** SPE-1310 slice 2: anomaly case lifecycle stage (distinct from operational CaseStatus). */
  lifecycleStage?: import('./caseLifecycleStateMachine').CaseLifecycleStage
  /** SPE-1310 slice 5: operational containment policy tier (distinct from institutional disposition label). */
  containmentPolicyTier?: import('./caseLifecycleStateMachine').ContainmentPolicyTier
  /** SPE-1310 slice 6: institutional filing classification (distinct from stage and policy tier). */
  lifecycleInstitutionalLabel?: import('./caseLifecycleStateMachine').CaseLifecycleInstitutionalLabel
  /** SPE-1310 slice 5: next surveillance obligation due week while in presumed_neutralized. */
  lifecycleSurveillanceDueWeek?: number
  /** SPE-1310 slice 5: breach-readiness review due week while in presumed_neutralized. */
  lifecycleBreachReadinessDueWeek?: number
}

export interface ResolutionOutcome {
  caseId: Id
  mode: CaseMode
  kind: CaseKind

  /** delta = teamScore - requiredScore */
  delta: number

  /** for probability mode (optional UI visibility) */
  successChance?: number

  /**
   * Abstract result summary only.
   * This system does not model tactical turns, positions, animations, or per-ability playback.
   */
  result: 'success' | 'partial' | 'fail'
  reasons: string[]

  /** Optional per-agent simulation outputs for analytics and balancing. */
  agentPerformance?: AgentPerformanceOutput[]
  performanceSummary?: PerformanceMetricSummary
}

export interface WeeklyReportCaseSnapshot {
  caseId: Id
  title: string
  kind: CaseKind
  mode: CaseMode
  status: CaseStatus
  stage: number
  deadlineRemaining: number
  durationWeeks: number
  weeksRemaining?: number
  assignedTeamIds: Id[]
  performanceSummary?: PerformanceMetricSummary
  powerImpact?: PowerImpactSummary
  rewardBreakdown?: MissionRewardBreakdown
  missionResult?: MissionResult
  /** Canonical distortion state propagated for output/reporting. */
  distortion?: import('./shared/distortion').DistortionState[]
  /** Canonical knowledge state for this case (per team, if available). */
  knowledge?: Record<string, import('./knowledge').KnowledgeState>
  /** Canonical explanation of what was unknown, revealed, and remains uncertain. */
  revealExplanation?: string
  // Allow dynamic property access for sim/report compatibility
  [key: string]: unknown
}

export interface WeeklyReportTeamStatus {
  teamId: Id
  teamName?: string
  assignedCaseId?: Id
  assignedCaseTitle?: string
  avgFatigue: number
  fatigueBand?: FatigueBand
  /** SPE-99: deployed recovery mode when assigned to an in-progress case with fieldBase staging. */
  deployedRecoveryMode?: ExpeditionRecoveryMode
  /** SPE-99: human-readable recovery-mode line for weekly report legibility. */
  recoveryLegibility?: string
}

/** Structured report log entry emitted by the weekly simulation step. */
export type ReportNoteType =
  | 'case.resolved'
  | 'case.partially_resolved'
  | 'case.failed'
  | 'case.escalated'
  | 'case.spawned'
  | 'case.raid_converted'
  | 'case.aggregate_battle'
  | 'agent.training_completed'
  | 'production.queue_completed'
  | 'market.shifted'
  | 'market.transaction_recorded'
  | 'faction.standing_changed'
  | 'faction.unlock_available'
  | 'agency.containment_updated'
  | 'agency.cross_jurisdiction_coordination'
  | 'agency.hidden_cell_interference'
  | 'agency.status_upkeep_display'
  | 'system.week_delta'
  | 'system.recruitment_expired'
  | 'recruitment.candidate_departed'
  | 'system.recruitment_generated'
  | 'recruitment.scouting_initiated'
  | 'recruitment.scouting_refined'
  | 'recruitment.intel_confirmed'
  | 'system.party_cards_drawn'
  | 'system.escalation_consequence'
  | 'system.proxy_conflict'
  | 'system.protocol_contact'
  | 'system.anchor_instability'
  | 'directive.applied'
  // Add support.shortfall for fallout reporting
  | 'support.shortfall'
  | 'infiltration.awareness_complication'
  | 'infiltration.escalation_exposed'
  | 'infiltration.escalation_violent'
  | 'infiltration.cover_strain'
  | 'infiltration.weekly_encounter'
  | 'infiltration.leave_behind_tradeoff'
  | 'concealment.activated'
  | 'support.restored'
  | 'hub.opportunity'
  | 'hub.rumor'
  | 'system.equipment_recovered'
  | 'information_intake.verification'
  | 'information_intake.naming_hazard_cross_link'
  | 'information_intake.extranormal_cross_link'
  | 'information_intake.minor_anomaly_cross_link'
  | 'information_intake.unexplained_location_cross_link'
  | 'welfare_debt.accounting_cross_link'
  | 'coercive_protocol.integrated_health_reconciliation'
  | 'post_incident_review.follow_on'
  | 'post_incident_review.closeout_reward_payout'
  | 'public_disclosure.trust_outcome'
  | 'public_disclosure.segment_trust_divergence'
  | 'cognitive_hazard.simulation_trigger'
  | 'contribution_release.publish_queue_execution'
  | 'contribution_release.modifiable_data_pack_governance'
  | 'contribution_release.modifiable_data_pack_publish_enqueue'
  | 'visual_trigger_hazard.weekly_transition'
  | 'spe947_evaluator.weekly_transition'
  | 'spe956_participatory_channel.weekly_transition'
  | 'entity_welfare_reclassification.weekly_transition'
  | 'affiliation_person_status.weekly_progression'
  | 'pattern_source_series.weekly_transition'

export type ReportNoteMetadataValue =
  string | number | boolean | null | readonly string[] | readonly number[] | readonly boolean[]

export type ReportNoteMetadata = Record<string, ReportNoteMetadataValue>

export interface ReportNote {
  id: string
  content: string
  timestamp: number
  type?: ReportNoteType
  metadata?: ReportNoteMetadata
}

/**
 * Bounded set of seasons used by the shared campaign-calendar surface.
 * SPE-1071 slice 1: derivation only, no seasonal modifiers yet.
 */
export type CampaignSeason = 'spring' | 'summer' | 'autumn' | 'winter'

/**
 * Pure derivation of `GameState.week` into a typed campaign-date surface.
 * SPE-1071 slice 1: no month/lunar/anniversary semantics. `absoluteWeek`
 * matches `GameState.week` and is the single mutable source of truth.
 */
export interface CampaignDate {
  absoluteWeek: number
  year: number
  weekOfYear: number
  season: CampaignSeason
}

/**
 * Resolved calendar configuration. `weeksPerYear` mirrors
 * `GameConfig.weeksPerYear`; `weeksPerSeason` is derived (default 4 seasons
 * per year). Epoch defaults place absolute week 0 at Year 1, Week 1.
 * SPE-1071 slice 1.
 */
export interface CalendarConfig {
  weeksPerYear: number
  weeksPerSeason: number
  epochYear: number
  epochWeekOfYear: number
}

export interface WeeklyReport {
  week: number
  rngStateBefore: number
  rngStateAfter: number

  /**
   * Shared campaign-calendar date stamp (SPE-1071 slice 1). Optional so
   * legacy persisted reports remain valid; populated for new reports.
   * `date.absoluteWeek === week` by construction.
   */
  date?: CampaignDate

  /** Aggregate case-resolution outputs, not a combat transcript. */
  newCases: Id[]

  progressedCases: Id[]
  resolvedCases: Id[]
  failedCases: Id[]
  partialCases: Id[]

  unresolvedTriggers: Id[]
  spawnedCases: Id[]
  maxStage: number
  avgFatigue: number

  teamStatus: WeeklyReportTeamStatus[]
  caseSnapshots?: Record<Id, WeeklyReportCaseSnapshot>

  notes: ReportNote[]
}

export type WeeklyDirectiveId =
  'intel-surge' | 'recovery-rotation' | 'procurement-push' | 'lockdown-protocol'

export interface WeeklyDirectiveHistoryEntry {
  week: number
  directiveId: WeeklyDirectiveId
}

export interface WeeklyDirectiveState {
  selectedId: WeeklyDirectiveId | null
  history: WeeklyDirectiveHistoryEntry[]
}

export interface TrainingProgram {
  trainingId: string
  category?: string
  name: string
  description: string
  scope?: 'agent' | 'team'
  /** Minimum academy tier required before the program becomes queueable. */
  minAcademyTier?: number
  targetStat: StatKey
  statDelta: number
  durationWeeks: number
  fundingCost: number
  fatigueDelta: number
  /** Permanent bonus added to the agent's per-week recovery rate on completion. */
  recoveryBonus?: number
  /** Direct resilience training bonuses applied to derived stability stats. */
  stabilityResistanceDelta?: number
  stabilityToleranceDelta?: number
  relationshipDelta?: number
  trainedRelationshipDelta?: number
  certificationIds?: string[]
  requiredResearchIds?: string[]
}

export interface TrainingQueueEntry {
  id: Id
  trainingId: string
  trainingName: string
  scope: 'agent' | 'team'
  agentId: Id
  agentName: string
  teamId?: Id
  teamName?: string
  drillGroupId?: Id
  memberIds?: Id[]
  targetStat: StatKey
  statDelta: number
  startedWeek: number
  durationWeeks: number
  remainingWeeks: number
  fundingCost: number
  fatigueDelta: number
  recoveryBonus?: number
  stabilityResistanceDelta?: number
  stabilityToleranceDelta?: number
  /** Permanent stat bonus from academy tier, snapshotted at queue time. */
  academyStatBonus?: number
  relationshipDelta?: number
  trainedRelationshipDelta?: number
}

export type ProductionMaterialForm = 'bulk' | 'pellet'

export interface ProductionMaterialRequirement {
  materialId: string
  materialName: string
  quantity: number
  /** Form captured when Fabrication resolved this paid input. Legacy receipts omit it. */
  form?: ProductionMaterialForm
}

export interface ProductionQueueEntry {
  id: Id
  recipeId: string
  recipeName: string
  recipeDescription?: string
  outputItemId: string
  outputItemName: string
  outputQuantity: number
  inputSnapshotVersion?: 1
  inputMaterials?: ProductionMaterialRequirement[]
  startedWeek: number
  durationWeeks: number
  remainingWeeks: number
  fundingCost: number
  outputGradeId: EquipmentGradeId
  outputGradeVisibility: EquipmentGradeVisibility
  outputGradeExplanationCodes: EquipmentGradeFabricationExplanationCode[]
}

/** Historical costs for the whole completed batch, independent of remaining stock. */
export type FabricatedBatchInputs = readonly Readonly<
  ProductionMaterialRequirement & { form: ProductionMaterialForm }
>[]

export interface FabricatedEquipmentLot {
  readonly batchInputs?: FabricatedBatchInputs
  queueId: Id
  recipeId: string
  itemId: string
  quantity: number
  gradeId: EquipmentGradeId
  completedWeek: number
  /**
   * SPE-2846: units taken into exact ordinary-instance tracking from this lot.
   * Immutable production `quantity` remains the SPE-2800 receipt size; outstanding
   * remaining is quantity − recovery claims − trackedInstanceUnits.
   */
  trackedInstanceUnits?: number
}

export type FabricatedEquipmentLotRegistry = Record<Id, FabricatedEquipmentLot>

export interface EquipmentDeconstructionQueueEntry {
  id: Id
  itemId: string
  itemName: string
  pathId: EquipmentRecoveryPathId
  sourceGradeId: EquipmentGradeId
  sourceGradeVisibility: EquipmentGradeVisibility
  /** SPE-2800: immutable fabrication provenance for an explicitly selected batch unit. */
  sourceFabricationQueueId?: Id
  /** SPE-2830 / SPE-2841: immutable provenance for an explicitly selected equipment instance. */
  sourceEquipmentInstanceId?: Id
  /** Combat Stim recovery alone supplies the three resource snapshot fields below. */
  sourceEquipmentInstanceResourceId?: string
  sourceEquipmentInstanceCapacity?: number
  sourceEquipmentInstanceRemaining?: number
  sourceCondition: EquipmentRecoveryCondition
  outputMaterials: ProductionMaterialRequirement[]
  wasteQuantity: number
  startedWeek: number
  durationWeeks: number
  remainingWeeks: number
  explanationCodes: EquipmentGradeRecoveryExplanationCode[]
}

export interface EquipmentRecoveryOutcome {
  queueId: Id
  itemId: string
  pathId: EquipmentRecoveryPathId
  sourceGradeId: EquipmentGradeId
  /** SPE-2800: retained fabrication provenance; omitted for catalog-source recovery. */
  sourceFabricationQueueId?: Id
  /** SPE-2830 / SPE-2841: retained exact identity; ordinary recovery uses this field alone. */
  sourceEquipmentInstanceId?: Id
  /** Combat Stim recovery alone supplies the three resource snapshot fields below. */
  sourceEquipmentInstanceResourceId?: string
  sourceEquipmentInstanceCapacity?: number
  sourceEquipmentInstanceRemaining?: number
  sourceCondition: EquipmentRecoveryCondition
  outputMaterials: ProductionMaterialRequirement[]
  wasteQuantity: number
  completedWeek: number
}

export type EquipmentRecoveryOutcomeRegistry = Record<Id, EquipmentRecoveryOutcome>

export interface MarketState {
  week: number
  featuredRecipeId: string
  pressure: MarketPressure
  costMultiplier: number
  /**
   * Legacy import-only field — procurement listings are derived at read time and stripped on hydrate (SPE-448).
   */
  listings?: unknown[]
  /**
   * Campaign week when licensed-handling doctrine was last acknowledged (SPE-874 permit freshness).
   * When stale vs current `GameState.week`, controlled procurement that requires the desk is blocked.
   */
  licensedHandlingAttestationWeek?: number
}

export type CasePriority = 'critical' | 'high' | 'normal' | 'low'

export interface CaseQueueState {
  queuedCaseIds: Id[]
  priorities: Record<Id, CasePriority>
}

export type GameFlagValue = string | number | boolean

export interface PlayerProfileState {
  id: string
  displayName: string
  callsign?: string
  organization?: string
}

export interface GameLocationState {
  hubId: string
  locationId?: string
  sceneId?: string
  updatedWeek?: number
}

export interface SceneHistoryEntry {
  sceneId: string
  locationId: string
  week?: number
  outcome?: string
  tags?: string[]
}

export interface OneShotEventState {
  seen: boolean
  eventId?: string
  firstSeenWeek?: number
  source?: string
}

export type EncounterRuntimeStatus =
  'available' | 'active' | 'resolved' | 'locked' | 'hidden' | 'archived'
export type EncounterResolutionOutcome = 'success' | 'partial' | 'failed' | 'failure' | 'dismissed'

export interface EncounterRuntimeState {
  encounterId?: string
  status?: EncounterRuntimeStatus
  phase?: string
  startedWeek?: number
  resolvedWeek?: number
  latestOutcome?: EncounterResolutionOutcome
  lastResolutionId?: string
  followUpIds?: string[]
  hiddenModifierIds?: string[]
  revealedModifierIds?: string[]
  flags?: Record<string, boolean>
  lastUpdatedWeek?: number
}

export interface ProgressClockState {
  id: string
  label: string
  value: number
  max: number
  hidden?: boolean
  completedAtWeek?: number
}

export type RuntimeEventQueuePayloadValue = string | number | boolean | readonly string[]

export interface RuntimeQueuedEvent {
  id: string
  type: string
  targetId: string
  contextId?: string
  source?: string
  week?: number
  payload?: Record<string, RuntimeEventQueuePayloadValue>
}

export interface RuntimeEventQueueState {
  entries: RuntimeQueuedEvent[]
  nextSequence: number
}

export type DeveloperLogEventType =
  | 'tutorial.lifecycle'
  | 'flag.set'
  | 'flag.cleared'
  | 'one_shot.consumed'
  | 'route.selected'
  | 'choice.executed'
  | 'event_queue.enqueued'
  | 'event_queue.dequeued'
  | 'event_queue.cleared'
  | 'progress_clock.changed'
  | 'encounter.patched'
  | 'location.changed'
  | 'save.exported'
  | 'save.imported'
  | 'authoring.context_changed'

export type DeveloperLogDetailValue = string | number | boolean | readonly string[]

export interface DeveloperLogEvent {
  id: string
  week: number
  type: DeveloperLogEventType
  summary: string
  contextId?: string
  details?: Record<string, DeveloperLogDetailValue>
}

export interface GameUiDebugState {
  selectedLocationId?: string
  selectedSceneId?: string
  selectedCaseId?: string
  selectedTeamId?: string
  selectedAgentId?: string
  inspectorPanel?: string
  authoring?: {
    activeContextId?: string
    lastChoiceId?: string
    lastNextTargetId?: string
    lastFollowUpIds?: string[]
    updatedWeek?: number
  }
  debug: {
    enabled: boolean
    flags: Record<string, boolean>
    eventLog?: DeveloperLogEvent[]
    nextEventSequence?: number
  }
}

export interface RuntimeState {
  /** SPE-2918: optional versioned tutorial progress; legacy saves stay unbound. */
  tutorials?: import('./tutorialPersistence').TutorialRuntimeState
  player: PlayerProfileState
  globalFlags: Record<string, GameFlagValue>
  oneShotEvents: Record<string, OneShotEventState>
  currentLocation: GameLocationState
  sceneHistory: SceneHistoryEntry[]
  encounterState: Record<string, EncounterRuntimeState>
  progressClocks: Record<string, ProgressClockState>
  eventQueue: RuntimeEventQueueState
  ui: GameUiDebugState
}

export type FacilityCategory = string
export type FacilityStatus =
  'available' | 'constructing' | 'inspecting' | 'active' | 'upgrading' | 'inactive' | 'locked'

export interface FacilityEffect {
  researchSlots?: number
  researchSpeedMultiplier?: number
  dataPoolPerWeek?: number
  materialsPoolPerWeek?: number
  trainingSlots?: number
  recoveryThroughput?: number
  [key: string]: number | undefined
}

export interface FacilityInstance {
  facilityId: string
  category: FacilityCategory
  level: number
  maxLevel?: number
  status: FacilityStatus
  effects: FacilityEffect
  upgradeInProgress?: boolean
  upgradeStartedWeek?: number
  upgradeCompleteWeek?: number
  pendingEffectDeltas?: FacilityEffect
  lifecycleHistory?: import('./facilityLifecycle').FacilityLifecycleHistory
  /** SPE-3381: phased decommissioning coordinator state (optional). */
  decommissioning?: import('./facilityDecommissioning').FacilityDecommissioningState
}

export interface FacilityUpgradeMetadata {
  costMoney: number
  costMaterials?: number
  buildWeeks: number
  effectDeltas: FacilityEffect
  requirements?: {
    requiredResearchIds?: string[]
    requiredFacilityLevels?: Array<{ facilityId: string; level: number }>
  }
}

export interface FacilityState {
  facilities: Record<string, FacilityInstance>
}

/**
 * SPE-3388: one durable facility-supported capability unlock.
 * Effective ready, degraded, and suspended use is derived and is not stored here.
 */
export interface FacilityCapabilityUnlock {
  capabilityId: 'capability:alert_timing'
  liability: 'dangerous_use'
  acquiredWeek: number
}

export type FundingCategory =
  | 'weekly_income'
  | 'resolution_reward'
  | 'failure_penalty'
  | 'unresolved_penalty'
  | 'market_transaction'
  | 'facility_upgrade'
  | 'operating_cost'
  | 'inventory_holding_cost'
  | (string & {})

export interface FundingHistoryRecord {
  week: number
  delta: number
  reason: FundingCategory | string
  sourceId?: string
}

export interface ProcurementBacklogEntry {
  requestId: string
  itemId: string
  quantity: number
  status: 'pending' | 'fulfilled' | 'cancelled'
  requestedWeek: number
  fulfilledWeek?: number
  cost: number
  blockedReason?: string
  /** SPE-2319: market listing that originated a delayed supplier order (fulfillment lookup). */
  listingId?: string
  /** SPE-2319: supplier lead time in campaign weeks (defaults to calibration when omitted). */
  delayWeeks?: number
  /** Unworked logistics-post windows for this supplier order; omitted on legacy orders. */
  haulingWeeksRemaining?: number
}

export interface FundingState {
  funding: number
  fundingBasePerWeek: number
  fundingPerResolution: number
  fundingPenaltyPerFail: number
  fundingPenaltyPerUnresolved: number
  budgetPressure: number
  constrained?: boolean
  severeConstraint?: boolean
  fundingHistory: FundingHistoryRecord[]
  procurementBacklog: ProcurementBacklogEntry[]
  /**
   * SPE-1703a: bounded additive strain on `budgetPressure` recompute when the courier shell
   * front collapses (one-shot agency consequence; not a debt simulator).
   */
  courierShellBudgetPressureDebt?: number
}

export type ResearchUnlockCategory =
  'intel_tool' | 'facility' | 'training' | 'equipment' | 'contract' | (string & {})

export interface ResearchUnlock {
  id: string
  label: string
  category: ResearchUnlockCategory
  description?: string
}

export type ResearchProjectStatus =
  'locked' | 'available' | 'queued' | 'active' | 'completed' | 'blocked'

export interface ResearchProject {
  projectId: string
  label?: string
  category?: string
  status: ResearchProjectStatus
  costTime: number
  costData: number
  costMaterials: number
  progressTime?: number
  progressData?: number
  progressMaterials?: number
  startedWeek?: number
  completedWeek?: number
  lastUpdatedWeek?: number
  requiredResearchIds?: string[]
  requiredFacilityLevels?: Array<{ facilityId: string; level: number }>
  blockedReasons?: string[]
  unlocks: ResearchUnlock[]
}

export interface ResearchState {
  projects: Record<string, ResearchProject>
  activeProjectIds: string[]
  queuedProjectIds: string[]
  completedProjectIds: string[]
  availableProjectIds: string[]
  blockedProjectIds: string[]
  researchSlots: number
  researchSpeedMultiplier: number
  researchDataPool: number
  researchMaterialsPool: number
  /** SPE-2706: closed week of last applied hidden-cell research rollback (idempotency). */
  lastHiddenCellRollbackWeek?: number
  /** SPE-2706: project targeted by last applied research rollback. */
  lastHiddenCellRollbackProjectId?: string
  /** SPE-2706: progressTime weeks removed by last applied research rollback. */
  lastHiddenCellRollbackAmount?: number
}

export type AgentAttritionStatus = 'active' | 'at_risk' | 'temporarily_unavailable' | 'lost'
export type AgentAttritionCategory =
  'injury_exit' | 'burnout' | 'temporary_leave' | 'disciplinary' | 'unknown'

export interface AgentAttritionState {
  attritionStatus: AgentAttritionStatus
  attritionCategory?: AgentAttritionCategory
  attritionSinceWeek?: number
  returnEligibleWeek?: number
  lossReasonCodes: string[]
  replacementPriority: number
  retentionPressure: number
}

export interface ReplacementPressureState {
  replacementPressure: number
  staffingGap: number
  activeLossCount: number
  criticalRoleLossCount: number
  replacementBacklog?: unknown[]
  temporaryUnavailableCount?: number
  activeUnavailableCount?: number
  constrained?: boolean
  severeConstraint?: boolean
  deploymentTriagePenalty?: number
  deploymentSetupDelayWeeks?: number
  recoveryThroughputPenalty?: number
  teamRecoveryPressurePenalty?: number
  recruitmentPriorityBand?: 'stable' | 'elevated' | 'critical'
  reasonCodes?: string[]
}

/** SPE-282: Bounded sustained-deployment momentum for attrition challenge continuity (chapter-break reset). */
export interface DeploymentMomentumState {
  stacks: number
  lastChangeWeek?: number
  lastSummary?: string
}

export interface SupportStaffSummary {
  admin: number
  logistics: number
  medical: number
  intel: number
  total: number
  pressure: number
}

export type MajorIncidentStrategy =
  'aggressive' | 'balanced' | 'cautious' | 'rapid_response' | 'containment_first' | 'risk_accepting'
export type MajorIncidentProvisionType = string
export type RecruitmentFunnelStage = import('./recruitment/types').RecruitmentFunnelStage
export type CertificationState = import('./agent/models').CertificationState

export interface MajorIncidentRewardItem {
  itemId: string
  label: string
  quantity: number
}

export interface ActiveMajorIncidentRuntime {
  incidentId?: string
  archetypeId?: string
  name?: string
  description?: string
  strategy: MajorIncidentStrategy
  provisions: MajorIncidentProvisionType[]
  durationWeeks: number
  requiredTeams: number
  difficulty: number
  riskLevel?: ContractRiskLevel
  stage?: number
  rewards?: {
    materials?: ContractMaterialDrop[]
    gear?: MajorIncidentRewardItem[]
    progressionUnlocks?: string[]
    rumors?: Array<{
      description: string
      hiddenLootModifiers?: MajorIncidentRewardItem[]
    }>
  }
  modifiers?: ContractModifier[]
  rumor?: {
    description: string
    hiddenLootModifiers?: MajorIncidentRewardItem[]
  }
  rewardPreview?: unknown
  [key: string]: unknown
}

export interface MissionFatalityRecord {
  agentId: string
  agentName?: string
  damage?: number
  reason?: string
}

// ── SPE-687: Harvested-mind loadouts ─────────────────────────────────────────
// Compact predator-power layer. Hostiles that consume high-value minds gain
// victim-specific capabilities stored as a bounded loadout. Reserve organ slots
// allow swapping the active toolkit. Institution funnels mature and sort victims
// for harvest without direct hunting.

/** Identifies the type of harvested victim that produced a capability set. */
export type HarvestSourceId =
  | 'academic' // scholar, researcher — grants perception, cognitive reach
  | 'mystic' // occult practitioner — grants ward manipulation, remote sense
  | 'engineer' // technical expert — grants structural exploitation, trap bypass
  | 'soldier' // combat-trained — grants melee and formation awareness bonuses
  | 'administrator' // bureaucratic/institutional — grants social infiltration, cover depth

/** One slot in a hostile's reserve organ store. */
export interface ReserveOrganSlot {
  /** Position index in the reserve array (0-based, max 3). */
  slotIndex: number
  /** The victim type whose organ is stored here. */
  sourceId: HarvestSourceId
  /** Whether this slot currently holds a preserved organ (false = empty/spent). */
  occupied: boolean
}

/** Runtime loadout derived from harvested minds. Attached to a hostile unit. */
export interface HarvestedMindLoadout {
  /** The victim type currently driving the active capability set. Null = no harvest yet. */
  activeSourceId: HarvestSourceId | null
  /** Up to 3 preserved reserve slots for toolkit swapping. */
  reserveSlots: ReserveOrganSlot[]
  /** Resolved capability IDs derived from activeSourceId at creation/swap time. */
  derivedCapabilityIds: string[]
  /** Opaque seed string used to deterministically resolve capabilities. */
  seedKey: string
}

/** Cultivation stages an institution funnel passes through. */
export type InstitutionFunnelStage = 'recruiting' | 'maturing' | 'sorting' | 'harvesting'

/** Tracks the state of a predatory institution that matures victims for harvest. */
export interface InstitutionFunnelState {
  /** Template ID of the institution (e.g. 'academy_front', 'clinic_front'). */
  templateId: string
  /** Current cultivation stage. */
  stage: InstitutionFunnelStage
  /** Number of matured candidates currently in the victim pool. */
  victimPoolSize: number
  /** Opaque seed string for deterministic stage resolution. */
  seedKey: string
}

// ── end SPE-687 types ─────────────────────────────────────────────────────────

export type {
  CaseEscalationTrigger,
  CaseSpawnTrigger,
  OperationEventPayloadMap,
  OperationEventSourceSystem,
  OperationEventType,
  OperationEvent,
} from './events/types'

export interface GameConfig {
  maxActiveCases: number

  /** Maximum number of agents that can be in training simultaneously. Increased by academyTier. */
  trainingSlots: number

  /** Threshold "near miss" window (points). */
  partialMargin: number

  /** Stage multiplier per stage (>0). */
  stageScalar: number

  /** Unlocks higher-pressure configuration options like attrition mode. */
  challengeModeEnabled: boolean

  /**
   * Duration model: `attrition` opts into cross-session operative attrition continuity
   * (SPE-281) for the same persistence path as the rest of `GameState`; `capacity` does not.
   * Hydration coerces `attrition` back to `capacity` when `challengeModeEnabled` is false.
   */
  durationModel: 'capacity' | 'attrition'
  attritionPerWeek: number

  /** Probability curve steepness (defaults unspecified). */
  probabilityK: number

  /** Coordination penalty per extra team in raids (defaults unspecified). */
  raidCoordinationPenaltyPerExtraTeam: number

  /** Calendar length used for derived Year/Week display. */
  weeksPerYear: number

  /** Simple weekly budget model (income + outcome deltas). */
  fundingBasePerWeek: number
  fundingPerResolution: number
  fundingPenaltyPerFail: number
  fundingPenaltyPerUnresolved: number

  /** Containment momentum model (outcomes + decay). */
  containmentWeeklyDecay: number
  containmentDeltaPerResolution: number
  containmentDeltaPerFail: number
  containmentDeltaPerUnresolved: number

  /** Clearance progression thresholds by cumulative score, ascending. */
  clearanceThresholds: number[]

  /**
   * SPE-1070 slice 1: agency-wide substance policy for off-duty coping behavior.
   * Optional; defaults to 'permitted' at read time — no save migration required.
   * - 'permitted': coping yields full fatigue/morale relief.
   * - 'restricted': coping yields relief but emits a misconduct event.
   * - 'prohibited': coping yields no relief, applies a morale penalty, and emits a misconduct event.
   */
  substancePolicy?: 'permitted' | 'restricted' | 'prohibited'
}

/** Canonical agency progression state for new development. */
export interface AgencyState {
  containmentRating: number
  clearanceLevel: number
  funding: number
  /**
   * Canonical support pool: available support staff/capacity for operations this week.
   * Bounded, deterministic, and consumed by operations. Restored by hub/campaign actions.
   */
  supportAvailable?: number
  /**
   * Canonical maintenance specialist pool: available capacity for equipment recovery this week.
   * Each damaged item or recovery job consumes 1 maintenance specialist per week.
   */
  maintenanceSpecialistsAvailable?: number
  /**
   * SPE-2710: closed week when hidden-cell infrastructure compromise last drained maintenance capacity.
   * Paired with lastHiddenCellInfrastructureCompromiseAmount for per-week idempotency.
   */
  lastHiddenCellInfrastructureCompromiseWeek?: number
  /** SPE-2710: specialists drained on lastHiddenCellInfrastructureCompromiseWeek. */
  lastHiddenCellInfrastructureCompromiseAmount?: number
  /**
   * SPE-2714: cumulative abstract covert-cell growth level (0–20).
   * Not a per-cell entity count — pressure intensity only.
   */
  hiddenCellCovertGrowthLevel?: number
  /**
   * SPE-2714: cumulative intelligence-driven detection-narrowing progress (0–100).
   * Maps to vague/regional/sector/imminent bands; no location truth.
   */
  hiddenCellDetectionNarrowing?: number
  /**
   * SPE-2714: closed week when covert growth / detection narrowing last applied.
   * Paired with lastHiddenCellCovertGrowthAmount / lastHiddenCellDetectionNarrowingAmount.
   */
  lastHiddenCellCovertGrowthWeek?: number
  /** SPE-2714: growth points applied on lastHiddenCellCovertGrowthWeek. */
  lastHiddenCellCovertGrowthAmount?: number
  /** SPE-2714: narrowing points applied on lastHiddenCellCovertGrowthWeek. */
  lastHiddenCellDetectionNarrowingAmount?: number
  /**
   * SPE-2718: closed week when status upkeep / public-display adequacy was last assessed.
   * Captured from pre-operating-cost funding (advanceWeek clamps post-cost funding to ≥ 0).
   */
  lastStatusUpkeepWeek?: number
  /** SPE-2718: adequacy band for lastStatusUpkeepWeek. */
  lastStatusUpkeepBand?: 'maintained' | 'underfunded' | 'neutral'
  /** SPE-2718: funding available before operating cost on lastStatusUpkeepWeek. */
  lastStatusUpkeepFundingBefore?: number
  /** SPE-2718: SPE-28 operating-cost amount assessed on lastStatusUpkeepWeek. */
  lastStatusUpkeepOperatingCost?: number
  protocolSelectionLimit?: number
  activeProtocolIds?: string[]
  /**
   * True if command-coordination friction was active this week (bounded, deterministic, for fallout/penalty).
   */
  coordinationFrictionActive?: boolean
  /**
   * Optional surfaced reason for coordination friction (for report output).
   */
  coordinationFrictionReason?: string
  progressionUnlockIds?: string[]
  fundingState?: FundingState
  /**
   * SPE-1703a: single courier-service shell front (no catalog). Undefined when never opened.
   */
  courierShellFront?: CourierShellFrontState
}

/** SPE-1703a: agency-level courier desk shell (bounded, deterministic weekly P&L). */
export type CourierShellFrontExposureBand = 'low' | 'elevated'

export interface CourierShellFrontState {
  type: 'courierShell'
  status: 'active' | 'strained' | 'collapsed'
  startedWeek: number
  startupCostPaid: number
  lastResolvedWeek?: number
  lastNet?: number
  exposureBand: CourierShellFrontExposureBand
  collapseReason?: 'overstretched'
}

// ── SPE-93: External support reliability and trust state ──────────────────────

/**
 * Class of external support asset. Only 'contractor' is used in the live path for this pass.
 * Other classes are defined here for future bounded expansion without type changes.
 */
export type ExternalSupportAssetClass = 'contractor' | 'informant' | 'auxiliary' | 'defector'

/**
 * Trust band derived from reliability at read time — never stored separately.
 * high ≥ 70 | moderate ≥ 40 | degraded ≥ 15 | failed < 15
 */
export type ExternalAssetTrustBand = 'high' | 'moderate' | 'degraded' | 'failed'

/**
 * An agency-side external support asset with explicit reliability state.
 * NOT deployable as a squad member — support-layer only.
 */
export interface ExternalSupportAsset {
  id: string
  label: string
  assetClass: ExternalSupportAssetClass
  /** 0–100. Drives trust band and downstream outcome modifiers deterministically. */
  reliability: number
  tags: string[]
  /** Optional free-text reason for the last reliability change, for report surfacing. */
  lastDriftReason?: string
  /** SPE-2722: campaign week of the last applied authority-backed faction consequence. */
  lastAuthorityConsequenceWeek?: number
}

// ── SPE-109: District time-cadence encounter scheduling ──────────────────────
/**
 * Baseline traffic state for a district at a specific time band.
 * Deterministic, composed from baseline + rare event overlays.
 */
export interface TrafficSnapshot {
  /** Baseline population count (absolute, not percentage). */
  baselinePopulation: number
  /** Witness density modifier (0-1, where 1 is maximum witness presence). */
  witnessModifier: number
  /** Visibility modifier applied to covert operations (0-1, where 0 is invisible). */
  visibilityModifier: number
  /** Whether this time-state confers a covert advantage to hidden actors. */
  covertAdvantage: boolean
  /** Applied event overlays, for audit trail. */
  appliedEvents: string[]
  /** Seed used for deterministic reproducibility. */
  seedKey: string
}

/**
 * Encounter-generation context derived from district identity and time band.
 * Shapes case weighting, escalation modifiers, and authority response.
 */
export interface EncounterContext {
  /** District ID. */
  districtId: string
  /** Time band ID. */
  timeBandId: string
  /** Encounter family tags to bias case selection (e.g., ["cult_activity", "supernatural"]). */
  encounterFamilyTags: string[]
  /** Escalation rule modifiers (e.g., {"stage_delta": 0.5, "pressure_weight": 1.2}). */
  escalationModifiers: Record<string, number>
  /** Authority response profile (e.g., "rapid_response", "slow_reaction", "corruption"). */
  authorityResponseProfile: string
}

/**
 * Public traffic profile for a single time band (Dawn, Morning, Afternoon, Evening, Night).
 */
export interface TimeBandProfile {
  id: string
  label: string
  /** Baseline population state at this time band. */
  baselinePopulation: number
  /** Witness density (0-1). */
  witnessModifier: number
  /** Visibility (0-1, where 0 is darkness). */
  visibilityModifier: number
  /** Whether this time band confers covert advantage. */
  covertAdvantage?: boolean
}

/**
 * District profile: encounters, escalation, authority response, and time-band overrides.
 */
export interface DistrictProfile {
  id: string
  label: string
  /** Case encounter families biased by district (e.g., ["feral_pack", "criminal"]). */
  encounterFamilyTags: string[]
  /** Escalation modifiers specific to this district. */
  escalationModifiers: Record<string, number>
  /** Authority response archetype. */
  authorityResponseProfile: string
  /** Optional time-band overrides (e.g., Night in Outskirts = lowered witness). */
  timeBandOverrides?: Record<string, Partial<TimeBandProfile>>
}

/**
 * Rare event overlay applied on top of baseline traffic.
 */
export interface RareEventOverlay {
  id: string
  label: string
  /** Districts this event affects. */
  appliesTo: string[]
  /** When present, apply only during this authored time band. */
  timeBandId?: string
  /** Week range this event is active. */
  startWeek: number
  endWeek: number
  /** Traffic modifiers (additive or override). */
  trafficModifier: {
    populationDelta?: number
    witnessModifier?: number
    visibilityModifier?: number
  }
  /** Encounter family bias (combines with district baseline). */
  encounterFamilyBias?: string[]
  /** Seed key for deterministic application. */
  seedKey: string
}

/**
 * Complete district-time schedule for a settlement.
 * Optional in GameState; when present, drives encounter generation.
 */
export interface DistrictScheduleState {
  /** Absent on saves whose districts and time bands used the campaign RNG. */
  selectorVersion?: 'district-window.v1'
  /** Settlement ID (typically "haven" for MVP). */
  settlementId: string
  /** District definitions. */
  districts: Record<string, DistrictProfile>
  /** Time band definitions. */
  timeBands: Record<string, TimeBandProfile>
  /** Active rare events. */
  events: RareEventOverlay[]
}
// ── end SPE-109 types ────────────────────────────────────────────────────────

/** SPE-1734: Auditable source for a ledger history row (single-player coarse grain). */
export type CampaignSettingHistorySource = 'seed' | 'migration' | 'player' | 'system'

/** SPE-1734: Compact operational header shared across contracts and summaries. */
export interface CampaignOperationalProfile {
  organizationName: string
  homeBaseId: string
  homeBaseLabel: string
  operationalRegionId: string
  operationalRegionLabel: string
  majorHookSummary: string
  doctrineLabel: string
  toneScopeLabel: string
}

/** SPE-1734: Bounded display of an active run-state modifier. */
export interface CampaignRunStateModifier {
  id: string
  label: string
  value: string
}

/** SPE-1734: Toggle for a named deterministic module slice. */
export interface CampaignModuleToggle {
  moduleId: string
  label: string
  enabled: boolean
}

/** SPE-1734: Effective-period history row for a setting id. */
export interface CampaignSettingHistoryEntry {
  id: string
  settingId: string
  value: string
  effectiveFromWeek: number
  changedAtWeek: number
  source: CampaignSettingHistorySource
  note?: string
}

/** SPE-1734: Stored compatibility expectations for enabled module sets. */
export interface CampaignLedgerCompatibilitySnapshot {
  compatible: boolean
  notes: readonly string[]
  warnings: readonly string[]
}

/** SPE-1734: Canonical campaign rules / profile ledger (read-only in first slice). */
export interface CampaignLedgerState {
  profile: CampaignOperationalProfile
  activeRulesProfileId: string
  activeRulesProfileLabel: string
  runStateModifiers: CampaignRunStateModifier[]
  moduleToggles: CampaignModuleToggle[]
  settingHistory: CampaignSettingHistoryEntry[]
  compatibility: CampaignLedgerCompatibilitySnapshot
  /**
   * SPE-3172: managerial persona (presentation only).
   * Kept separate from CampaignOperationalProfile organization fields.
   * Absent/malformed input hydrates to anonymous via `sanitizeCampaignCommandIdentity`.
   * Always present after `sanitizeCampaignLedger` / `createSeedCampaignLedger`.
   */
  commandIdentity: CampaignCommandIdentityState
  /**
   * SPE-3044: selected difficulty profile binding.
   * Absent on legacy saves → Cozy 1.0× via resolver (SPE-2898 stable baseline).
   */
  difficultyProfile?: {
    profileId: DifficultyProfileId
    profileVersion: string
    custom?: CustomDifficultyOverrides | null
  }
  /**
   * SPE-3397: selected scenario definition binding.
   * Absent on legacy saves → no scenario initialization snapshot (callers bind explicitly).
   * Bound definitionVersion must not silently follow a newer live preset (SPE-2898).
   */
  scenarioDefinition?: ScenarioDefinitionBinding
  /**
   * SPE-3293: shared-universe canon release binding.
   * Absent/malformed → explicit legacy_unbound (never invents latest release).
   */
  sharedUniverseCanonRelease?: SharedUniverseCanonReleaseBinding
}

export interface GameState {
  /**
   * SPE-3459: optional isolated scenario run packet under SPE-77.
   * Absent on ordinary campaigns. Never commits outcomes into campaign progression.
   */
  isolatedScenarioRun?: IsolatedScenarioRunState
  /** SPE-3181: authoritative saved recurring containment requirements by subject + requirement. */
  containmentRequirementStates?: ContainmentRequirementRegistry
  /** Canonical legitimacy/access state for bounded gating (SPE-53 legitimacy pass) */
  legitimacy?: LegitimacyState
  /**
   * Crisis procurement (SPE-1524): campaign week when emergency gray-market waiver was granted.
   * When equal to `week`, sanctioned posture may temporarily access the gray-market broker packet.
   */
  emergencyGrayMarketWaiverWeek?: number
  /**
   * SPE-1184: running count of emergency gray-market waiver grants (precedent / selective-exception accumulation).
   */
  emergencyGrayMarketWaiverPrecedentCount?: number
  week: number
  rngSeed: number
  rngState: number

  gameOver: boolean
  gameOverReason?: string

  directiveState: WeeklyDirectiveState

  agents: Record<Id, Agent>
  staff: Record<Id, StaffData>
  candidates: Candidate[]
  /** Compatibility alias for the weekly recruitment pipeline. Mirrors `candidates`. */
  recruitmentPool?: Candidate[]
  teams: Record<Id, Team>
  cases: Record<Id, CaseInstance>

  templates: Record<string, CaseTemplate>
  reports: WeeklyReport[]
  events: OperationEvent[]
  operationNoticeStates?: OperationNoticeStates
  /**
   * SPE-2741: canonical offscreen rival-expedition packets keyed by embedded expedition id.
   * Hydration and runtime normalization drop malformed siblings and preserve stable key order.
   */
  rivalExpeditionProgressPackets?: RivalExpeditionProgressRegistry
  /**
   * SPE-2741: canonical coarse rival-expedition clue signals keyed by deterministic clue id.
   * Exact hidden progress counters and pressure inputs do not enter this collection.
   */
  rivalExpeditionClues?: RivalExpeditionClueRegistry
  /**
   * SPE-3017: canonical historical-route replay records keyed by embedded event id.
   * Hydration validates frozen SPE-3009 route arrays fail-closed and never invents edges.
   */
  historicalRouteReplays?: HistoricalRouteReplayRegistry
  /**
   * SPE-3024 / SPE-3033: authored SPE-1605 calendar (`absolute_week`) and interaction
   * start-condition candidates for historical-route replay activation. Legacy omit
   * hydrates empty; malformed siblings drop independently.
   */
  historicalRouteReplayActivationCandidates?: HistoricalRouteReplayActivationCandidateList
  /**
   * SPE-3027: multi-site SPE-1392 historical-route memory graphs keyed by `siteId`.
   * Fail-closed hydrate; legacy omit is `{}`. SPE-3024 calendar activation reads this registry.
   */
  historicalRouteMemoryGraphs?: HistoricalRouteMemoryGraphRegistry
  /**
   * SPE-3024 legacy single activation graph. Dual-read on hydrate only: folds into
   * `historicalRouteMemoryGraphs` under `graph.siteId` when that site is absent.
   * Canonical output omits this field after SPE-3027 normalize/hydrate.
   */
  historicalRouteMemoryGraph?: HistoricalRouteMemoryGraph
  /**
   * SPE-2747: canonical workshop work orders keyed by embedded work-order ID.
   * Static SPE-2083 department definitions are never persisted in this map.
   */
  departmentWorkshopWorkOrders?: DepartmentWorkshopWorkOrderRegistry
  /** SPE-1096: designation issued at starter case intake. */
  caseWorkshopCommand?: import('./caseWorkshopCommand').CaseWorkshopCommand
  /**
   * SPE-2747: canonical per-department workshop snapshots keyed by department ID.
   * Hydration drops malformed or cross-department duplicate siblings independently.
   */
  departmentWorkshopSnapshots?: DepartmentWorkshopSnapshotRegistry
  /**
   * SPE-1028 completion bridge: immutable receipt for each completed workshop
   * order. This remains a no-modifier downstream outcome, not a case mutation.
   */
  departmentWorkshopCompletionOutcomes?: DepartmentWorkshopCompletionOutcomeRegistry
  /**
   * SPE-1028 unsafe secondary-incident consume markers keyed by work-order ID →
   * spawned case ID. First write wins across week-close replay and save/load.
   */
  departmentWorkshopUnsafeSecondaryIncidents?: DepartmentWorkshopUnsafeSecondaryIncidentRegistry
  /** SPE-2757: case-owned prerequisite-processing envelopes keyed by work-order ID. */
  caseScopedPrerequisiteProcessingOrders?: CaseScopedPrerequisiteProcessingOrderRegistry
  caseScopedPrerequisiteProcessingReservations?: CaseScopedPrerequisiteProcessingReservationRegistry
  /** SPE-2761: durable explicit failed/cancelled proof keyed by prerequisite work-order ID. */
  caseScopedPrerequisiteProcessingTerminalSignals?: CaseScopedPrerequisiteProcessingTerminalSignalRegistry
  /**
   * SPE-2720: persisted authority relationship graph plus bounded week-close mutation history.
   * Optional for direct legacy states; hydration supplies a canonical empty foundation.
   */
  authorityGraphState?: AuthorityGraphState
  /** District time-cadence schedule (SPE-109). When present, drives encounter generation. */
  districtScheduleState?: DistrictScheduleState
  /** Agency-side external support assets with reliability/trust state (SPE-93). */
  externalSupportAssets?: Record<string, ExternalSupportAsset>
  /** Historical snapshots of relationship values for trend analysis and chemistry prediction. */
  relationshipHistory?: RelationshipSnapshot[]
  inventory: Record<string, number>
  /**
   * SPE-2887 / SPE-1027: named spare-part facility stockpile keyed by SPE-2861 SparePartId.
   * Distinct from catalog `inventory`. Omit hydrates empty. Consume drops a key at 0.
   */
  facilityStockpile?: FacilityStockpile
  /**
   * SPE-2889 / SPE-1027: department-local input/output staging keyed by SPE-2083 department id.
   * Sibling of `facilityStockpile`, not mixed into spare-part qty. Omit hydrates empty.
   * Adjacent both axes feeds SPE-2775 week-close throughput (2 work units).
   */
  departmentLocalStaging?: DepartmentLocalStaging
  /**
   * SPE-3113 / SPE-3115 / SPE-3116 / SPE-1052: optional specialist operator slots
   * for the SPE-3112 workshop week-close feed. Valid saved lists (including empty)
   * replace the authored production fixture at the projector call. Omit /
   * malformed hydrate absent so campaign `records_review` keeps the production
   * fixture. Empty present list still stalls. SPE-3115 / SPE-3116 may materialize
   * one `archive_analyst` slot from a mapped `investigator` or `analysis` staff
   * when the field is still absent (agent-then-staff); they never write `[]` for
   * “no match.” Not a new department-task pair.
   */
  specialistOperatorSlots?: readonly SpecialistOperatorSlot[]
  /**
   * SPE-2986 / SPE-1052: optional authored facility layout snapshot (archetype, zone
   * adjacencies, morale/oversight/room space sets, containment mode). Not SPE-2889
   * staging and not a CAD graph. Omit hydrates absent. SPE-3119 reads room count at week-close.
   */
  facilityLayoutSnapshot?: FacilityLayoutSnapshot
  /** SPE-3119: canonical accrued expansion debt and closed-week replay guard. */
  facilityMaintenanceState?: FacilityMaintenanceState
  /** SPE-3292: successful per-staff weekly maintenance-conversion eligibility receipts. */
  facilityMaintenanceConversionReceipts?: MaintenanceConversionLedger
  /** SPE-3291: canonical staff-capacity commitments and retained displacement receipts. */
  staffTimeAllocations?: StaffTimeLedger
  /** SPE-3184: dedicated owner-supplied facility repair budget; no implicit conversion or refill. */
  facilityMaintenanceRecoveryResources?: FacilityMaintenanceRecoveryResources
  /**
   * SPE-2890 / SPE-1027: access-controlled storage-class placement keyed by authored class id.
   * Sibling of `facilityStockpile`, not mixed into spare-part qty. Omit hydrates empty.
   * Handle fail-closes uncleared staff or wrong-zone routing; success stamps the allowed zone.
   */
  facilityStockPlacement?: FacilityStockPlacement
  /**
   * SPE-2891 / SPE-1027: perishable stock condition keyed by authored spoilage stock id.
   * Sibling of `facilityStockpile`, not mixed into spare-part qty or placement. Omit hydrates empty.
   * Incorrect storage stamps reagent `degraded` and neighbor `contaminated`.
   */
  facilityStockCondition?: FacilityStockCondition
  /**
   * SPE-2892 / SPE-1027: emergency caches keyed by authored cache id to a cache zone.
   * Sibling of `facilityStockpile`, not mixed into spare-part qty, placement, or condition.
   * Omit hydrates empty. Salt cache at the matching danger zone improves live-incident timing.
   */
  facilityEmergencyCaches?: FacilityEmergencyCaches
  /**
   * SPE-2895 / SPE-1027: authored overflow keyed by overflow node id to `overflowing`.
   * Sibling of `facilityStockpile`, not mixed into spare-part qty, placement, condition, or caches.
   * Omit hydrates empty. Evidence-cage overflow resolves to a blocked access penalty.
   */
  facilityStockOverflow?: FacilityStockOverflow
  /**
   * SPE-2896 / SPE-1027: authored quantity/reserve/outflow preparedness snapshots by stock id.
   * Sibling of `facilityStockpile`, not mixed into spare-part qty, placement, condition, caches,
   * or overflow. Omit hydrates omitted; resolve derives prepared/stockout pressure read-only.
   */
  facilityStockPreparedness?: FacilityStockPreparedness
  /**
   * SPE-2897 / SPE-1027: authored counterfeit protection goods keyed by protection item id.
   * Sibling of `facilityStockpile`, not mixed into stock qty or preparedness snapshots.
   * Omit hydrates omitted; counterfeit filters resolve failed protection and false reassurance.
   */
  facilityProtectionGoods?: FacilityProtectionGoods
  /**
   * SPE-2911 / SPE-1027: authored restricted-object component-set custody/release.
   * Sibling of `facilityStockpile` and `facilityProtectionGoods`, not mixed into stock qty,
   * placement, condition, caches, overflow, preparedness, or protection goods.
   * Omit hydrates omitted; `stored` does not authorize `testing`.
   */
  facilityRestrictedObjectRelease?: FacilityRestrictedObjectRelease
  /**
   * SPE-3188: temporary restricted-asset field checkout / verified-return transactions.
   * Sibling of `facilityRestrictedObjectRelease`; does not duplicate inventory, location,
   * or SPE-2911 custody/release mode ownership. Omit hydrates omitted.
   */
  facilityRestrictedAssetCheckouts?: FacilityRestrictedAssetCheckouts
  /**
   * SPE-3189: durable outbound screen hold / secondary-screen transactions.
   * Sibling of zoning (SPE-292) and restricted-asset checkout (SPE-3188); does not
   * mutate inventory, quarantine storage, or exposure-duty state. Omit hydrates omitted.
   */
  facilityOutboundScreenHolds?: FacilityOutboundScreenHolds
  /**
   * SPE-3439: durable same-site secure contained-subject transfer transactions.
   * Coordination stages only; does not teleport subjects, invent custody/location
   * truth, or duplicate SPE-3177 / SPE-3189 / SPE-2995 / SPE-1892 ownership.
   * Omit hydrates omitted.
   */
  facilitySecureContainedSubjectTransfers?: FacilitySecureContainedSubjectTransfers
  /**
   * SPE-3500: durable authorized contained-subject excursion / verified-recontainment
   * transactions. Coordination stages only; does not teleport subjects, invent
   * custody/location truth, treat physical return as recontainment, manufacture escape,
   * or duplicate SPE-3439 / SPE-3188 / SPE-3189 / SPE-2995 / SPE-1892 ownership.
   * Omit hydrates omitted.
   */
  facilityAuthorizedContainedSubjectExcursions?: FacilityAuthorizedContainedSubjectExcursions
  /**
   * SPE-3735: durable breach-origin recovery / verified-recontainment handoff
   * transactions for already-escaped subjects. Coordination stages only; does not
   * invent capture, movement, custody, or incident engines. Capture success,
   * arrival, and status patches alone never complete recovery. Omit hydrates omitted.
   */
  facilityBreachOriginRecoveries?: FacilityBreachOriginRecoveries
  /**
   * SPE-3501: durable protected remote-work cell interactions.
   * Coordination stages only; does not invent teleoperation, a second procedure
   * engine, subject registry, robot actor, or map/zone authority. Operator is not
   * treated as present in the sealed target zone. Omit hydrates omitted.
   */
  facilityProtectedRemoteWorkCells?: FacilityProtectedRemoteWorkCells
  /** SPE-3501: one authored station's caller-owned physical/briefing facts; no specimen inventory. */
  facilityProtectedRemoteWorkStation?: ProtectedRemoteWorkStation
  /**
   * SPE-3807: durable operational-plan execution records for one authored
   * clinical-observation sequence. Completed SPE-2995 receipts and partial
   * history persist. Revalidation does not create a second procedure engine
   * or prospective projection. Omit hydrates omitted.
   */
  facilityOperationalPlanExecutions?: FacilityOperationalPlanExecutions
  /**
   * SPE-2933 / SPE-1027: authored secured-node stored-content threat scoring.
   * Sibling of `facilityStockpile`, `facilityProtectionGoods`, and
   * `facilityRestrictedObjectRelease`, not mixed into stock qty, placement,
   * condition, caches, overflow, preparedness, protection goods, or restricted-object
   * release. Omit hydrates omitted; stored content changes threat/theft/access bands.
   */
  facilitySecuredNodes?: FacilitySecuredNodes
  /**
   * SPE-2934 / SPE-1027: authored cursed-object quarantine isolation.
   * Sibling of `facilityStockpile` and `facilityStockCondition`, not mixed into stock qty,
   * placement, spoilage, overflow, or secured-node maps. Omit hydrates omitted; mixing
   * quarantined with clean fail-closes.
   */
  facilityStockQuarantine?: FacilityStockQuarantine
  /**
   * SPE-2935 / SPE-1027: authored hauling labor keyed by haul cargo id.
   * Sibling of `facilityStockpile` and `facilityStockQuarantine`, not mixed into stock qty,
   * placement, caches, overflow, or quarantine isolation. Omit hydrates omitted; omit labor
   * is a bottleneck, not an instant haul.
   */
  facilityHaulingLabor?: FacilityHaulingLabor
  /**
   * SPE-2979 / SPE-1027: authored warehouse lot identity keyed by warehouse stock id.
   * Sibling of `facilityStockpile` and `facilityHaulingLabor`, not mixed into stock qty,
   * hauling labor, placement, caches, overflow, or quarantine isolation. Omit hydrates
   * omitted; omit lot is unknown identity, not a default lot and not derived from qty.
   */
  facilityWarehouseLots?: FacilityWarehouseLots
  /**
   * SPE-2980 / SPE-1027: authored typed overflow forced triage or real loss.
   * Sibling of `facilityStockpile` and `facilityStockOverflow`, not mixed into stock qty,
   * SPE-2895 access-blocked overflow, lots, hauling, or quarantine. Omit hydrates omitted;
   * omit is `none`, not blocked, not triage, and not loss.
   */
  facilityTypedOverflowLoss?: FacilityTypedOverflowLoss
  /**
   * SPE-2981 / SPE-1027: authored misfile / inventory-mismatch beyond wrong-zone.
   * Sibling of `facilityStockpile` and `facilityStockPlacement`, not mixed into stock qty,
   * SPE-2890 wrong_zone / clearance, lots, typed overflow, hauling, or quarantine.
   * Omit hydrates omitted; omit is `none`, not wrong_zone, not clearance_denied, and not
   * a default mismatch.
   */
  facilityInventoryMismatch?: FacilityInventoryMismatch
  /**
   * SPE-2982 / SPE-1027: authored storage capacity qty-vs-capacity (capacity-as-warehouse).
   * Sibling of `facilityStockpile` and `facilityStockOverflow`, not mixed into stock qty,
   * SPE-2895 overflowing→blocked/clear, preparedness, lots, typed overflow, misfile,
   * hauling, or quarantine. Omit hydrates omitted; omit is `unknown`, not blocked, not
   * clear, and not a default capacity.
   */
  facilityStorageCapacity?: FacilityStorageCapacity
  /**
   * SPE-2902 / SPE-62: hold-aim / abort / delayed-emission ledgers keyed by encounter/procedure
   * instance id. Append-only entries preserve mistaken records and later corrections.
   * Omit hydrates omitted. Hydration drops malformed siblings independently.
   */
  volatileActionHoldRecords?: VolatileActionHoldRecords
  /** SPE-2828: durable ordinary-equipment objects keyed by immutable instance ID. */
  equipmentInstances?: EquipmentInstanceRegistry
  /** SPE-3155: bounded defect-recall obligations keyed by campaign and instance identity. */
  equipmentRecallRegistry?: import('./equipmentRecall').EquipmentRecallRegistry
  /**
   * SPE-877 / SPE-2868 barrier-integrity coupling: keyed SPE-1387 / SPE-471 membrane registry.
   * `blast_door_membrane`, `pressure_seal_membrane`, and `interlock_membrane` are independent.
   * Omit hydrates as intact. Legacy singular blast-door records hydrate into the keyed shape.
   * Recorded zone_breach does not downgrade. Extra-class deficiency never writes blast_door_membrane.
   */
  containmentBarrierIntegrity?: ContainmentBarrierIntegrityRegistry
  /**
   * Canonical weekly maintenance backlog of damaged equipment item IDs.
   * Hydration and weekly recovery keep this bounded to unique, owned equipment-catalog entries.
   */
  damagedEquipmentQueue?: Id[]
  caseQueue?: CaseQueueState
  trainingQueue: TrainingQueueEntry[]
  productionQueue: ProductionQueueEntry[]
  /** SPE-2750: canonical grade/provenance records for completed fabrication batches. */
  fabricatedEquipmentLots?: FabricatedEquipmentLotRegistry
  /** SPE-2748: snapshotted canonical-grade deconstruction jobs. */
  equipmentDeconstructionQueue?: EquipmentDeconstructionQueueEntry[]
  /** SPE-2748: immutable material-recovery receipts keyed by queue ID. */
  equipmentRecoveryOutcomes?: EquipmentRecoveryOutcomeRegistry
  /** SPE-2799: disabled-by-default canonical-grade Auto-Scrap policy. */
  equipmentAutoScrapPolicy?: EquipmentAutoScrapPolicy
  market: MarketState
  globalPressure?: number
  /**
   * SPE-2707: closed week when hidden-cell panic amplification last applied to globalPressure.
   * Paired with lastHiddenCellPanicAmplificationAmount for per-week idempotency.
   */
  lastHiddenCellPanicAmplificationWeek?: number
  /** SPE-2707: ambient pressure points added on lastHiddenCellPanicAmplificationWeek. */
  lastHiddenCellPanicAmplificationAmount?: number
  globalEscalationLevel?: number
  globalThreatDrift?: number
  globalTimePressure?: number
  supportStaff?: SupportStaffSummary
  runtimeState?: RuntimeState
  researchState?: ResearchState
  facilityState?: FacilityState
  /**
   * SPE-3388: durable unlock for `capability:alert_timing` and its `dangerous_use` liability.
   * Omit means never unlocked. Support loss does not delete this record.
   */
  facilityCapabilityUnlock?: FacilityCapabilityUnlock
  missionRouting?: MissionRoutingState
  contracts?: ContractSystemState
  replacementPressureState?: ReplacementPressureState
  responseGrid?: {
    majorIncidentThreshold: number
    majorIncidentTemplateIds: string[]
    pressureDecayPerWeek?: number
  }
  partyCards?: PartyCardState
  config: GameConfig

  /**
   * SPE-1734: Canonical campaign profile, run-state modifiers, module toggles, and setting history.
   * Hydration always normalizes via `sanitizeCampaignLedger` so older saves receive a safe default.
   */
  campaignLedger?: CampaignLedgerState

  /**
   * SPE-282: Deployment momentum stacks (earn/spend) when `challengeModeEnabled` + attrition duration model.
   * Earn on success while average assigned fatigue exceeds healthy-return threshold; spend stacks on later successes for containment leverage.
   */
  deploymentMomentum?: DeploymentMomentumState

  /** Canonical progression shape (preferred over legacy top-level fields). */
  agency?: AgencyState

  // Compatibility: top-level pointer for coordination friction (mirrors agency.coordinationFrictionActive)
  coordinationFrictionActive?: boolean
  coordinationFrictionReason?: string

  /**
   * Transitional compatibility fields.
   * TODO: Remove after all consumers and persistence paths are migrated to `agency`.
   */
  containmentRating: number
  clearanceLevel: number
  funding: number

  /** Current academy upgrade tier (0–3). Each tier unlocks +1 training slot and tier 2+ grants +1 stat on completion. */
  supportAvailable?: number
  academyTier?: number

  /** Canonical persistent knowledge-state map (keyed by entity/subject) */
  knowledge: KnowledgeStateMap

  /**
   * SPE-854 slice 2: persisted incoming incident intake reports (keyed by report id).
   * Hydration drops invalid or duplicate-id entries without throwing.
   */
  informationIntakeReports?: Record<string, InformationIntakeReportRecord>

  /**
   * SPE-2105 slice 2: persisted brief extranormal incident records (keyed by event id).
   * Hydration drops invalid or duplicate-id entries without throwing.
   */
  extranormalEventRecords?: Record<string, ExtranormalEventRecord>

  /**
   * SPE-2106 slice 2: persisted low-threat unexplained location records (keyed by location id).
   * Hydration drops invalid or duplicate-id entries without throwing.
   */
  unexplainedLocationRecords?: Record<string, UnexplainedLocationRecord>

  /**
   * SPE-2104 slice 2: persisted low-priority minor anomaly item records (keyed by item id).
   * Hydration drops invalid or duplicate-id entries without throwing.
   */
  minorAnomalyItemRecords?: Record<string, MinorAnomalyRecord>

  /**
   * SPE-2116 slice 2: persisted naming-hazard descriptor records (keyed by record id).
   * Hydration drops invalid or duplicate-id entries without throwing.
   */
  namingHazardDescriptorRecords?: Record<string, NamingHazardDescriptorRecord>

  /**
   * SPE-2117 slice 2: persisted recurrent catastrophe amelioration records (keyed by record id).
   * Hydration drops invalid or duplicate-id entries without throwing.
   */
  recurrentCatastropheRecords?: Record<string, RecurrentCatastropheRecord>

  /**
   * SPE-868 slice 2: persisted post-incident review records (keyed by record id).
   * Hydration drops invalid or duplicate-id entries without throwing.
   */
  postIncidentReviewRecords?: Record<string, PostIncidentReviewRecord>

  /**
   * SPE-868 slice 14: persisted follow-on recommendation-stub records (keyed by record id).
   * Hydration drops invalid or duplicate-id entries without throwing.
   */
  postIncidentReviewRecommendationRecords?: Record<string, PostIncidentReviewRecommendationRecord>

  /**
   * SPE-868 slice 17: persisted follow-on recommendation action-stub records (keyed by record id).
   * Hydration drops invalid or duplicate-id entries without throwing.
   */
  postIncidentReviewRecommendationActionRecords?: Record<
    string,
    PostIncidentReviewRecommendationActionRecord
  >

  /**
   * SPE-2123 slice 2: persisted rule-document compliance records (keyed by record id).
   * Hydration drops invalid or duplicate-id entries without throwing.
   */
  ruleDocumentComplianceRecords?: Record<string, RuleDocumentComplianceRecord>

  /**
   * SPE-2108 slice 2: persisted self-censoring information records (keyed by record id).
   * Hydration drops invalid or duplicate-id entries without throwing.
   */
  selfCensoringInformationRecords?: Record<string, SelfCensoringInformationRecord>

  /**
   * SPE-2109 slice 2: persisted public disclosure records (keyed by record id).
   * Hydration drops invalid or duplicate-id entries without throwing.
   */
  publicDisclosureRecords?: Record<string, PublicDisclosureRecord>

  /**
   * SPE-861 slice 4: player disclosure posture choices keyed by disclosure record id.
   * Hydration drops invalid record ids and unknown posture values.
   */
  publicDisclosurePostureChoices?: PublicDisclosurePostureChoicesMap

  /**
   * SPE-1343 slice 2: persisted truth-layer records (keyed by record id).
   * Hydration drops invalid or duplicate-id entries without throwing.
   */
  truthLayerRecords?: Record<string, TruthLayerRecord>

  /**
   * SPE-1343 slice 3: persisted weekly myth-as-infrastructure ops projection snapshots (keyed by record id).
   * Hydration drops invalid entries and orphans not present in truth-layer records.
   */
  truthLayerWeeklyProjectionSnapshots?: Record<string, TruthLayerWeeklyProjectionSnapshot>

  /**
   * SPE-1347 slice 2: persisted cover-story records (keyed by record id).
   * Hydration drops invalid or duplicate-id entries without throwing.
   */
  coverStoryRecords?: Record<string, CoverStoryRecord>

  /**
   * SPE-1347 slice 2: persisted weekly lifecycle projection snapshots (keyed by record id).
   * Hydration drops invalid entries and orphans not present in cover-story records.
   */
  coverStoryWeeklyProjectionSnapshots?: Record<string, CoverStoryWeeklyProjectionSnapshot>

  /**
   * SPE-2110 slice 2: persisted pattern source series records (keyed by record id).
   * Hydration drops invalid or duplicate-id entries without throwing.
   */
  patternSourceSeriesRecords?: Record<string, PatternSourceSeriesRecord>

  /**
   * SPE-2483 slice 1: persisted publish-queue records (keyed by record id).
   * Hydration drops invalid or duplicate-id entries without throwing.
   */
  publishQueueRecords?: Record<string, PublishQueueRecord>

  /**
   * SPE-2495 slice 1: persisted publish-queue execution receipts
   * (keyed by `${recordId}@${executionWeek}`).
   * Hydration drops invalid, duplicate, and orphaned entries without throwing.
   */
  publishQueueExecutionReceipts?: Record<string, PublishQueueExecutionReceipt>

  /**
   * SPE-2486 slice 1: persisted modifiable data-pack records (keyed by packId).
   * Hydration re-validates via SPE-2479 and drops rejected or duplicate-id entries.
   */
  modifiableDataPackRecords?: Record<string, ModifiableDataPackRecord>

  /**
   * SPE-2122 slice 2: persisted mass anomalous population emergence records (keyed by record id).
   * Hydration drops invalid or duplicate-id entries without throwing.
   */
  massAnomalousPopulationEmergenceRecords?: Record<string, PopulationEmergenceRecord>

  /**
   * SPE-2111 slice 2: persisted visual-trigger hazard records (keyed by record id).
   * Hydration drops invalid or duplicate-id entries without throwing.
   */
  visualTriggerHazardRecords?: Record<string, VisualTriggerHazardRecord>

  /**
   * SPE-2576 slice 1: compact platform inputs for SPE-2568 reach and SPE-2569 operation evaluators.
   * Hydration drops invalid or duplicate-id entries without throwing.
   */
  spe947PlatformRecords?: Spe947PlatformRecordsMap

  /**
   * SPE-2576 slice 1: compact operation requests for SPE-2569 platform-operation degrade evaluator.
   */
  spe947OperationRecords?: Spe947OperationRecordsMap

  /**
   * SPE-2576 slice 1: footage/post artifacts for SPE-2571 exposure-traffic evaluator.
   */
  spe947ContentArtifacts?: Spe947ContentArtifactRecordsMap

  /**
   * SPE-2576 slice 1: counter-memetic plans for SPE-2570 uptake-gate evaluator.
   */
  spe947CounterMemeticPlans?: Spe947CounterMemeticPlanRecordsMap

  /**
   * SPE-2576 slice 1: content owners for SPE-2572 takedown-resistance evaluator.
   */
  spe947ContentOwners?: Spe947ContentOwnerRecordsMap

  /**
   * SPE-2576 slice 1: post-case media persistence inputs for SPE-2573 evaluator (keyed by case id).
   */
  spe947PostCaseMediaCases?: Spe947PostCaseMediaCaseRecordsMap

  /**
   * SPE-2576 slice 1: optional footage-exposure baseline bindings keyed by artifact id.
   */
  spe947FootageExposureBindings?: Spe947FootageExposureBindingRecordsMap

  /**
   * SPE-2576 slice 1: takedown-resistance threshold bindings keyed by owner id.
   */
  spe947TakedownResistanceBindings?: Spe947TakedownResistanceBindingRecordsMap

  /**
   * SPE-2602 slice 1: authored spe947* entity → visualTriggerHazardId bindings (keyed by binding id).
   * Hydration drops invalid or duplicate-id entries without throwing. Read/compose only.
   */
  spe947VisualTriggerHazardBindings?: Spe947VisualTriggerHazardBindingRecordsMap

  /**
   * SPE-2610 slice 1: authored SPE-2609 media-economy continuity weights (keyed by weight id).
   * Hydration drops invalid or duplicate-id entries without throwing. Round-trip only.
   */
  spe947MediaEconomyWeights?: Spe947MediaEconomyWeightRecordsMap

  /**
   * SPE-2610 slice 1: authored SPE-2609 case → economy-weight continuity bindings (keyed by binding id).
   * Hydration drops invalid or duplicate-id entries without throwing. Round-trip only.
   */
  spe947MediaEconomyContinuityBindings?: Spe947MediaEconomyContinuityBindingRecordsMap

  /**
   * SPE-2616 slice 1: authored commercialization actors for SPE-2611–2615 media-economy paths (keyed by actor id).
   * Hydration drops invalid or duplicate-id entries without throwing. Round-trip only.
   */
  spe947MediaEconomyCommercializationActors?: Spe947MediaEconomyCommercializationActorRecordsMap

  /**
   * SPE-2616 slice 1: last week the SPE-2615 media-economy week-close tick ran; idempotency marker.
   */
  spe947MediaEconomyLastWeeklyTickWeek?: number

  /**
   * SPE-2621 slice 2: authored SPE-956 propagation graphs (keyed by graph id).
   * Hydration drops invalid or duplicate-id entries without throwing. Read/compose only.
   */
  spe956PropagationGraphRecords?: Spe956PropagationGraphRecordsMap

  /**
   * SPE-2632 slice 1: authored SPE-956 survivor informal registry channels (keyed by registry id).
   * Hydration drops invalid or duplicate-id entries without throwing. Round-trip only.
   */
  spe956SurvivorInformalRegistryRecords?: Spe956SurvivorInformalRegistryRecordsMap

  /**
   * SPE-2633 slice 2: authored SPE-956 collective memory channels (keyed by channel id).
   * Hydration drops invalid or duplicate-id entries without throwing. Round-trip only.
   */
  spe956CollectiveMemoryChannelRecords?: Spe956CollectiveMemoryChannelRecordsMap

  /**
   * SPE-2634 slice 3: authored SPE-956 hotline channels (keyed by channel id).
   * Hydration drops invalid or duplicate-id entries without throwing. Round-trip only.
   */
  spe956HotlineChannelRecords?: Spe956HotlineChannelRecordsMap

  /**
   * SPE-2635 slice 4: authored SPE-956 async discussion surfaces (keyed by surface id).
   * Hydration drops invalid or duplicate-id entries without throwing. Round-trip only.
   */
  spe956AsyncDiscussionSurfaceRecords?: Spe956AsyncDiscussionSurfaceRecordsMap

  /**
   * SPE-2636 slice 5: authored SPE-956 community advisory bodies (keyed by body id).
   * Hydration drops invalid or duplicate-id entries without throwing. Round-trip only.
   */
  spe956CommunityAdvisoryBodyRecords?: Spe956CommunityAdvisoryBodyRecordsMap

  /**
   * SPE-2644: authored SPE-956 incident-lane baselines (keyed by incident id).
   * Optional advisory/hotline/async/survivor/memory lanes per incident.
   * Hydration drops invalid, mismatched-key, and empty-lane entries without throwing.
   */
  spe956IncidentBaselineRecords?: Spe956IncidentBaselineRecordsMap

  /**
   * SPE-2518 slice 1: persisted affiliation/person-status evidence records (keyed by record id).
   * Hydration drops invalid, duplicate-id, and mismatched-key entries without throwing.
   */
  affiliationPersonStatusRecords?: Record<string, AffiliationPersonStatusRecord>

  /**
   * SPE-2529 slice 1: persisted file work queue operator action acknowledgements.
   * Hydration drops invalid, duplicate-id, and mismatched-key entries without throwing.
   */
  affiliationFileWorkQueueActionRecords?: Record<string, AffiliationFileWorkQueueActionRecord>

  /**
   * SPE-1046 file work queue evidence resolution: persisted missing-review workflow records.
   * Hydration drops invalid, duplicate-id, and mismatched-key entries without throwing.
   */
  affiliationFileWorkQueueEvidenceResolutionRecords?: Record<
    string,
    AffiliationFileWorkQueueEvidenceResolutionRecord
  >

  /**
   * SPE-2535 slice 1: persisted file work queue repair-action acknowledgements.
   * Hydration drops invalid, duplicate-id, and mismatched-key entries without throwing.
   */
  affiliationFileWorkQueueRepairActionRecords?: Record<
    string,
    AffiliationFileWorkQueueRepairActionRecord
  >

  /**
   * SPE-1046 file work queue release actions: persisted file-release workflow acknowledgements.
   * Hydration drops invalid, duplicate-id, and mismatched-key entries without throwing.
   */
  affiliationFileWorkQueueReleaseActionRecords?: Record<
    string,
    AffiliationFileWorkQueueReleaseActionRecord
  >

  /**
   * SPE-1046 file work queue release outcomes: persisted file-release workflow outcome receipts.
   * Hydration drops invalid, duplicate-id, and mismatched-key entries without throwing.
   */
  affiliationFileWorkQueueReleaseOutcomeRecords?: Record<
    string,
    AffiliationFileWorkQueueReleaseOutcomeRecord
  >

  /**
   * SPE-1046 file work queue release fulfillment: persisted file-release fulfillment receipts.
   * Hydration drops invalid, duplicate-id, and mismatched-key entries without throwing.
   */
  affiliationFileWorkQueueReleaseFulfillmentRecords?: Record<
    string,
    AffiliationFileWorkQueueReleaseFulfillmentRecord
  >

  /**
   * SPE-1046 file work queue release package handoff: persisted safe handoff package receipts.
   * Hydration drops invalid, duplicate-id, and mismatched-key entries without throwing.
   */
  affiliationFileWorkQueueReleasePackageRecords?: Record<
    string,
    AffiliationFileWorkQueueReleasePackageRecord
  >

  /**
   * SPE-1046 file work queue file-release delivery: persisted metadata-only delivery receipts.
   * Hydration drops invalid, duplicate-id, and mismatched-key entries without throwing.
   */
  affiliationFileWorkQueueFileReleaseDeliveryRecords?: Record<
    string,
    AffiliationFileWorkQueueFileReleaseDeliveryRecord
  >

  /**
   * SPE-1046 non-mission file-access enforcement follow-on: persisted non-mission enforcement receipts.
   * Hydration drops invalid, duplicate-id, and mismatched-key entries without throwing.
   */
  affiliationFileWorkQueueNonMissionEnforcementRecords?: Record<
    string,
    AffiliationFileWorkQueueNonMissionEnforcementRecord
  >

  /**
   * SPE-2541 file work queue welfare evidence repair: persisted repair workflow candidates (read-only guidance).
   * Keyed by workflow id; hydration drops invalid, duplicate-key, or mismatched (entryId, evidenceType) entries without throwing.
   */
  affiliationFileWorkQueueEvidenceRepairWorkflows?: Record<
    string,
    AffiliationFileWorkQueueEvidenceRepairWorkflow
  >

  /**
   * SPE-2114 slice 2: persisted entity welfare reclassification records (keyed by record id).
   * Hydration drops invalid or duplicate-id entries without throwing.
   */
  entityWelfareReclassificationRecords?: Record<string, EntityWelfareReclassificationRecord>

  /**
   * SPE-2115 slice 2: persisted contained-person therapeutic care schedule records (keyed by record id).
   * Hydration drops invalid or duplicate-id entries without throwing.
   */
  containedPersonTherapeuticCareRecords?: Record<string, TherapeuticCareScheduleRecord>

  /**
   * SPE-1886 slice 1: persisted contained-person medication regimen records (keyed by record id).
   * Hydration drops invalid or duplicate-id entries without throwing.
   */
  containedPersonMedicationRegimenRecords?: Record<string, MedicationRegimenRecord>

  /**
   * SPE-1892 slice 1: persisted contained-person custody status records (keyed by record id).
   * Hydration drops invalid or duplicate-id entries without throwing.
   */
  containedPersonCustodyStatusRecords?: Record<string, CustodyStatusRecord>

  /**
   * SPE-1882 slice 2: persisted coercive contained-person protocol records (keyed by record id).
   * Hydration drops invalid or duplicate-id entries without throwing.
   */
  coerciveContainedPersonProtocolRecords?: Record<string, CoerciveProtocolRecord>

  /**
   * SPE-1882 slice 5: persisted weekly tradeoff/risk-review projection snapshots (keyed by record id).
   * Hydration drops invalid entries and orphans not present in protocol records.
   */
  coerciveContainedPersonProtocolWeeklyProjectionSnapshots?: Record<
    string,
    CoerciveProtocolWeeklyProjectionSnapshot
  >

  /**
   * SPE-1888 slice 1: persisted welfare-debt accounting records (keyed by record id).
   * Hydration drops invalid or duplicate-id entries without throwing.
   */
  welfareDebtAccountingRecords?: Record<string, WelfareDebtAccountingRecord>

  /**
   * SPE-1047 slice 2: persisted faction ethics matrix records (keyed by record id).
   * Hydration drops invalid or duplicate-id entries without throwing.
   */
  factionEthicsRecords?: Record<string, FactionEthicsMatrixRecord>

  /**
   * SPE-1131 slice 2: persisted moral-legal accountability matrix records (keyed by record id).
   * Hydration drops invalid or duplicate-id entries without throwing.
   */
  accountabilityMatrixRecords?: Record<string, MoralLegalAccountabilityMatrixRecord>

  /**
   * SPE-1889 slice 5: persisted contained-person integrated health bundles (keyed by subject ref).
   * Hydration drops invalid or duplicate-id entries without throwing.
   */
  containedPersonIntegratedHealthBundles?: Record<string, ContainedPersonIntegratedHealthBundle>

  /**
   * SPE-848 slice 2: persisted surveillance intervention tuning records (keyed by record id).
   * Hydration drops invalid or duplicate-id entries without throwing.
   */
  surveillanceInterventionTuningRecords?: Record<string, SurveillanceInterventionTuningRecord>

  /**
   * SPE-1615 slice 2: persisted psychological resilience records (keyed by record id).
   * Hydration drops invalid or duplicate-id entries without throwing.
   */
  psychologicalResilienceRecords?: Record<string, PsychologicalResilienceRecord>

  /**
   * SPE-1309 slice 2: persisted cognitive hazard exposure records (keyed by record id).
   * Hydration drops invalid or duplicate-id entries without throwing.
   */
  cognitiveHazardExposureRecords?: Record<string, CognitiveHazardExposureRecord>

  /** Optional active compromised-authority runtime packet (SPE-746). */
  compromisedAuthority?: CompromisedAuthorityState

  // Added for sim/advanceWeek compatibility
  factions?: Record<string, FactionRuntimeState>
  hubState?: HubState
  prevHubState?: HubState
  /** Squad configuration data (SPE-1304). All optional; missing = no config persisted. */
  squadMetadata?: Record<string, SquadMetadata>
  squadKitTemplates?: Record<string, SquadKitTemplate>
  squadKitAssignments?: Record<string, SquadKitAssignment>

  /**
   * Transitional compatibility mirror of `runtimeState.globalFlags` for weekly sim paths
   * and legacy tests that set concealment prep flags before `advanceWeek`.
   */
  globalFlags?: Record<string, GameFlagValue>
}

// ---------------------------------------------------------------------------
// SPE-809: Cross-institution prisoner trafficking pipeline
// ---------------------------------------------------------------------------

/** The named stages a subject passes through in a custody pipeline. */
export type CustodyStageKind =
  'intake' | 'holding' | 'transfer_en_route' | 'handoff' | 'delivered' | 'released_hostile'

/** Custody-specific distortion tags attached to a single stage record. */
export type CustodyDistortionContext =
  'custody_record_scrubbed' | 'forged_transfer_credentials' | 'vanished_file'

/** One stage in the chain, with which institution owns it and any record-tampering context. */
export interface CustodyStageRecord {
  kind: CustodyStageKind
  institutionId: string
  /** Distortion contexts applied to this stage's records. */
  distortionContext?: CustodyDistortionContext[]
  /** True when a suppress_record marker has fired at this stage. */
  suppressed?: boolean
}

/**
 * A hidden routing instruction embedded in the pipeline.
 * Fires at a specific transition point and silently changes how the subject is processed.
 */
export interface CustodyMarker {
  triggeredAt: 'handoff' | 'processing'
  /**
   * Effect applied when this marker fires.
   * 'compromised_authority_release' (SPE-746): combines suppress_record + accelerate_transfer
   * via the compromised-authority pipeline; bypasses normal review stages.
   */
  effect: 'reroute' | 'suppress_record' | 'accelerate_transfer' | 'compromised_authority_release'
  /** For reroute: overrides the next institutionId. */
  targetInstitutionId: string
}

/** How the subject entered the custody pipeline. */
export type CustodyEntryMode = 'standard' | 'deliberate_arrest' | 'frame_up'

/**
 * A chained custody pipeline spanning one or more institutions.
 * Pure data packet — no mutations; advance via advanceCustodyStage().
 */
export interface CustodyChain {
  id: string
  /** Ordered institution IDs for the declared routing path. */
  institutionIds: string[]
  stages: CustodyStageRecord[]
  currentStageIndex: number
  hiddenMarkers: CustodyMarker[]
  entryMode: CustodyEntryMode
  /** Set when the chain terminal is reached via hostile handoff or sale. */
  resolvedHostile?: boolean
}

/** The type of corruption evidence surfaced by an investigation. */
export type CustodyDiscoveryEventType =
  'missing_record' | 'marker_revealed' | 'compromised_actor_identified'

/** A single discovery produced by resolveCorruptionDiscovery(). */
export interface CustodyDiscoveryEvent {
  type: CustodyDiscoveryEventType
  stageIndex: number
  institutionId: string
}

// ---------------------------------------------------------------------------
// SPE-815: Weird-room state and local rule overrides
// ---------------------------------------------------------------------------

/** Operational category of weirdness a room exhibits once entered. */
export type WeirdRoomStateKind =
  | 'false_environment_shell' // room presents false visual/spatial profile
  | 'shifted_affordances' // interaction grammar altered: exits, items, doors resolve differently
  | 'passive_influence' // actors affected continuously without discrete trigger events
  | 'stateful_hazard_room' // room has internal state that escalates through dwell/disturbance

/** Which dimension of local operation a rule override modifies. */
export type LocalRuleOverrideDomain = 'traversal' | 'perception' | 'interaction' | 'timing'

/** A single local rule that applies while a room packet is active. */
export interface LocalRuleOverride {
  domain: LocalRuleOverrideDomain
  /** spatialFlag removed while this override is active. */
  suppressedFlag?: string
  /** spatialFlag injected while this override is active. */
  addedFlag?: string
  /** Signed concealment modifier applied during resolution checks in this room. */
  deltaConcealment?: number
  /** Traversal: prevents exit from the room unless an external condition clears it. */
  blocksExit?: boolean
}

/** What event class advances an escalation counter for a room. */
export type RoomEscalationActivator = 'dwell' | 'disturbance' | 'staged_interaction'

/**
 * A threshold at which a room's local state escalates.
 * Thresholds are per-activator and evaluated independently.
 */
export interface RoomEscalationTrigger {
  activator: RoomEscalationActivator
  /** Events required to fire (dwell: turns; disturbance: event count; staged_interaction: count). */
  threshold: number
  /** WeirdRoomStateKind the room transitions to when this trigger fires. */
  resultKind: WeirdRoomStateKind
  /** Overrides merged into active overrides when this trigger fires. Existing overrides are preserved. */
  addedOverrides: LocalRuleOverride[]
}

/**
 * Authoring-time profile describing what kind of weird room a topology can contain.
 * Instantiated into a WeirdRoomPacket at site generation time.
 */
export interface WeirdRoomProfile {
  id: string
  kind: WeirdRoomStateKind
  overrides: LocalRuleOverride[]
  escalationTriggers: RoomEscalationTrigger[]
  /** Whether the room's true state is hidden from operatives when first entered. */
  hiddenFromSurface: boolean
}

/**
 * Runtime state packet for a single weird-room instance attached to a CaseInstance.
 * All transitions happen through pure sim functions — never mutated directly.
 */
export interface WeirdRoomPacket {
  id: string
  kind: WeirdRoomStateKind
  /** Currently active local overrides. May grow through escalation. */
  overrides: LocalRuleOverride[]
  escalationTriggers: RoomEscalationTrigger[]
  /** True when the room's true state has not yet been revealed to operatives. */
  hiddenFromSurface: boolean
  /** Turns operatives have dwelt in this room during the current engagement. */
  dwellCount: number
  /** Disturbance events that have fired in this room. */
  disturbanceCount: number
  /** Staged interactions completed in this room. */
  stagedInteractionCount: number
  /** Week-turn when the room's true state became known. Undefined until revealed. */
  revealedAt?: number
}

// ---------------------------------------------------------------------------
// SPE-746: Corrupt authority and compromised security response
// ---------------------------------------------------------------------------

/** The institutional role whose holder is secretly compromised. */
export type CompromisedOfficialRole = 'sheriff' | 'magistrate' | 'watchCommander' | 'inquisitor'

/** Response categories a compromised official can distort. */
export type CompromisedResponseCategory = 'patrol' | 'interrogation' | 'custody' | 'evidence'

/** How deeply the official is embedded in the hostile network. */
export type CorruptionDepth = 'shallow_cover' | 'embedded_control'

/**
 * State packet for a single compromised authority surface.
 * Attaches to a zone, location, or CaseInstance in the campaign layer.
 */
export interface CompromisedAuthorityState {
  /** Which office the compromised holder fills. */
  officialRole: CompromisedOfficialRole
  /** Faction that benefits from the distortion (matches an existing faction anchor key). */
  benefittingFactionId: string
  /** Which response categories are currently being distorted. */
  distortedCategories: CompromisedResponseCategory[]
  /** Depth of compromise — shallow_cover means plausible deniability still holds. */
  corruptionDepth: CorruptionDepth
  /**
   * Cumulative patrol anomaly count. Incremented each time a patrol-distortion-weighted
   * spawn passes through this authority surface. When it reaches EXPOSURE_THRESHOLD the
   * exposure path fires.
   */
  patrolAnomalyCount: number
  /**
   * True when a recovered document with an authority_link flag has been confirmed.
   * Acts as an alternate exposure trigger.
   * [TEMPORARY STUB — full evidence model owned by SPE-867]
   */
  authorityLinkEvidenceFound?: boolean
}

/** How evidence is handled when a compromised authority controls the evidence category. */
export type EvidenceRoutingMode = 'suppress' | 'misroute' | 'forward_to_faction'

/**
 * The resolved set of overrides a compromised authority applies to a security event.
 * Pure data packet — callers decide which overrides to apply.
 */
export interface CompromisedResponseOverride {
  /** Signed delta applied to anti-faction intel template weights (<0 = deprioritise). */
  patrolWeightDelta: number
  /** Signed delta applied to investigator-harassment template weights (>0 = prioritise). */
  harassmentWeightDelta: number
  /** When true, interrogation should be redirected away from faction-linked targets. */
  redirectInterrogation: boolean
  /** Custody marker to inject when 'custody' is in distortedCategories. */
  custodyMarker?: Pick<CustodyMarker, 'effect' | 'triggeredAt' | 'targetInstitutionId'>
  /** Evidence routing mode when 'evidence' is in distortedCategories. */
  evidenceRoutingMode?: EvidenceRoutingMode
}
