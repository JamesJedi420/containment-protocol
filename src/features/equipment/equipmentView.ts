// cspell:words medkits
import { projectVisualBinding } from '../../domain/visualAssetBindingRegistry'
import type { AuthoredBinding } from '../../domain/visualAssetBindingRegistry'
import { type GameState } from '../../domain/models'
import { getFabricationInputDensityProfile } from '../../domain/materialDensity'
import {
  type AgentLoadoutReadinessSummary,
  type EquipmentLoadoutSummary,
  type EquipmentSlotKind,
  EQUIPMENT_SLOT_KINDS,
  EQUIPMENT_SLOT_LABELS,
  buildAgentEquipmentSummary,
  buildAgentLoadoutReadinessSummary,
  getEquipmentLabel,
  getRoleCompatibleEquipmentDefinitions,
  getEquipmentSlotItemId,
  getEquipmentTags,
  getEquipmentCatalogEntries,
} from '../../domain/equipment'
import { inventoryItemLabels, productionCatalog } from '../../data/production'
import {
  resolveEquipmentDeconstructionSources,
  resolveEquipmentDeconstructionPreview,
  getEquipmentRecoveryIssueLabel,
  getEquipmentDeconstructionSourceIssueLabel,
  type EquipmentDeconstructionSourceRef,
} from '../../domain/sim/equipmentDeconstruction'
import {
  canEquipStoredEquipmentInstance,
  getCatalogEquipmentStock,
} from '../../domain/sim/equipment'
import { resolveEquipmentGradeProjection } from '../../domain/equipmentGrade'
import {
  EQUIPMENT_GRADE_DEFINITIONS,
  getEquipmentGradeDefinition,
  type EquipmentGradeId,
} from '../../domain/equipmentGrade'
import {
  AUTO_SCRAP_MAX_ATTEMPTS_PER_WEEK,
  getEquipmentAutoScrapReasonLabel,
  resolveEquipmentAutoScrapPreview,
} from '../../domain/equipmentAutoScrap'
import {
  getCombatStimActivationReasonLabel,
  getCombatStimStoredInstanceDisposalViews,
  resolveCombatStimActivation,
  resolveCombatStimDisposal,
  resolveCombatStimReaggregation,
  resolveCombatStimReturnToLot,
  resolveEffectiveResponderEnergyBand,
  type CombatStimDisposalReasonCode,
  type CombatStimReaggregationReasonCode,
  type CombatStimReturnToLotReasonCode,
} from '../../domain/combatStim'
import { isAuthoredWorkshopIntegrityInstanceId } from '../../domain/departmentWorkshopIntegrityQualityMapping'
import { getRequiredRepairSparePartId } from '../../domain/sparePartSuitability'
import {
  getPaidRepairFailureLabel,
  quotePaidEquipmentRepair,
} from '../../domain/paidEquipmentRepair'

import {
  COMBAT_STIM_DEFINITION_ID,
  canInspectContainmentClassIntegrity,
  canStabilizeContainmentClassDeficiency,
  getEquipmentInstanceAtAgentSlot,
  getEquipmentInstanceBatchInputs,
  isCanonicalCombatStimPayload,
  isEquipmentInstanceClaimedForRecovery,
  listStoredEquipmentInstances,
  resolveFabricationOriginForDefinition,
} from '../../domain/equipmentInstance'
import {
  createDefaultResponderEnergyBudget,
  normalizeEnergyBudget,
} from '../../domain/responderEnergyBudget'
import {
  getPpeDeficitReasonLabel,
  listPersonnelPpeDemandsForAgent,
  projectPersonnelPpeDemandViews,
} from '../../domain/personnelPpeReplacementDemand'
import type {
  PersonnelPpeDemandViewRow,
  PpeDeficitReason,
} from '../../domain/personnelPpeReplacementDemand'

export function getCombatStimPaidRepairViews(game: GameState) {
  return new Map(
    getCombatStimStoredInstanceDisposalViews(game).map(({ instanceId }) => {
      const instance = game.equipmentInstances?.[instanceId]
      return [
        instanceId,
        quotePaidEquipmentRepair(
          game,
          instanceId,
          getRequiredRepairSparePartId(instance?.containmentIntegrity?.classId)
        ),
      ] as const
    })
  )
}

export interface GearRecommendation {
  caseId: string
  caseTitle: string
  stage: number
  deadlineRemaining: number
  itemId: string
  itemName: string
  stock: number
  queued: number
  reason: string
}

export interface EquipmentLoadoutOptionView {
  itemId: string
  itemName: string
  tags: string[]
  stock: number
  instanceId?: string
  instanceLabel?: string
  doseLabel?: string
}

const emfSensorIcon = {
  assetId: 'cp-emf-sensors-icon-v1',
  path: 'equipment/emf_sensors.svg',
} as const

const tacticalRadioProp = {
  assetId: 'cp-tactical-radio-prop-v1',
  path: 'equipment/tactical_radio.png',
} as const

const trackedEquipmentBindings: readonly AuthoredBinding[] = [
  { subjectId: 'tactical_radio', role: 'prop', assetId: tacticalRadioProp.assetId },
  { subjectId: 'emf_sensors', role: 'icon', assetId: emfSensorIcon.assetId },
]

