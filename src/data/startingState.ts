import { issueStarterWorkshopCommand } from '../domain/caseWorkshopCommand'
import { type GameState } from '../domain/models'
import {
  PROTECTED_LAB,
  createStartingProtectedRemoteWorkStation,
} from '../domain/protectedRemoteWorkLab'
import { createSeedCampaignLedger } from '../domain/campaignLedger'
import { createDefaultWeeklyDirectiveState } from '../domain/directives'
import { createInitialFactionState } from '../domain/factions'
import { buildHavenSchedule } from '../domain/settlements/haven'
import { refreshContractBoard } from '../domain/contracts'
import { syncTeamSimulationState } from '../domain/teamSimulation'
import { ensureManagedGameState } from '../domain/gameStateManager'
import { caseTemplateMap, starterCases, starterRoster, starterTeams } from '../domain/templates'
import { createStartingPartyCardState } from './partyCards'
import { createStartingInventory, createStartingMarket } from './production'
import { startingKnowledge } from './startingKnowledge'
import { POST_INCIDENT_REVIEW_STUB_REGISTRY } from '../domain/postIncidentReviewRegistry'
import { DISABLED_EQUIPMENT_AUTO_SCRAP_POLICY } from '../domain/equipmentAutoScrap'
import {
  EMERGENCY_RESPONSE_PRESSURE_SEAL_INSTANCE_ID,
  FIELD_CONTAINMENT_BLAST_DOOR_INSTANCE_ID,
  PROCUREMENT_LOGISTICS_INTERLOCK_INSTANCE_ID,
  createEmergencyResponsePressureSealWorkshopInstance,
  createFieldContainmentBlastDoorWorkshopInstance,
  createProcurementLogisticsInterlockWorkshopInstance,
} from '../domain/departmentWorkshopIntegrityQualityMapping'

