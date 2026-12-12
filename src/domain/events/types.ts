import type {
  AgentRole,
  CandidateScoutStage,
  CaseKind,
  CaseMode,
  ExactPotentialTier,
  Id,
  MarketPressure,
  MissionRewardBreakdown,
  PotentialIntelConfidence,
  PerformanceMetricSummary,
  ProductionMaterialRequirement,
  RecruitCategory,
  StatKey,
  WeeklyDirectiveId,
} from '../models'
import type { EquipmentGradeId, EquipmentGradeVisibility } from '../equipmentGrade'
import type { EquipmentGradeFabricationExplanationCode } from '../equipmentGradeFabrication'
import type { EquipmentAutoScrapReasonCode } from '../equipmentAutoScrapReasonCodes'
import type {
  ContainmentClassId,
  ContainmentCompensatingControlId,
} from '../containmentClassInspection'
import type { ContainmentBarrierZoneId } from '../containmentBarrierIntegrity'
import type { IntegrityLaborStationId } from '../equipmentStationMutation'

export type OperationEventSourceSystem =
  'assignment' | 'incident' | 'intel' | 'agent' | 'production' | 'faction' | 'system'

export type CaseEscalationTrigger = 'deadline' | 'failure'
export type CaseSpawnTrigger =
  | 'failure'
  | 'unresolved'
  | 'raid_pressure'
  | 'world_activity'
  | 'faction_offer'
  | 'faction_pressure'
  | 'pressure_threshold'
  | 'workshop_unsafe'

export type MarketTransactionListingResourceClass =
  'supplier_attention_slot' | 'reagent_stock' | 'licensed_handling_capacity'

/** Listing-scoped procurement capacity recorded on a market transaction when allocations apply. */
export interface MarketTransactionListingResourceStatus {
  readonly resourceClass: MarketTransactionListingResourceClass
  readonly sourceId?: string
  readonly label?: string
  readonly available?: number
  readonly capacity?: number
  readonly allocations?: readonly string[]
}