export interface EquipmentInstanceMaterializationView {
  iconPath?: string
  propPath?: string
  itemId: string
  itemName: string
  aggregateStock: number
  storedInstanceCount: number
  equippedInstanceCount: number
  canMaterialize: boolean
  materializationBlocker?: 'damaged_aggregate_stock' | 'no_materializable_stock'
  materializationSources: Array<{
    source: EquipmentDeconstructionSourceRef
    label: string
    quantity: number
    available: boolean
    provenanceLabel?: string
  }>
  storedInstances: Array<{
    instanceId: string
    instanceLabel: string
    conditionLabel: string
    provenanceLabel?: string
    batchInputsLabel?: string
    canDestroy: boolean
    destructionBlocker?: 'payload_unsupported' | 'recovery_claimed' | 'authored_workshop_identity'
    canRepairCondition: boolean
    repairCost: number
    repairConditionBlocker?: 'recovery_claimed'
    repairConditionReasonLabel?: string
    canStabilizeContainmentDeficiency: boolean
    canInspectContainmentClassIntegrity: boolean
    canReaggregate: boolean
    reaggregationBlocker?:
      | 'condition_unsupported'
      | 'station_mutation_unsupported'
      | 'payload_unsupported'
      | 'recovery_claimed'
      | 'inventory_capacity_exceeded'
      | 'fabricated_provenance_required'
      | 'authored_workshop_identity'
    canReturnToLot: boolean
    returnToLotBlocker?:
      | 'condition_unsupported'
      | 'station_mutation_unsupported'
      | 'payload_unsupported'
      | 'recovery_claimed'
      | 'inventory_capacity_exceeded'
      | 'lot_unavailable'
  }>
}

export interface EquipmentLoadoutSlotView {
  slot: EquipmentSlotKind
  slotLabel: string
  itemId?: string
  itemName: string
  tags: string[]
  instanceId?: string
  doseLabel?: string
  effectiveEnergyLabel?: string
  combatStimActivation?: {
    available: boolean
    blocker?: string
  }
  overdriveLabel?: string
  ordinaryLifecycle?: {
    canDestroy: boolean
    destructionBlocker?:
      'payload_unsupported' | 'recovery_claimed' | 'agent_not_idle' | 'authored_workshop_identity'
    canReaggregate: boolean
    reaggregationBlocker?:
      | 'condition_unsupported'
      | 'station_mutation_unsupported'
      | 'payload_unsupported'
      | 'recovery_claimed'
      | 'inventory_capacity_exceeded'
      | 'fabricated_provenance_required'
      | 'agent_not_idle'
      | 'authored_workshop_identity'
    canReturnToLot: boolean
    lotReturnBlocker?:
      | 'condition_unsupported'
      | 'station_mutation_unsupported'
      | 'payload_unsupported'
      | 'recovery_claimed'
      | 'inventory_capacity_exceeded'
      | 'lot_unavailable'
      | 'agent_not_idle'
  }
  combatStimLifecycle?: {
    canDispose: boolean
    disposeBlocker?: CombatStimDisposalReasonCode
    canReaggregate: boolean
    reaggregationBlocker?: CombatStimReaggregationReasonCode
    canReturnToLot: boolean
    lotReturnBlocker?: CombatStimReturnToLotReasonCode
  }
  stockOptions: EquipmentLoadoutOptionView[]
}

export interface AgentPpeDemandView {
  demandId: string
  requirementId: string
  slot: EquipmentSlotKind
  requiredDefinitionId: string
  requiredItemName: string
  unmet: boolean
  fulfillable: boolean
  reasons: readonly PpeDeficitReason[]
  reasonLabels: string[]
  reasonSummary: string
}

export interface AgentEquipmentLoadoutView {
  agentId: string
  agentName: string
  role: string
  assignmentState: string
  editable: boolean
  blockedReason?: string
  summary: EquipmentLoadoutSummary
  readiness: AgentLoadoutReadinessSummary
  ppeDemands: AgentPpeDemandView[]
  slots: EquipmentLoadoutSlotView[]
}

export interface EquipmentDeconstructionView {
  itemId: string
  itemName: string
  stock: number
  source: EquipmentDeconstructionSourceRef
  sourceLabel: string
  sourceQuantity: number
  sources: EquipmentDeconstructionSourceView[]
  gradeLabel: string
  available: boolean
  pathLabel: string
  materialSummary: string
  wasteLabel: string
  durationLabel: string
  conditionLabel: string
  explanation: string
  blocker?: string
}

export interface EquipmentDeconstructionSourceView {
  source: EquipmentDeconstructionSourceRef
  value: string
  label: string
  quantity: number
  gradeLabel: string
  available: boolean
  blocker?: string
}

export interface EquipmentDeconstructionQueueView {
  id: string
  itemName: string
  gradeLabel: string
  pathLabel: string
  materialSummary: string
  remainingLabel: string
  sourceLabel: string
}

export interface EquipmentAutoScrapEntryView {
  itemId: string
  itemName: string
  quantity: number
  gradeLabel: string
  decision: 'include' | 'exclude'
  reasonLabel: string
}