const startingStateTemplate: GameState = {
  facilityProtectedRemoteWorkStation: createStartingProtectedRemoteWorkStation(),
  facilityState: {
    facilities: {
      [PROTECTED_LAB.facilityId]: {
        facilityId: PROTECTED_LAB.facilityId,
        category: 'clinical_observation',
        level: 1,
        maxLevel: 1,
        status: 'active',
        effects: {},
      },
    },
  },
  week: 1,
  districtScheduleState: buildHavenSchedule(),
  rngSeed: 1337,
  rngState: 1337,
  gameOver: false,

  directiveState: createDefaultWeeklyDirectiveState(),

  agents: starterRoster,
  staff: {},
  candidates: [],
  recruitmentPool: [],
  teams: starterTeams,
  cases: starterCases,
  caseWorkshopCommand: issueStarterWorkshopCommand(),

  templates: caseTemplateMap,
  reports: [],
  events: [],
  rivalExpeditionProgressPackets: {},
  rivalExpeditionClues: {},
  historicalRouteReplays: {},
  historicalRouteReplayActivationCandidates: [],
  departmentWorkshopWorkOrders: {},
  departmentWorkshopSnapshots: {},
  departmentWorkshopCompletionOutcomes: {},
  departmentWorkshopUnsafeSecondaryIncidents: {},
  caseScopedPrerequisiteProcessingOrders: {},
  caseScopedPrerequisiteProcessingReservations: {},
  caseScopedPrerequisiteProcessingTerminalSignals: {},
  inventory: createStartingInventory(),
  equipmentInstances: {
    [FIELD_CONTAINMENT_BLAST_DOOR_INSTANCE_ID]: createFieldContainmentBlastDoorWorkshopInstance(),
    [EMERGENCY_RESPONSE_PRESSURE_SEAL_INSTANCE_ID]:
      createEmergencyResponsePressureSealWorkshopInstance(),
    [PROCUREMENT_LOGISTICS_INTERLOCK_INSTANCE_ID]:
      createProcurementLogisticsInterlockWorkshopInstance(),
  },
  damagedEquipmentQueue: [],
  // SPE-3190: one authored endowment per fresh campaign, never a hydration fallback grant.
  facilityMaintenanceRecoveryResources: { maintenanceHours: 10, partsReserve: 6 },
  caseQueue: {
    queuedCaseIds: [],
    priorities: {},
  },
  trainingQueue: [],
  productionQueue: [],
  fabricatedEquipmentLots: {},
  equipmentDeconstructionQueue: [],
  equipmentRecoveryOutcomes: {},
  equipmentAutoScrapPolicy: DISABLED_EQUIPMENT_AUTO_SCRAP_POLICY,
  market: createStartingMarket(),
  partyCards: createStartingPartyCardState(),

  knowledge: startingKnowledge,
  informationIntakeReports: {},
  extranormalEventRecords: {},
  unexplainedLocationRecords: {},
  minorAnomalyItemRecords: {},
  namingHazardDescriptorRecords: {},
  recurrentCatastropheRecords: {},
  postIncidentReviewRecords: { ...POST_INCIDENT_REVIEW_STUB_REGISTRY },
  ruleDocumentComplianceRecords: {},
  selfCensoringInformationRecords: {},
  publicDisclosureRecords: {},
  truthLayerRecords: {},
  truthLayerWeeklyProjectionSnapshots: {},
  coverStoryRecords: {},
  coverStoryWeeklyProjectionSnapshots: {},
  patternSourceSeriesRecords: {},
  publishQueueRecords: {},
  publishQueueExecutionReceipts: {},
  modifiableDataPackRecords: {},
  massAnomalousPopulationEmergenceRecords: {},
  visualTriggerHazardRecords: {},
  spe947PlatformRecords: {},
  spe947OperationRecords: {},
  spe947ContentArtifacts: {},
  spe947CounterMemeticPlans: {},
  spe947ContentOwners: {},
  spe947PostCaseMediaCases: {},
  spe947FootageExposureBindings: {},
  spe947TakedownResistanceBindings: {},
  spe947VisualTriggerHazardBindings: {},
  spe947MediaEconomyWeights: {},
  spe947MediaEconomyContinuityBindings: {},
  spe947MediaEconomyCommercializationActors: {},
  spe956PropagationGraphRecords: {},
  spe956SurvivorInformalRegistryRecords: {},
  spe956CollectiveMemoryChannelRecords: {},
  spe956HotlineChannelRecords: {},
  spe956AsyncDiscussionSurfaceRecords: {},
  spe956CommunityAdvisoryBodyRecords: {},
  spe956IncidentBaselineRecords: {},
  affiliationPersonStatusRecords: {},
  entityWelfareReclassificationRecords: {},
  containedPersonTherapeuticCareRecords: {},
  containedPersonMedicationRegimenRecords: {},
  containedPersonCustodyStatusRecords: {},
  coerciveContainedPersonProtocolRecords: {},
  coerciveContainedPersonProtocolWeeklyProjectionSnapshots: {},
  welfareDebtAccountingRecords: {},
  factionEthicsRecords: {},
  accountabilityMatrixRecords: {},
  containedPersonIntegratedHealthBundles: {},
  surveillanceInterventionTuningRecords: {},
  psychologicalResilienceRecords: {},
  cognitiveHazardExposureRecords: {},
  factions: createInitialFactionState(),

  agency: {
    containmentRating: 72,
    clearanceLevel: 1,
    funding: 110,
    supportAvailable: 2,
    maintenanceSpecialistsAvailable: 2, // Default starting value for maintenance capacity
  },

  containmentRating: 72,
  clearanceLevel: 1,
  funding: 110,

  config: {
    maxActiveCases: 7,
    trainingSlots: 4,
    partialMargin: 15,
    stageScalar: 1.15,
    challengeModeEnabled: false,
    durationModel: 'capacity',
    attritionPerWeek: 4,
    probabilityK: 2.4,
    raidCoordinationPenaltyPerExtraTeam: 0.08,
    weeksPerYear: 52,
    fundingBasePerWeek: 8,
    fundingPerResolution: 8,
    fundingPenaltyPerFail: 7,
    fundingPenaltyPerUnresolved: 12,
    containmentWeeklyDecay: 2,
    containmentDeltaPerResolution: 3,
    containmentDeltaPerFail: -4,
    containmentDeltaPerUnresolved: -6,
    clearanceThresholds: [0, 180, 420, 760, 1200],
  },

  campaignLedger: createSeedCampaignLedger(),

  academyTier: 0,
}

export function createStartingState(): GameState {
  return ensureManagedGameState(
    refreshContractBoard(syncTeamSimulationState(structuredClone(startingStateTemplate)))
  )
}

export const startingState = createStartingState()