export interface OperationEventPayloadMap {
  'system.equipment_recovered': {
    week: number
    content: string
    recovered: string[]
    delayed: string[]
    maintenanceCapacity: number
    damagedCount: number
  }
  'assignment.team_assigned': {
    week: number
    caseId: Id
    caseTitle: string
    caseKind: CaseKind
    teamId: Id
    teamName: string
    assignedTeamCount: number
    maxTeams: number
  }
  'assignment.team_unassigned': {
    week: number
    caseId: Id
    caseTitle: string
    teamId: Id
    teamName: string
    remainingTeamCount: number
  }
  'case.resolved': {
    week: number
    caseId: Id
    caseTitle: string
    mode: CaseMode
    kind: CaseKind
    stage: number
    teamIds: Id[]
    performanceSummary?: PerformanceMetricSummary
    rewardBreakdown?: MissionRewardBreakdown
  }
  'case.partially_resolved': {
    week: number
    caseId: Id
    caseTitle: string
    mode: CaseMode
    kind: CaseKind
    fromStage: number
    toStage: number
    teamIds: Id[]
    performanceSummary?: PerformanceMetricSummary
    rewardBreakdown?: MissionRewardBreakdown
  }
  'case.failed': {
    week: number
    caseId: Id
    caseTitle: string
    mode: CaseMode
    kind: CaseKind
    fromStage: number
    toStage: number
    teamIds: Id[]
    performanceSummary?: PerformanceMetricSummary
    rewardBreakdown?: MissionRewardBreakdown
  }
  'case.escalated': {
    week: number
    caseId: Id
    caseTitle: string
    fromStage: number
    toStage: number
    trigger: CaseEscalationTrigger
    deadlineRemaining: number
    convertedToRaid: boolean
    neighborhoodPressureAuditTag?: string
    rewardBreakdown?: MissionRewardBreakdown
  }
  'case.spawned': {
    week: number
    caseId: Id
    caseTitle: string
    templateId: string
    kind: CaseKind
    stage: number
    trigger: CaseSpawnTrigger
    parentCaseId?: Id
    parentCaseTitle?: string
    factionId?: string
    factionLabel?: string
    sourceReason?: string
  }
  'case.raid_converted': {
    week: number
    caseId: Id
    caseTitle: string
    stage: number
    trigger: CaseEscalationTrigger
    minTeams: number
    maxTeams: number
  }
  'case.aggregate_battle': {
    week: number
    caseId: Id
    caseTitle: string
    mode: CaseMode
    kind: CaseKind
    battleId: string
    roundsResolved: number
    winnerSideId: string | null
    winnerLabel: string | null
    friendlyLabel: string
    hostileLabel: string
    movementDeniedCount: number
    friendlyRoutedCount: number
    hostileRoutedCount: number
    friendlyRoutedUnits: string[]
    hostileRoutedUnits: string[]
    specialDamageCount: number
    specialDamage: string[]
    parallelObjectiveId?: string
    parallelObjectiveOutcome?: 'success' | 'partial' | 'fail'
    parallelObjectiveProgress?: string
    extractionRequired?: boolean
    extractionOutcome?: 'not_required' | 'secured' | 'contested' | 'overrun'
    extractionPressure?: 'low' | 'medium' | 'high'
    extractionResidualThreatUnits?: number
    ceasefireApplied?: boolean
    ceasefireObjectiveId?: string
    ceasefireTacticalValue?: 'temporary_manpower' | 'specialist_knowledge'
  }
  'intel.report_generated': {
    week: number
    resolvedCount: number
    failedCount: number
    partialCount: number
    unresolvedCount: number
    spawnedCount: number
    noteCount: number
    score: number
  }
  'agent.training_started': {
    week: number
    queueId: Id
    agentId: Id
    agentName: string
    trainingId: string
    trainingName: string
    teamName?: string
    etaWeeks: number
    fundingCost: number
  }
  'agent.training_completed': {
    week: number
    queueId: Id
    agentId: Id
    agentName: string
    trainingId: string
    trainingName: string
  }
  'agent.training_cancelled': {
    week: number
    agentId: Id
    agentName: string
    trainingId: string
    trainingName: string
    refund: number
  }
  'agent.relationship_changed': {
    week: number
    agentId: Id
    agentName: string
    counterpartId: Id
    counterpartName: string
    previousValue: number
    nextValue: number
    delta: number
    reason:
      | 'mission_success'
      | 'mission_partial'
      | 'mission_fail'
      | 'passive_drift'
      | 'training'
      | 'external_event'
      | 'reconciliation'
      | 'spontaneous_event'
      | 'betrayal'
  }
  'agent.instructor_assigned': {
    week: number
    staffId: Id
    instructorName: string
    agentId: Id
    agentName: string
    instructorSpecialty: StatKey
    bonus: number
  }
  'agent.instructor_unassigned': {
    week: number
    staffId: Id
    instructorName: string
    agentId: Id
    agentName: string
    instructorSpecialty: StatKey
    bonus: number
  }
  'agent.injured': {
    week: number
    agentId: Id
    agentName: string
    severity: string
  }
  'agent.killed': {
    week: number
    agentId: Id
    agentName: string
    caseId: Id
    caseTitle: string
  }
  'agent.betrayed': {
    week: number
    betrayerId: Id
    betrayerName: string
    betrayedId: Id
    betrayedName: string
    trustDamageDelta: number
    trustDamageTotal: number
    triggeredConsequences: Array<
      'benching' | 'performance_penalty' | 'disciplinary' | 'resignation'
    >
  }
  'agent.resigned': {
    week: number
    agentId: Id
    agentName: string
    reason: 'trust_failure_cumulative'
    counterpartId?: Id
    counterpartName?: string
  }
  'agent.promoted': {
    week: number
    agentId: Id
    agentName: string
    newRole: AgentRole
    previousLevel: number
    newLevel: number
    levelsGained: number
    skillPointsGranted: number
  }
  'agent.hired': {
    week: number
    candidateId: Id
    agentId: Id
    agentName: string
    recruitCategory: RecruitCategory
    sourceFactionId?: string
    sourceFactionName?: string
    sourceContactId?: string
    sourceContactName?: string
  }
  'progression.xp_gained': {
    week: number
    agentId: Id
    agentName: string
    xpAmount: number
    reason: string
    totalXp: number
    level: number
    levelsGained: number
  }
  'system.recruitment_expired': {
    week: number
    count: number
  }
  'recruitment.candidate_departed': {
    week: number
    candidateId: Id
    candidateName: string
    reason: 'expired_from_consideration' | 'unknown_departure'
    destination?: string
  }
  'system.recruitment_generated': {
    week: number
    count: number
  }
  'system.party_cards_drawn': {
    week: number
    count: number
  }
  'recruitment.scouting_initiated': {
    week: number
    candidateId: Id
    candidateName: string
    fundingCost: number
    stage: CandidateScoutStage
    projectedTier: ExactPotentialTier
    confidence: Exclude<PotentialIntelConfidence, 'unknown'>
    previousProjectedTier?: ExactPotentialTier
    previousConfidence?: Exclude<PotentialIntelConfidence, 'unknown'>
    confirmedTier?: ExactPotentialTier
    revealLevel: number
    sourceFactionId?: string
    sourceFactionName?: string
    sourceContactId?: string
    sourceContactName?: string
  }
  'recruitment.scouting_refined': {
    week: number
    candidateId: Id
    candidateName: string
    fundingCost: number
    stage: CandidateScoutStage
    projectedTier: ExactPotentialTier
    confidence: Exclude<PotentialIntelConfidence, 'unknown'>
    previousProjectedTier?: ExactPotentialTier
    previousConfidence?: Exclude<PotentialIntelConfidence, 'unknown'>
    confirmedTier?: ExactPotentialTier
    revealLevel: number
    sourceFactionId?: string
    sourceFactionName?: string
    sourceContactId?: string
    sourceContactName?: string
  }
  'recruitment.intel_confirmed': {
    week: number
    candidateId: Id
    candidateName: string
    fundingCost: number
    stage: CandidateScoutStage
    projectedTier: ExactPotentialTier
    confidence: Exclude<PotentialIntelConfidence, 'unknown'>
    previousProjectedTier?: ExactPotentialTier
    previousConfidence?: Exclude<PotentialIntelConfidence, 'unknown'>
    confirmedTier: ExactPotentialTier
    revealLevel: number
    sourceFactionId?: string
    sourceFactionName?: string
    sourceContactId?: string
    sourceContactName?: string
  }
  'production.queue_completed': {
    week: number
    queueId: Id
    queueName: string
    recipeId: string
    outputId: string
    outputName: string
    outputQuantity: number
    fundingCost: number
    inputSnapshotVersion?: 1
    inputMaterials: ProductionMaterialRequirement[]
    outputGradeId?: EquipmentGradeId
  }
  'production.queue_started': {
    week: number
    queueId: Id
    queueName: string
    recipeId: string
    outputId: string
    outputName: string
    outputQuantity: number
    etaWeeks: number
    fundingCost: number
    inputSnapshotVersion?: 1
    inputMaterials: ProductionMaterialRequirement[]
    outputGradeId?: EquipmentGradeId
    outputGradeVisibility?: EquipmentGradeVisibility
    outputGradeExplanationCodes?: EquipmentGradeFabricationExplanationCode[]
  }
  'equipment.recovery_started': {
    week: number
    queueId: Id
    itemId: string
    itemName: string
    pathId: 'component_reclamation' | 'ritual_disassembly'
    sourceGradeId: EquipmentGradeId
    sourceFabricationQueueId?: Id
    sourceEquipmentInstanceId?: Id
    sourceEquipmentInstanceResourceId?: string
    sourceEquipmentInstanceCapacity?: number
    sourceEquipmentInstanceRemaining?: number
    sourceCondition: 'operational' | 'damaged'
    outputMaterials: ProductionMaterialRequirement[]
    wasteQuantity: number
    etaWeeks: number
  }
  'equipment.recovery_completed': {
    week: number
    queueId: Id
    itemId: string
    itemName: string
    pathId: 'component_reclamation' | 'ritual_disassembly'
    sourceGradeId: EquipmentGradeId
    sourceFabricationQueueId?: Id
    sourceEquipmentInstanceId?: Id
    sourceEquipmentInstanceResourceId?: string
    sourceEquipmentInstanceCapacity?: number
    sourceEquipmentInstanceRemaining?: number
    sourceCondition: 'operational' | 'damaged'
    outputMaterials: ProductionMaterialRequirement[]
    wasteQuantity: number
  }
  'equipment.auto_scrap_policy_changed': {
    week: number
    action: 'enabled' | 'disabled'
    thresholdGradeId?: EquipmentGradeId
    includedItemCount: number
    includedQuantity: number
    excludedItemCount: number
    excludedQuantity: number
  }
  'equipment.auto_scrap_routed': {
    week: number
    thresholdGradeId: EquipmentGradeId
    routedQueueIds: Id[]
    routedQuantity: number
    includedItemCount: number
    excludedItemCount: number
    excludedQuantity: number
    exclusionReasonCounts: Array<{
      reasonCode: EquipmentAutoScrapReasonCode
      count: number
    }>
  }
  'equipment.instance_materialized': {
    week: number
    instanceId: Id
    definitionId: string
    definitionName: string
    condition: 'operational' | 'damaged'
    locationState: 'stored' | 'equipped'
    agentId?: Id
    slot?: string
    resourceId?: string
    capacity?: number
    remaining?: number
    /** SPE-2846: all-or-none fabricated-lot snapshot when materializing from a lot. */
    fabricationQueueId?: Id
    fabricationRecipeId?: string
    fabricationGradeId?: EquipmentGradeId
    fabricationCompletedWeek?: number
  }
  'equipment.instance_destroyed': {
    week: number
    instanceId: Id
    definitionId: string
    definitionName: string
    condition: 'operational' | 'damaged'
    reason: 'manual_disposal' | 'mission_loss' | 'mission_injury'
  }
  'equipment.instance_reaggregated': {
    week: number
    instanceId: Id
    definitionId: string
    definitionName: string
    condition: 'operational'
    reason: 'manual_untracking' | 'fabricated_lot_return'
    /** SPE-2848: all-or-none fabricated-lot snapshot when returning to a lot. */
    fabricationQueueId?: Id
    fabricationRecipeId?: string
    fabricationGradeId?: EquipmentGradeId
    fabricationCompletedWeek?: number
  }
  'equipment.instance_condition_repaired': {
    week: number
    instanceId: Id
    definitionId: string
    definitionName: string
    previousCondition: 'damaged'
    condition: 'operational'
    reason: 'manual_condition_repair'
    /** Absent for legacy unpaid repair events. */
    repairCost?: number
  }
  'equipment.containment_class_deficiency_recorded': {
    week: number
    instanceId: Id
    definitionId: string
    definitionName: string
    classId: ContainmentClassId
    status: 'due' | 'overdue'
    intervalWeeks: number
    weeksSinceInspection: number
    deficiencyKind: 'hard_stop' | 'compensating_continue'
    compensatingControlId?: ContainmentCompensatingControlId
    inService: boolean
    reason: 'inspection_cadence_deficiency'
  }
  'equipment.containment_class_inspected': {
    week: number
    instanceId: Id
    definitionId: string
    definitionName: string
    classId: ContainmentClassId
    status: 'due' | 'overdue'
    previousLastInspectionWeek: number
    lastInspectionWeek: number
    intervalWeeks: number
    weeksSinceInspection: number
    deficiencyKind: 'hard_stop' | 'compensating_continue'
    compensatingControlId?: ContainmentCompensatingControlId
    inService: boolean
    reason: 'week_close_auto_advance' | 'mid_week_player_inspect'
  }
  'equipment.containment_class_stabilized': {
    week: number
    instanceId: Id
    definitionId: string
    definitionName: string
    classId: ContainmentClassId
    previousDeficiencyKind: 'hard_stop' | 'compensating_continue'
    deficiencyKind: 'compensating_continue' | 'none'
    compensatingControlId?: ContainmentCompensatingControlId
    previousCycleCount: number
    cycleCount: number
    inService: boolean
    reason: 'technician_stabilization'
  }
  'equipment.instance_station_mutated': {
    week: number
    instanceId: Id
    definitionId: string
    definitionName: string
    classId: ContainmentClassId
    stationId: IntegrityLaborStationId
    previousCycleCount: number
    cycleCount: number
    condition: 'operational' | 'damaged'
    deficiencyKind: 'none' | 'hard_stop' | 'compensating_continue'
    compensatingControlId?: ContainmentCompensatingControlId
    inService: boolean
    reason: 'integrity_labor'
  }
  'equipment.containment_barrier_integrity_changed': {
    week: number
    instanceId: Id
    definitionId: string
    definitionName: string
    classId: ContainmentClassId
    zoneId: ContainmentBarrierZoneId
    previousStatus: 'intact' | 'flow_restraint' | 'zone_breach'
    status: 'flow_restraint' | 'zone_breach'
    sourceDeficiencyKind: 'hard_stop' | 'compensating_continue'
    reason: 'deficiency_coupling'
  }
  'equipment.combat_stim_activated': {
    week: number
    activationId: Id
    instanceId: Id
    agentId: Id
    agentName: string
    caseId: Id
    caseTitle: string
    dosesBefore: number
    dosesAfter: number
    underlyingBand: 'depleted' | 'overdrawn'
    effectiveBand: 'taxed' | 'depleted'
  }
  'equipment.combat_stim_overdrive_expired': {
    week: number
    activationId: Id
    instanceId: Id
    agentId: Id
    agentName: string
    caseId: Id
    recoveryDebt: number
  }
  'equipment.combat_stim_disposed': {
    week: number
    instanceId: Id
    definitionId: 'combat_stims'
    definitionName: string
    condition: 'operational' | 'damaged'
    resourceId: 'combat_stim_dose'
    capacity: 2
    remaining: number
    reason: 'manual_disposal' | 'mission_loss' | 'mission_injury'
  }
  'equipment.combat_stim_reaggregated': {
    week: number
    instanceId: Id
    definitionId: 'combat_stims'
    definitionName: string
    condition: 'operational'
    resourceId: 'combat_stim_dose'
    capacity: 2
    remaining: 2
    reason: 'manual_untracking' | 'fabricated_lot_return'
    fabricationQueueId?: Id
    fabricationRecipeId?: Id
    fabricationGradeId?: 'grade_1' | 'grade_2' | 'grade_3' | 'grade_4' | 'grade_5'
    fabricationCompletedWeek?: number
  }
  'market.shifted': {
    week: number
    featuredRecipeId: string
    featuredRecipeName: string
    pressure: MarketPressure
    costMultiplier: number
  }
  'market.transaction_recorded': {
    week: number
    marketWeek: number
    transactionId: string
    action: 'buy' | 'sell' | 'favor_exchange' | 'callable_obligation' | 'order' | 'fulfill'
    listingId: string
    itemId: string
    itemName: string
    category: 'equipment' | 'component' | 'material'
    quantity: number
    bundleCount: number
    unitPrice: number
    totalPrice: number
    remainingAvailability: number
    favorExchangeFactionId?: string
    favorExchangeFavorId?: string
    favorExchangeLabel?: string
    callableObligationFactionId?: string
    callableObligationFavorId?: string
    callableObligationLabel?: string
    /** SPE-3049: bounded counterparty provenance. Known org, open market, or intermediary/unknown. */
    counterpartyProvenance?: {
      kind: 'known_organization' | 'open_market' | 'intermediary_unknown'
      organizationId?: string
      organizationLabel?: string
      /** Player-visible identity may be withheld; this is internal actual state. */
      knownToAgency?: boolean
    }
    listingResourceStatuses?: readonly MarketTransactionListingResourceStatus[]
    allocation?: {
      allocationId: string
      resourceClass: 'supplier_attention_slot' | 'reagent_stock' | 'licensed_handling_capacity'
      source: string
      sourceLabel: string
      destinationUse: string
      destinationLabel: string
      urgency: 'standard' | 'contingency'
      expectedBenefit: string
      priority: number
      delayWeeks: number
      displacedAlternativeUse?: string
      substitutionStatus: 'none' | 'degraded_substitute'
      substitutionSummary?: string
    }
    allocations?: Array<{
      allocationId: string
      resourceClass: 'supplier_attention_slot' | 'reagent_stock' | 'licensed_handling_capacity'
      source: string
      sourceLabel: string
      destinationUse: string
      destinationLabel: string
      urgency: 'standard' | 'contingency'
      expectedBenefit: string
      priority: number
      delayWeeks: number
      displacedAlternativeUse?: string
      substitutionStatus: 'none' | 'degraded_substitute'
      substitutionSummary?: string
    }>
  }
  /** Crisis procurement audit (SPE-1524): emergency waiver for gray-market broker under sanctioned posture. */
  'market.emergency_gray_market_waiver_granted': {
    week: number
    marketWeek: number
    crisisPressureScore: number
    sanctionLevel: 'sanctioned'
    packetId: 'gray_market_broker'
    falloutRiskApplied: 'risk'
    /** SPE-1184: cumulative emergency waiver grants (precedent / abuse trail). */
    waiverPrecedentCount: number
    /** SPE-1511: normalized director institution key for audit legibility. */
    institutionKey: string
    /** SPE-849: which authorization path was used (path-sensitive authority). */
    authorityRoute: string
    /** SPE-849: human-legible basis string for audit review. */
    authorityBasis: string
    /** SPE-1184: bounded regulatory-arbitrage detection from authority routing (not a general detector). */
    regulatoryArbitrageSignal: 'none' | 'cross_institution_clearance_route'
    /** SPE-1184: bounded rule-conflict surfacing (sanctioned procurement vs crisis waiver grant). */
    ruleConflictSignal: 'none' | 'sanctioned_procurement_vs_crisis_waiver'
  }
  /** SPE-1511: deterministic post-window accountability marker after active crisis waiver week closes. */
  'market.emergency_gray_market_waiver_accountability_closed': {
    /** Campaign week when this closure posts (first week after the grant week). */
    week: number
    /** Campaign week the gray-market waiver was granted for. */
    waiverGrantWeek: number
    institutionKey: string
  }
  /** SPE-1184: weekly mechanical fallout from emergency waiver legitimacy pressure (bounded two-phase tick). */
  'market.emergency_gray_market_fallout_tick': {
    week: number
    outcome: 'escalated_pending_oversight' | 'resolved_closed'
    falloutRiskBefore: 'risk' | 'costly'
    falloutRiskAfter: 'costly' | 'none'
    fundingBefore: number
    fundingAfter: number
    containmentRatingBefore: number
    containmentRatingAfter: number
    /** Count of emergency waiver grants driving precedent pressure on this tick. */
    waiverPrecedentCount: number
    /** Bounded multiplier from waiver precedent only (not standing). */
    precedentPenaltyMultiplier: number
    /** Agency ranking score that produced {@link standingFalloutPenaltyScale}. */
    rankingScore: number
    /** Standing-shaped scale composed with precedent on penalty bands (SPE-2705). */
    standingFalloutPenaltyScale: number
    institutionKey: string
  }
  'faction.standing_changed': {
    week: number
    factionId: string
    factionName: string
    delta: number
    standingBefore: number
    standingAfter: number
    reputationBefore?: number
    reputationAfter?: number
    reason:
      | 'case.resolved'
      | 'case.partially_resolved'
      | 'case.failed'
      | 'case.escalated'
      | 'recruitment.hired'
    caseId?: Id
    caseTitle?: string
    interactionLabel?: string
    contactId?: string
    contactName?: string
    contactRelationshipBefore?: number
    contactRelationshipAfter?: number
    contactDelta?: number
  }
  'faction.unlock_available': {
    week: number
    factionId: string
    factionName: string
    contactId?: string
    contactName?: string
    label: string
    summary: string
    disposition: 'supportive' | 'adversarial'
  }
  'agency.containment_updated': {
    week: number
    containmentRatingBefore: number
    containmentRatingAfter: number
    containmentDelta: number
    clearanceLevelBefore: number
    clearanceLevelAfter: number
    /** Historical balances at the producer boundaries. The delta is the local contribution. */
    fundingBefore: number
    fundingAfter: number
    fundingDelta: number
  }
  'agency.front_business.opened': {
    week: number
    kind: 'courierShell'
    startupCost: number
    fundingBefore: number
    fundingAfter: number
  }
  'agency.front_business.resolved': {
    week: number
    kind: 'courierShell'
    statusBefore: 'active' | 'strained' | 'collapsed'
    statusAfter: 'active' | 'strained' | 'collapsed'
    fundingDelta: number
    riskScore: number
    lockoutCount: number
    residueCount: number
    budgetPressure: number
  }
  'directive.applied': {
    week: number
    directiveId: WeeklyDirectiveId
    directiveLabel: string
  }
  'support.shortfall': {
    week: number
    caseId: Id
    caseTitle: string
    remainingSupport: number
  }
  'infiltration.awareness_complication': {
    week: number
    caseId: Id
    caseTitle: string
    summary: string
    infiltrationAwareness?: number
    infiltrationProbeProgress?: number
    infiltrationStage?: 'probing' | 'exposed' | 'violent'
  }
  'infiltration.escalation_exposed': {
    week: number
    caseId: Id
    caseTitle: string
    summary: string
    infiltrationAwareness?: number
    infiltrationProbeProgress?: number
    infiltrationStage?: 'probing' | 'exposed' | 'violent'
  }
  'infiltration.escalation_violent': {
    week: number
    caseId: Id
    caseTitle: string
    summary: string
    infiltrationAwareness?: number
    infiltrationProbeProgress?: number
    infiltrationStage?: 'probing' | 'exposed' | 'violent'
  }
  'infiltration.cover_strain': {
    week: number
    caseId: Id
    caseTitle: string
    summary: string
    infiltrationAwareness?: number
    infiltrationProbeProgress?: number
    infiltrationStage?: 'probing' | 'exposed' | 'violent'
    probeAction?: string
    probeActionSource?: string
    coverRole?: string
    leaveBehindId?: string
    leaveBehindLabel?: string
  }
  'infiltration.weekly_encounter': {
    week: number
    caseId: Id
    caseTitle: string
    summary: string
    infiltrationAwareness?: number
    infiltrationProbeProgress?: number
    infiltrationStage?: 'probing' | 'exposed' | 'violent'
    probeAction?: string
    probeActionSource?: string
    coverRole?: string
    leaveBehindId?: string
    leaveBehindLabel?: string
  }
  'infiltration.leave_behind_tradeoff': {
    week: number
    caseId: Id
    caseTitle: string
    summary: string
    infiltrationAwareness?: number
    infiltrationProbeProgress?: number
    infiltrationStage?: 'probing' | 'exposed' | 'violent'
    probeAction?: string
    probeActionSource?: string
    coverRole?: string
    leaveBehindId?: string
    leaveBehindLabel?: string
  }
  'concealment.activated': {
    week: number
    caseId: Id
    caseTitle: string
    mode: 'hidden' | 'displaced'
    reason: string
    summary: string
    detectionConfidence?: number
    displacementTarget?: Id | null
  }
  'system.academy_upgraded': {
    week: number
    tierBefore: number
    tierAfter: number
    fundingBefore: number
    fundingAfter: number
    cost: number
  }
  'staff.coping.applied': {
    week: number
    agentId: Id
    streak: number
    policy: 'permitted' | 'restricted' | 'prohibited'
  }
  'staff.coping.misconduct': {
    week: number
    agentId: Id
    policy: 'restricted' | 'prohibited'
  }
  'staff.side_work.resolved': {
    week: number
    agentId: Id
    optionId: 'offBooksCourier' | 'trustedCourier'
    outcome: 'paid' | 'lockout'
    fundingDelta: number
    fatigueDelta: number
  }
}