export interface EquipmentAutoScrapView {
  enabled: boolean
  weeklyUnitLimit: number
  configuredThresholdGradeId?: EquipmentGradeId
  configuredThresholdLabel?: string
  previewThresholdGradeId: EquipmentGradeId
  previewThresholdLabel: string
  thresholdOptions: ReadonlyArray<Readonly<{ gradeId: EquipmentGradeId; label: string }>>
  includedItemCount: number
  includedQuantity: number
  excludedItemCount: number
  excludedQuantity: number
  entries: EquipmentAutoScrapEntryView[]
}

function getRecoveryPathLabel(pathId: 'component_reclamation' | 'ritual_disassembly') {
  return pathId === 'component_reclamation' ? 'Component reclamation' : 'Ritual disassembly'
}

function formatRecoveryMaterials(materials: readonly { materialName: string; quantity: number }[]) {
  return materials.map((material) => `${material.materialName} ×${material.quantity}`).join(', ')
}

function sourceValue(source: EquipmentDeconstructionSourceRef) {
  if (source.kind === 'catalog') return 'catalog'
  return source.kind === 'fabricated_lot'
    ? `fabricated:${source.fabricationQueueId}`
    : `instance:${source.instanceId}`
}

export function getEquipmentDeconstructionViews(
  game: GameState,
  selectedSources: Readonly<Record<string, EquipmentDeconstructionSourceRef>> = {}
): EquipmentDeconstructionView[] {
  return getEquipmentCatalogEntries()
    .map((definition) => {
      const sourceChoices = resolveEquipmentDeconstructionSources(game, definition.id)
      const aggregateStock = Math.max(0, Math.trunc(game.inventory[definition.id] ?? 0))
      const hasInstanceSource = sourceChoices.some(
        (choice) => choice.source.kind === 'equipment_instance'
      )
      if (aggregateStock < 1 && !hasInstanceSource) return undefined
      const requestedSource = selectedSources[definition.id] ?? { kind: 'catalog' as const }
      const requestedChoice = sourceChoices.find(
        (choice) => sourceValue(choice.source) === sourceValue(requestedSource)
      )
      const ordinaryInstanceFallback =
        selectedSources[definition.id] === undefined && definition.id !== COMBAT_STIM_DEFINITION_ID
          ? sourceChoices.find(
              (choice) => choice.available && choice.source.kind === 'equipment_instance'
            )?.source
          : undefined
      const selectedSource = requestedChoice
        ? requestedChoice.available || selectedSources[definition.id] !== undefined
          ? requestedSource
          : (ordinaryInstanceFallback ?? requestedSource)
        : (sourceChoices.find((choice) => choice.available)?.source ?? {
            kind: 'catalog' as const,
          })
      const preview = resolveEquipmentDeconstructionPreview(game, definition.id, selectedSource)
      if (!preview) return undefined
      const sources: EquipmentDeconstructionSourceView[] = sourceChoices.map((choice) => {
        const sourcePreview = resolveEquipmentDeconstructionPreview(
          game,
          definition.id,
          choice.source
        )!
        return {
          source: choice.source,
          value: sourceValue(choice.source),
          label: choice.label,
          quantity: choice.quantity,
          gradeLabel: sourcePreview.resolution.projection.label,
          available: sourcePreview.resolution.available && choice.quantity > 0,
          ...(!sourcePreview.resolution.available
            ? {
                blocker: choice.issueCode
                  ? getEquipmentDeconstructionSourceIssueLabel(choice.issueCode)
                  : sourcePreview.resolution.issues.map(getEquipmentRecoveryIssueLabel).join('; '),
              }
            : {}),
        }
      })
      if (!preview.resolution.available) {
        return {
          itemId: definition.id,
          itemName: definition.name,
          stock: preview.stock,
          source: selectedSource,
          sourceLabel: preview.sourceLabel,
          sourceQuantity: preview.sourceQuantity,
          sources,
          gradeLabel: preview.resolution.projection.label,
          available: false,
          pathLabel: 'Recovery unavailable',
          materialSummary: 'No safe recovery projection',
          wasteLabel: 'Waste unknown',
          durationLabel: 'Duration unknown',
          conditionLabel:
            sourceChoices.find(
              (choice) => sourceValue(choice.source) === sourceValue(selectedSource)
            )?.condition === 'damaged' ||
            (selectedSource.kind !== 'equipment_instance' &&
              (game.damagedEquipmentQueue ?? []).includes(definition.id))
              ? 'Damaged'
              : 'Operational',
          explanation: 'This item cannot enter the bounded recovery flow.',
          blocker: preview.sourceIssueCode
            ? getEquipmentDeconstructionSourceIssueLabel(preview.sourceIssueCode)
            : preview.resolution.issues.map(getEquipmentRecoveryIssueLabel).join('; '),
        }
      }
      return {
        itemId: definition.id,
        itemName: definition.name,
        stock: preview.stock,
        source: selectedSource,
        sourceLabel: preview.sourceLabel,
        sourceQuantity: preview.sourceQuantity,
        sources,
        gradeLabel: preview.resolution.projection.label,
        available: true,
        pathLabel: getRecoveryPathLabel(preview.resolution.pathId),
        materialSummary: preview.resolution.materials
          .map(
            (material) =>
              `${inventoryItemLabels[material.materialId] ?? material.materialId} ×${material.quantity}`
          )
          .join(', '),
        wasteLabel: `Waste ${preview.resolution.waste}`,
        durationLabel: `${preview.resolution.durationWeeks} week${preview.resolution.durationWeeks === 1 ? '' : 's'}`,
        conditionLabel: preview.resolution.condition === 'damaged' ? 'Damaged' : 'Operational',
        explanation:
          preview.resolution.pathId === 'component_reclamation'
            ? 'Canonical grade may retain additional components and reduce waste.'
            : 'Canonical grade may increase controlled handling time without increasing yield.',
      }
    })
    .filter((view): view is EquipmentDeconstructionView => Boolean(view))
    .sort((left, right) => left.itemName.localeCompare(right.itemName))
}

export function getEquipmentDeconstructionQueueViews(
  game: GameState
): EquipmentDeconstructionQueueView[] {
  return (game.equipmentDeconstructionQueue ?? []).map((entry) => ({
    id: entry.id,
    itemName: entry.itemName,
    gradeLabel: resolveEquipmentGradeProjection(
      { state: 'graded', gradeId: entry.sourceGradeId },
      entry.sourceGradeVisibility
    ).label,
    pathLabel: getRecoveryPathLabel(entry.pathId),
    materialSummary: formatRecoveryMaterials(entry.outputMaterials),
    remainingLabel: `${entry.remainingWeeks} week${entry.remainingWeeks === 1 ? '' : 's'} remaining`,
    sourceLabel: entry.sourceEquipmentInstanceId
      ? entry.sourceEquipmentInstanceRemaining !== undefined &&
        entry.sourceEquipmentInstanceCapacity !== undefined
        ? `Equipment instance ${entry.sourceEquipmentInstanceId} / ${entry.sourceEquipmentInstanceRemaining} of ${entry.sourceEquipmentInstanceCapacity} doses`
        : `Equipment instance ${entry.sourceEquipmentInstanceId}`
      : entry.sourceFabricationQueueId
        ? `Fabricated batch ${entry.sourceFabricationQueueId}`
        : 'Catalog / unspecified stock',
  }))
}

export function getEquipmentAutoScrapView(
  game: GameState,
  previewThresholdGradeId: EquipmentGradeId
): EquipmentAutoScrapView {
  const policy = game.equipmentAutoScrapPolicy
  const preview = resolveEquipmentAutoScrapPreview(game, previewThresholdGradeId)
  return {
    enabled: policy?.state === 'enabled',
    weeklyUnitLimit: AUTO_SCRAP_MAX_ATTEMPTS_PER_WEEK,
    ...(policy?.state === 'enabled'
      ? {
          configuredThresholdGradeId: policy.thresholdGradeId,
          configuredThresholdLabel: getEquipmentGradeDefinition(policy.thresholdGradeId).label,
        }
      : {}),
    previewThresholdGradeId,
    previewThresholdLabel: getEquipmentGradeDefinition(previewThresholdGradeId).label,
    thresholdOptions: EQUIPMENT_GRADE_DEFINITIONS.map(({ id, label }) => ({
      gradeId: id,
      label,
    })),
    includedItemCount: preview.includedItemCount,
    includedQuantity: preview.includedQuantity,
    excludedItemCount: preview.excludedItemCount,
    excludedQuantity: preview.excludedQuantity,
    entries: preview.entries.map((entry) => ({
      itemId: entry.itemId,
      itemName: entry.itemName,
      quantity: entry.quantity,
      gradeLabel: entry.gradeProjection.label,
      decision: entry.decision,
      reasonLabel: entry.reasonCodes.map(getEquipmentAutoScrapReasonLabel).join('; '),
    })),
  }
}

const ITEM_TAG_HINTS: Record<string, string[]> = {
  ward_seals: ['occult', 'ritual', 'breach', 'ward', 'containment', 'haunt', 'curse'],
  medkits: ['biohazard', 'outbreak', 'injury', 'medical', 'plague', 'toxin', 'fatigue'],
  silver_rounds: ['vampire', 'beast', 'combat', 'predator', 'feral', 'raid'],
  signal_jammers: ['signal', 'relay', 'intel', 'comms', 'surveillance', 'blackout', 'memory'],
  emf_sensors: ['anomaly', 'evidence', 'witness', 'relay', 'surveillance', 'analysis'],
  warding_kits: ['occult', 'ritual', 'containment', 'seal', 'haunt', 'curse'],
  ritual_components: ['ritual', 'anomaly', 'analysis', 'archive'],
}

export function getGearRecommendationsForActiveCases(game: GameState): GearRecommendation[] {
  const unresolved = Object.values(game.cases)
    .filter((currentCase) => currentCase.status !== 'resolved')
    .sort((left, right) => {
      return (
        right.stage - left.stage ||
        left.deadlineRemaining - right.deadlineRemaining ||
        left.title.localeCompare(right.title)
      )
    })

  return unresolved.slice(0, 5).map((currentCase) => {
    const recommendation = chooseBestRecipe(currentCase)
    const queued = game.productionQueue.filter(
      (entry) => entry.outputItemId === recommendation.outputItemId
    ).length
    const stock = game.inventory[recommendation.outputItemId] ?? 0

    return {
      caseId: currentCase.id,
      caseTitle: currentCase.title,
      stage: currentCase.stage,
      deadlineRemaining: currentCase.deadlineRemaining,
      itemId: recommendation.outputItemId,
      itemName: recommendation.outputItemName,
      stock,
      queued,
      reason: buildReason(currentCase, recommendation.outputItemId),
    }
  })
}