export type OperationEventType = keyof OperationEventPayloadMap

export interface OperationEventTypeToSourceSystemMap {
  'system.equipment_recovered': 'system'
  'assignment.team_assigned': 'assignment'
  'assignment.team_unassigned': 'assignment'
  'case.resolved': 'incident'
  'case.partially_resolved': 'incident'
  'case.failed': 'incident'
  'case.escalated': 'incident'
  'case.spawned': 'incident'
  'case.raid_converted': 'incident'
  'case.aggregate_battle': 'incident'
  'intel.report_generated': 'intel'
  'agent.training_started': 'agent'
  'agent.training_completed': 'agent'
  'agent.training_cancelled': 'agent'
  'agent.relationship_changed': 'agent'
  'agent.instructor_assigned': 'agent'
  'agent.instructor_unassigned': 'agent'
  'agent.injured': 'agent'
  'agent.killed': 'agent'
  'agent.betrayed': 'agent'
  'agent.resigned': 'agent'
  'agent.promoted': 'agent'
  'agent.hired': 'agent'
  'progression.xp_gained': 'agent'
  'system.recruitment_expired': 'system'
  'recruitment.candidate_departed': 'system'
  'system.recruitment_generated': 'system'
  'system.party_cards_drawn': 'system'
  'recruitment.scouting_initiated': 'intel'
  'recruitment.scouting_refined': 'intel'
  'recruitment.intel_confirmed': 'intel'
  'production.queue_completed': 'production'
  'production.queue_started': 'production'
  'equipment.recovery_started': 'production'
  'equipment.recovery_completed': 'production'
  'equipment.auto_scrap_policy_changed': 'production'
  'equipment.auto_scrap_routed': 'production'
  'equipment.instance_materialized': 'agent'
  'equipment.instance_destroyed': 'agent'
  'equipment.instance_reaggregated': 'agent'
  'equipment.instance_condition_repaired': 'agent'
  'equipment.containment_class_deficiency_recorded': 'agent'
  'equipment.containment_class_inspected': 'agent'
  'equipment.containment_class_stabilized': 'agent'
  'equipment.instance_station_mutated': 'agent'
  'equipment.containment_barrier_integrity_changed': 'agent'
  'equipment.combat_stim_activated': 'agent'
  'equipment.combat_stim_overdrive_expired': 'agent'
  'equipment.combat_stim_disposed': 'agent'
  'equipment.combat_stim_reaggregated': 'agent'
  'market.shifted': 'production'
  'market.transaction_recorded': 'production'
  'market.emergency_gray_market_waiver_granted': 'production'
  'market.emergency_gray_market_waiver_accountability_closed': 'production'
  'market.emergency_gray_market_fallout_tick': 'production'
  'faction.standing_changed': 'faction'
  'faction.unlock_available': 'faction'
  'agency.containment_updated': 'system'
  'agency.front_business.opened': 'system'
  'agency.front_business.resolved': 'system'
  'directive.applied': 'system'
  'support.shortfall': 'system'
  'infiltration.awareness_complication': 'system'
  'infiltration.escalation_exposed': 'system'
  'infiltration.escalation_violent': 'system'
  'infiltration.cover_strain': 'system'
  'infiltration.weekly_encounter': 'system'
  'infiltration.leave_behind_tradeoff': 'system'
  'concealment.activated': 'system'
  'system.academy_upgraded': 'system'
  'staff.coping.applied': 'agent'
  'staff.coping.misconduct': 'agent'
  'staff.side_work.resolved': 'agent'
}