function authoredWorkshopIdentityBlocker(
  instanceId: string
): 'authored_workshop_identity' | undefined {
  return isAuthoredWorkshopIntegrityInstanceId(instanceId)
    ? 'authored_workshop_identity'
    : undefined
}

function resolveOrdinaryEquippedLifecycle(
  game: GameState,
  instance: NonNullable<ReturnType<typeof getEquipmentInstanceAtAgentSlot>>,
  agentIdle: boolean
): NonNullable<EquipmentLoadoutSlotView['ordinaryLifecycle']> {
  const recoveryClaimed = isEquipmentInstanceClaimedForRecovery(game, instance.instanceId)
  const aggregateStock = Math.max(0, Math.trunc(game.inventory[instance.definitionId] ?? 0))
  const authoredWorkshopBlocker = authoredWorkshopIdentityBlocker(instance.instanceId)
  const destructionBlocker =
    authoredWorkshopBlocker ??
    (instance.payload
      ? ('payload_unsupported' as const)
      : recoveryClaimed
        ? ('recovery_claimed' as const)
        : agentIdle
          ? undefined
          : ('agent_not_idle' as const))
  const reaggregationBlocker =
    authoredWorkshopBlocker ??
    (instance.stationMutation
      ? ('station_mutation_unsupported' as const)
      : instance.condition !== 'operational'
        ? ('condition_unsupported' as const)
        : instance.payload
          ? ('payload_unsupported' as const)
          : instance.fabricationOrigin
            ? ('fabricated_provenance_required' as const)
            : recoveryClaimed
              ? ('recovery_claimed' as const)
              : !Number.isSafeInteger(aggregateStock) || aggregateStock >= Number.MAX_SAFE_INTEGER
                ? ('inventory_capacity_exceeded' as const)
                : agentIdle
                  ? undefined
                  : ('agent_not_idle' as const))
  let lotReturnBlocker:
    | 'condition_unsupported'
    | 'station_mutation_unsupported'
    | 'payload_unsupported'
    | 'recovery_claimed'
    | 'inventory_capacity_exceeded'
    | 'lot_unavailable'
    | 'agent_not_idle'
    | undefined
  if (instance.fabricationOrigin) {
    if (instance.stationMutation) {
      lotReturnBlocker = 'station_mutation_unsupported'
    } else if (instance.condition !== 'operational') {
      lotReturnBlocker = 'condition_unsupported'
    } else if (instance.payload) {
      lotReturnBlocker = 'payload_unsupported'
    } else if (recoveryClaimed) {
      lotReturnBlocker = 'recovery_claimed'
    } else if (!Number.isSafeInteger(aggregateStock) || aggregateStock >= Number.MAX_SAFE_INTEGER) {
      lotReturnBlocker = 'inventory_capacity_exceeded'
    } else {
      const resolved = resolveFabricationOriginForDefinition(
        game,
        instance.definitionId,
        instance.fabricationOrigin
      )
      const lot = resolved.ok ? game.fabricatedEquipmentLots?.[resolved.origin.queueId] : undefined
      const tracked = Math.max(0, Math.trunc(lot?.trackedInstanceUnits ?? 0))
      if (!resolved.ok || !lot || tracked < 1) {
        lotReturnBlocker = 'lot_unavailable'
      } else if (!agentIdle) {
        lotReturnBlocker = 'agent_not_idle'
      }
    }
  }
  return {
    canDestroy: destructionBlocker === undefined,
    canReaggregate: reaggregationBlocker === undefined,
    canReturnToLot: Boolean(instance.fabricationOrigin) && lotReturnBlocker === undefined,
    ...(destructionBlocker ? { destructionBlocker } : {}),
    ...(reaggregationBlocker ? { reaggregationBlocker } : {}),
    ...(lotReturnBlocker ? { lotReturnBlocker } : {}),
  }
}

function resolveEquippedCombatStimLifecycle(
  game: GameState,
  instance: NonNullable<ReturnType<typeof getEquipmentInstanceAtAgentSlot>>
): NonNullable<EquipmentLoadoutSlotView['combatStimLifecycle']> {
  const disposal = resolveCombatStimDisposal(game, instance.instanceId)
  const reaggregation = resolveCombatStimReaggregation(game, instance.instanceId)
  const returnToLot = resolveCombatStimReturnToLot(game, instance.instanceId)
  const hasFabricationOrigin = instance.fabricationOrigin !== undefined
  return {
    canDispose: disposal.canDispose,
    ...(disposal.canDispose || !disposal.reasonCode ? {} : { disposeBlocker: disposal.reasonCode }),
    canReaggregate: reaggregation.canReaggregate,
    ...(reaggregation.canReaggregate || !reaggregation.reasonCode
      ? {}
      : { reaggregationBlocker: reaggregation.reasonCode }),
    canReturnToLot: hasFabricationOrigin && returnToLot.canReturnToLot,
    ...(hasFabricationOrigin && !returnToLot.canReturnToLot && returnToLot.reasonCode
      ? { lotReturnBlocker: returnToLot.reasonCode }
      : {}),
  }
}

export function getAgentEquipmentLoadoutViews(game: GameState): AgentEquipmentLoadoutView[] {
  return Object.values(game.agents)
    .filter((agent) => agent.status !== 'dead')
    .sort((left, right) => left.name.localeCompare(right.name))
    .map((agent) => {
      const editable = agent.status === 'active' && (agent.assignment?.state ?? 'idle') === 'idle'
      const blockedReason = editable
        ? undefined
        : agent.assignment?.state === 'assigned'
          ? 'Locked while deployed.'
          : agent.assignment?.state === 'training'
            ? 'Locked during training.'
            : agent.assignment?.state === 'recovery'
              ? 'Locked during recovery.'
              : agent.status !== 'active'
                ? 'Unavailable for loadout changes.'
                : 'Locked.'

      const ppeDemands: AgentPpeDemandView[] = listPersonnelPpeDemandsForAgent(game, agent.id)
        .filter((packet) => packet.unmet)
        .map((packet) => ({
          demandId: packet.demandId,
          requirementId: packet.requirementId,
          slot: packet.slot,
          requiredDefinitionId: packet.requiredDefinitionId,
          requiredItemName: getEquipmentLabel(packet.requiredDefinitionId),
          unmet: packet.unmet,
          fulfillable: packet.fulfillable,
          reasons: packet.reasons,
          reasonLabels: packet.reasons.map((reason) => getPpeDeficitReasonLabel(reason)),
          reasonSummary: packet.reasons
            .map((reason) => getPpeDeficitReasonLabel(reason))
            .join('; '),
        }))

      return {
        agentId: agent.id,
        agentName: agent.name,
        role: agent.role,
        assignmentState: agent.assignment?.state ?? 'idle',
        editable,
        blockedReason,
        summary: buildAgentEquipmentSummary(agent),
        readiness: buildAgentLoadoutReadinessSummary(agent, { state: game }),
        ppeDemands,
        slots: EQUIPMENT_SLOT_KINDS.map((slot) => {
          const itemId = getEquipmentSlotItemId(agent.equipmentSlots, slot)
          const equippedInstance = getEquipmentInstanceAtAgentSlot(game, agent.id, slot)
          const combatStimActivation =
            equippedInstance?.definitionId === COMBAT_STIM_DEFINITION_ID
              ? resolveCombatStimActivation(game, equippedInstance.instanceId)
              : undefined
          const compatibleDefinitions = getRoleCompatibleEquipmentDefinitions(slot, agent.role)
          const compatibleIds = new Set(compatibleDefinitions.map((definition) => definition.id))
          const storedInstances = listStoredEquipmentInstances(game)
            .filter(
              (instance) =>
                compatibleIds.has(instance.definitionId) &&
                canEquipStoredEquipmentInstance(game, instance.instanceId, agent.id, slot)
            )
            .map((instance) => ({
              itemId: instance.definitionId,
              itemName: getEquipmentLabel(instance.definitionId),
              tags: getCompatibleItemTags(instance.definitionId),
              stock: 0,
              instanceId: instance.instanceId,
              instanceLabel: instance.instanceId,
              doseLabel:
                instance.definitionId === COMBAT_STIM_DEFINITION_ID
                  ? isCanonicalCombatStimPayload(instance.payload)
                    ? `${instance.payload.remaining}/${instance.payload.capacity} doses`
                    : 'Dose state unavailable'
                  : undefined,
            }))
          return {
            slot,
            slotLabel: EQUIPMENT_SLOT_LABELS[slot],
            itemId,
            itemName: itemId ? getEquipmentLabel(itemId) : 'Empty slot',
            tags: itemId ? getCompatibleItemTags(itemId) : [],
            instanceId: equippedInstance?.instanceId,
            doseLabel:
              equippedInstance?.definitionId === COMBAT_STIM_DEFINITION_ID
                ? isCanonicalCombatStimPayload(equippedInstance.payload)
                  ? `${equippedInstance.payload.remaining}/${equippedInstance.payload.capacity} doses`
                  : 'Dose state unavailable'
                : undefined,
            effectiveEnergyLabel:
              equippedInstance?.definitionId === COMBAT_STIM_DEFINITION_ID
                ? `${normalizeEnergyBudget(agent.energyBudget ?? createDefaultResponderEnergyBudget()).reserveBand} → ${combatStimActivation?.effectiveBand ?? resolveEffectiveResponderEnergyBand(agent)}`
                : undefined,
            combatStimActivation: combatStimActivation
              ? {
                  available: combatStimActivation.available,
                  blocker: combatStimActivation.reasonCode
                    ? getCombatStimActivationReasonLabel(combatStimActivation.reasonCode)
                    : undefined,
                }
              : undefined,
            overdriveLabel:
              equippedInstance?.definitionId === COMBAT_STIM_DEFINITION_ID &&
              agent.overdrive?.source?.kind === 'combat_stim'
                ? agent.overdrive.active
                  ? 'Combat Stim overdrive active'
                  : `Combat Stim recovery debt: ${agent.overdrive.recoveryDebt}`
                : undefined,
            ordinaryLifecycle:
              equippedInstance && equippedInstance.definitionId !== COMBAT_STIM_DEFINITION_ID
                ? resolveOrdinaryEquippedLifecycle(game, equippedInstance, editable)
                : undefined,
            combatStimLifecycle:
              equippedInstance && equippedInstance.definitionId === COMBAT_STIM_DEFINITION_ID
                ? resolveEquippedCombatStimLifecycle(game, equippedInstance)
                : undefined,
            stockOptions: [
              ...compatibleDefinitions
                .map((definition) => ({
                  itemId: definition.id,
                  itemName: definition.name,
                  tags: [...definition.tags],
                  stock: getCatalogEquipmentStock(game, definition.id),
                }))
                .filter((option) => option.stock > 0)
                .sort(
                  (left, right) =>
                    right.stock - left.stock || left.itemName.localeCompare(right.itemName)
                ),
              ...storedInstances,
            ],
          } satisfies EquipmentLoadoutSlotView
        }),
      } satisfies AgentEquipmentLoadoutView
    })
}