export const EVENT_TYPE_TO_SOURCE_SYSTEM: Readonly<OperationEventTypeToSourceSystemMap> = {
  'system.equipment_recovered': 'system',
  'assignment.team_assigned': 'assignment',
  'assignment.team_unassigned': 'assignment',
  'case.resolved': 'incident',
  'case.partially_resolved': 'incident',
  'case.failed': 'incident',
  'case.escalated': 'incident',
  'case.spawned': 'incident',
  'case.raid_converted': 'incident',
  'case.aggregate_battle': 'incident',
  'intel.report_generated': 'intel',
  'agent.training_started': 'agent',
  'agent.training_completed': 'agent',
  'agent.training_cancelled': 'agent',
  'agent.relationship_changed': 'agent',
  'agent.instructor_assigned': 'agent',
  'agent.instructor_unassigned': 'agent',
  'agent.injured': 'agent',
  'agent.killed': 'agent',
  'agent.betrayed': 'agent',
  'agent.resigned': 'agent',
  'agent.promoted': 'agent',
  'agent.hired': 'agent',
  'progression.xp_gained': 'agent',
  'system.recruitment_expired': 'system',
  'recruitment.candidate_departed': 'system',
  'system.recruitment_generated': 'system',
  'system.party_cards_drawn': 'system',
  'recruitment.scouting_initiated': 'intel',
  'recruitment.scouting_refined': 'intel',
  'recruitment.intel_confirmed': 'intel',
  'production.queue_completed': 'production',
  'production.queue_started': 'production',
  'equipment.recovery_started': 'production',
  'equipment.recovery_completed': 'production',
  'equipment.auto_scrap_policy_changed': 'production',
  'equipment.auto_scrap_routed': 'production',
  'equipment.instance_materialized': 'agent',
  'equipment.instance_destroyed': 'agent',
  'equipment.instance_reaggregated': 'agent',
  'equipment.instance_condition_repaired': 'agent',
  'equipment.containment_class_deficiency_recorded': 'agent',
  'equipment.containment_class_inspected': 'agent',
  'equipment.containment_class_stabilized': 'agent',
  'equipment.instance_station_mutated': 'agent',
  'equipment.containment_barrier_integrity_changed': 'agent',
  'equipment.combat_stim_activated': 'agent',
  'equipment.combat_stim_overdrive_expired': 'agent',
  'equipment.combat_stim_disposed': 'agent',
  'equipment.combat_stim_reaggregated': 'agent',
  'market.shifted': 'production',
  'market.transaction_recorded': 'production',
  'market.emergency_gray_market_waiver_granted': 'production',
  'market.emergency_gray_market_waiver_accountability_closed': 'production',
  'market.emergency_gray_market_fallout_tick': 'production',
  'faction.standing_changed': 'faction',
  'faction.unlock_available': 'faction',
  'agency.containment_updated': 'system',
  'agency.front_business.opened': 'system',
  'agency.front_business.resolved': 'system',
  'directive.applied': 'system',
  'support.shortfall': 'system',
  'infiltration.awareness_complication': 'system',
  'infiltration.escalation_exposed': 'system',
  'infiltration.escalation_violent': 'system',
  'infiltration.cover_strain': 'system',
  'infiltration.weekly_encounter': 'system',
  'infiltration.leave_behind_tradeoff': 'system',
  'concealment.activated': 'system',
  'system.academy_upgraded': 'system',
  'staff.coping.applied': 'agent',
  'staff.coping.misconduct': 'agent',
  'staff.side_work.resolved': 'agent',
}

export type OperationEventSourceSystemFor<TType extends OperationEventType> =
  OperationEventTypeToSourceSystemMap[TType]

export function inferOperationEventSourceSystem<TType extends OperationEventType>(type: TType) {
  return EVENT_TYPE_TO_SOURCE_SYSTEM[type] as OperationEventSourceSystemFor<TType>
}

export type OperationEvent<TType extends OperationEventType = OperationEventType> =
  TType extends OperationEventType
    ? {
        readonly id: string
        readonly schemaVersion: 1 | 2
        readonly type: TType
        readonly sourceSystem: OperationEventSourceSystemFor<TType>
        readonly payload: Readonly<OperationEventPayloadMap[TType]>
        readonly timestamp: string
      }
    : never