export function getPersonnelPpeDemandBoardViews(game: GameState): PersonnelPpeDemandViewRow[] {
  return projectPersonnelPpeDemandViews(game)
}

export function getEquipmentInstanceMaterializationViews(
  game: GameState
): EquipmentInstanceMaterializationView[] {
  return getEquipmentCatalogEntries()
    .map((definition) => {
      const instances = Object.values(game.equipmentInstances ?? {}).filter(
        (instance) => instance.definitionId === definition.id
      )
      const aggregateStock = Math.max(0, Math.trunc(game.inventory[definition.id] ?? 0))
      const hasDamagedAggregateStock = (game.damagedEquipmentQueue ?? []).includes(definition.id)
      const sources = resolveEquipmentDeconstructionSources(game, definition.id)
      const materializationSources = sources
        .filter(
          (choice) => choice.source.kind === 'catalog' || choice.source.kind === 'fabricated_lot'
        )
        .map((choice) => ({
          source: choice.source,
          label: choice.label,
          quantity: choice.quantity,
          available: !hasDamagedAggregateStock && aggregateStock > 0 && choice.quantity > 0,
          ...(choice.source.kind === 'fabricated_lot'
            ? {
                provenanceLabel:
                  choice.gradeProjection.state === 'graded'
                    ? getEquipmentGradeDefinition(choice.gradeProjection.gradeId).label
                    : 'Grade unknown',
              }
            : {}),
        }))
      const canMaterialize = materializationSources.some((source) => source.available)
      // Combat Stim disposal / re-aggregation remain on the dedicated Combat Stim surface.
      const storedInstances =
        definition.id === COMBAT_STIM_DEFINITION_ID
          ? []
          : listStoredEquipmentInstances(game, definition.id).map((instance) => {
              const recoveryClaimed = isEquipmentInstanceClaimedForRecovery(
                game,
                instance.instanceId
              )
              const authoredWorkshopBlocker = authoredWorkshopIdentityBlocker(instance.instanceId)
              const destructionBlocker =
                authoredWorkshopBlocker ??
                (instance.payload
                  ? ('payload_unsupported' as const)
                  : recoveryClaimed
                    ? ('recovery_claimed' as const)
                    : undefined)
              const repairPreview = quotePaidEquipmentRepair(
                game,
                instance.instanceId,
                getRequiredRepairSparePartId(instance.containmentIntegrity?.classId)
              )
              const repairConditionBlocker =
                !repairPreview.eligible && repairPreview.failure === 'recovery_claimed'
                  ? ('recovery_claimed' as const)
                  : undefined
              const repairConditionReasonLabel =
                instance.condition === 'damaged' && !repairPreview.eligible && repairPreview.failure
                  ? getPaidRepairFailureLabel(repairPreview.failure)
                  : undefined
              const reaggregationBlocker =
                authoredWorkshopBlocker ??
                (instance.stationMutation
                  ? ('station_mutation_unsupported' as const)
                  : instance.condition !== 'operational'
                    ? ('condition_unsupported' as const)
                    : instance.payload
                      ? ('payload_unsupported' as const)
                      : instance.fabricationOrigin
                        ? ('fabricated_provenance_required' as const)
                        : recoveryClaimed
                          ? ('recovery_claimed' as const)
                          : !Number.isSafeInteger(aggregateStock) ||
                              aggregateStock >= Number.MAX_SAFE_INTEGER
                            ? ('inventory_capacity_exceeded' as const)
                            : undefined)
              const returnToLotBlocker = !instance.fabricationOrigin
                ? undefined
                : instance.stationMutation
                  ? ('station_mutation_unsupported' as const)
                  : instance.condition !== 'operational'
                    ? ('condition_unsupported' as const)
                    : instance.payload
                      ? ('payload_unsupported' as const)
                      : recoveryClaimed
                        ? ('recovery_claimed' as const)
                        : !Number.isSafeInteger(aggregateStock) ||
                            aggregateStock >= Number.MAX_SAFE_INTEGER
                          ? ('inventory_capacity_exceeded' as const)
                          : (() => {
                              const resolved = resolveFabricationOriginForDefinition(
                                game,
                                definition.id,
                                instance.fabricationOrigin
                              )
                              if (!resolved.ok) return 'lot_unavailable' as const
                              const lot = game.fabricatedEquipmentLots?.[resolved.origin.queueId]
                              const tracked = Math.max(
                                0,
                                Math.trunc(lot?.trackedInstanceUnits ?? 0)
                              )
                              return !lot || tracked < 1 ? ('lot_unavailable' as const) : undefined
                            })()
              const batchInputs = getEquipmentInstanceBatchInputs(game, instance.instanceId)
              return {
                ...(batchInputs && {
                  batchInputsLabel: batchInputs
                    .map((row) => {
                      const profile = getFabricationInputDensityProfile(row)
                      const density = profile
                        ? `${profile.densityClass} density`
                        : 'density unknown'
                      return `${row.materialName} (${row.form}, ${density}) ×${row.quantity}`
                    })
                    .join(', '),
                }),
                instanceId: instance.instanceId,
                instanceLabel: `${definition.name} — ${instance.instanceId}`,
                conditionLabel: instance.condition === 'damaged' ? 'Damaged' : 'Operational',
                ...(instance.fabricationOrigin
                  ? {
                      provenanceLabel: `Fabricated batch ${instance.fabricationOrigin.queueId} / week ${instance.fabricationOrigin.completedWeek}`,
                    }
                  : {}),
                canDestroy: destructionBlocker === undefined,
                canRepairCondition: repairPreview.eligible,
                repairCost: repairPreview.quotedCost,
                canStabilizeContainmentDeficiency: canStabilizeContainmentClassDeficiency(instance),
                canInspectContainmentClassIntegrity: canInspectContainmentClassIntegrity(
                  instance,
                  game.week
                ),
                canReaggregate: reaggregationBlocker === undefined,
                canReturnToLot:
                  Boolean(instance.fabricationOrigin) && returnToLotBlocker === undefined,
                ...(destructionBlocker ? { destructionBlocker } : {}),
                ...(repairConditionBlocker ? { repairConditionBlocker } : {}),
                ...(repairConditionReasonLabel ? { repairConditionReasonLabel } : {}),
                ...(reaggregationBlocker ? { reaggregationBlocker } : {}),
                ...(returnToLotBlocker ? { returnToLotBlocker } : {}),
              }
            })
      const iconBinding = projectVisualBinding({
        key: { subjectId: definition.id, role: 'icon' },
        authored: trackedEquipmentBindings,
      })
      const propBinding = projectVisualBinding({
        key: { subjectId: definition.id, role: 'prop' },
        authored: trackedEquipmentBindings,
      })
      return {
        itemId: definition.id,
        itemName: definition.name,
        ...(propBinding?.resolvedAssetId === tacticalRadioProp.assetId
          ? { propPath: tacticalRadioProp.path }
          : {}),
        ...(iconBinding?.resolvedAssetId === emfSensorIcon.assetId
          ? { iconPath: emfSensorIcon.path }
          : {}),
        aggregateStock,
        storedInstanceCount: instances.filter((instance) => instance.location.state === 'stored')
          .length,
        equippedInstanceCount: instances.filter(
          (instance) => instance.location.state === 'equipped'
        ).length,
        canMaterialize,
        materializationSources,
        storedInstances,
        ...(aggregateStock > 0 && hasDamagedAggregateStock
          ? { materializationBlocker: 'damaged_aggregate_stock' as const }
          : aggregateStock > 0 && !canMaterialize
            ? { materializationBlocker: 'no_materializable_stock' as const }
            : {}),
      }
    })
    .filter(
      (view) =>
        view.aggregateStock > 0 || view.storedInstanceCount > 0 || view.equippedInstanceCount > 0
    )
    .sort((left, right) => left.itemName.localeCompare(right.itemName))
}

function getCompatibleItemTags(itemId: string) {
  return getEquipmentTags(itemId)
}

function chooseBestRecipe(currentCase: GameState['cases'][string]) {
  const caseTags = new Set(
    [...currentCase.tags, ...currentCase.requiredTags, ...currentCase.preferredTags].map((tag) =>
      tag.toLowerCase()
    )
  )

  const scored = productionCatalog.map((recipe) => {
    const hints = ITEM_TAG_HINTS[recipe.outputItemId] ?? []
    const tagScore = hints.reduce((sum, hint) => (caseTags.has(hint) ? sum + 2 : sum), 0)
    const raidScore = currentCase.kind === 'raid' && recipe.outputItemId === 'silver_rounds' ? 1 : 0
    const urgencyScore = currentCase.stage >= 4 && recipe.outputItemId === 'medkits' ? 1 : 0

    return {
      recipe,
      score: tagScore + raidScore + urgencyScore,
    }
  })

  return scored
    .sort((left, right) => {
      return right.score - left.score || left.recipe.name.localeCompare(right.recipe.name)
    })
    .at(0)!.recipe
}

function buildReason(currentCase: GameState['cases'][string], itemId: string) {
  const hints = ITEM_TAG_HINTS[itemId] ?? []
  const caseTags = [
    ...currentCase.tags,
    ...currentCase.requiredTags,
    ...currentCase.preferredTags,
  ].map((tag) => tag.toLowerCase())
  const matchedTag = hints.find((hint) => caseTags.includes(hint))

  if (matchedTag) {
    return `Matches ${matchedTag} pressure on this operation.`
  }

  if (currentCase.kind === 'raid') {
    return 'Supports multi-team raid pressure and sustainment.'
  }

  if (currentCase.stage >= 4) {
    return 'High-stage operation: keep reserves ready for attrition swings.'
  }

  return 'General-purpose support while this case remains active.'
}
