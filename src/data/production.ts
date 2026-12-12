// cspell:words medkits
import { randInt } from '../domain/math'
import {
  type FabricatedBatchInputs,
  type MarketPressure,
  type MarketState,
  type ProductionMaterialRequirement,
  type ProductionMaterialForm,
} from '../domain/models'
import { getEquipmentCatalogEntries, getEquipmentDefinition } from '../domain/equipment'
import {
  resolveEquipmentGradeFabricationOutcome,
  validateEquipmentGradeFabricationRule,
  type EquipmentGradeFabricationRule,
} from '../domain/equipmentGradeFabrication'
import {
  getEquipmentGradeCatalogParticipation,
  getEquipmentGradeCatalogVisibility,
} from '../domain/equipmentGradeCatalog'
import type { ProtocolMaterialTemplate } from '../domain/templates/protocolMaterialTemplates'
import type { TemplateBandPolicy } from '../domain/templates/contentTemplateKernel'

export interface ProductionMaterialDefinition {
  materialId: string
  name: string
  description: string
  form: ProductionMaterialForm
  startingStock: number
  fabricationUse?: 'ward_binder'
}

export interface ProductionRecipe {
  recipeId: string
  name: string
  description: string
  outputItemId: string
  outputItemName: string
  outputQuantity: number
  durationWeeks: number
  baseFundingCost: number
  inputMaterials: Record<string, number>
  compatibleInput?: { preferredId: string; use: 'ward_binder' }
  gradeOutputRule: EquipmentGradeFabricationRule
  protocolMaterial?: { template: ProtocolMaterialTemplate; policy: TemplateBandPolicy }
}

export type MarketListingCategory = 'equipment' | 'component' | 'material'

const RECIPE_MARKET_CATEGORY: Record<string, MarketListingCategory> = {
  'ward-seals': 'component',
  'med-kits': 'equipment',
  'combat-stims': 'equipment',
  'silver-rounds': 'component',
  'signal-jammers': 'equipment',
  'emf-sensors': 'equipment',
  'warding-kits': 'equipment',
  'ritual-components': 'component',
}

export function isProductionMaterialForm(value: unknown): value is ProductionMaterialForm {
  return value === 'bulk' || value === 'pellet'
}

/** Validate once before consumers derive stock, labels or recipe inputs. */
export function defineProductionMaterials(definitions: readonly ProductionMaterialDefinition[]) {
  const ids = new Set<string>()
  for (const material of definitions) {
    const id = material?.materialId
    if (
      typeof id !== 'string' ||
      !/^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/.test(id) ||
      id in Object.prototype
    )
      throw new Error(`Invalid production material ID "${id}"`)
    if (ids.has(id)) throw new Error(`Duplicate production material ID "${id}"`)
    if (getEquipmentDefinition(id))
      throw new Error(`Production material ID "${id}" is already used by equipment`)
    ids.add(id)
    if (
      typeof material.name !== 'string' ||
      !material.name.trim() ||
      typeof material.description !== 'string' ||
      !material.description.trim()
    )
      throw new Error(`Missing display text for production material "${id}"`)
    if (!Number.isSafeInteger(material.startingStock) || material.startingStock < 0)
      throw new Error(`Invalid starting stock for production material "${id}"`)
    if (!isProductionMaterialForm(material.form))
      throw new Error(`Invalid form for production material "${id}"`)
    if (material.fabricationUse !== undefined && material.fabricationUse !== 'ward_binder')
      throw new Error(`Invalid fabrication use for production material "${id}"`)
  }
  return Object.freeze(definitions.map((material) => Object.freeze({ ...material })))
}

export const productionMaterialCatalog = defineProductionMaterials([
  {
    materialId: 'electronic_parts',
    name: 'Electronic Parts',
    description: 'Circuit boards, signal relays, and portable sensor housings.',
    form: 'bulk',
    startingStock: 8,
  },
  {
    materialId: 'medical_supplies',
    name: 'Medical Supplies',
    description: 'Bandages, stabilizers, and sterile trauma components.',
    form: 'bulk',
    startingStock: 8,
  },
  {
    materialId: 'occult_reagents',
    name: 'Occult Reagents',
    description: 'Sanctified salts, reactive chalk, and field ritual consumables.',
    form: 'bulk',
    startingStock: 8,
  },
  {
    materialId: 'warding_resin',
    name: 'Warding Resin',
    description: 'Sealant compounds used for wards, barriers, and ritual anchors.',
    form: 'bulk',
    startingStock: 6,
    fabricationUse: 'ward_binder',
  },
  {
    materialId: 'pressed_sealant_pellets',
    name: 'Pressed Sealant Pellets',
    description: 'Premeasured binder pellets for prepared ritual bundles.',
    form: 'pellet',
    startingStock: 0,
    fabricationUse: 'ward_binder',
  },
  {
    materialId: 'ballistic_supplies',
    name: 'Ballistic Supplies',
    description: 'Casings, propellant, and treated payload stock for ammunition runs.',
    form: 'bulk',
    startingStock: 10,
  },
])

export const productionCatalog: ProductionRecipe[] = [
  {
    recipeId: 'ward-seals',
    name: 'Ward Seal Batch',
    description: 'Field-ready containment seals for occult or unstable breach sites.',
    outputItemId: 'ward_seals',
    outputItemName: 'Ward Seals',
    outputQuantity: 2,
    durationWeeks: 2,
    baseFundingCost: 20,
    inputMaterials: {
      occult_reagents: 1,
      warding_resin: 1,
    },
    gradeOutputRule: { kind: 'fixed', gradeId: 'grade_1' },
  },
  {
    recipeId: 'med-kits',
    name: 'Emergency Medkits',
    description: 'Rapid trauma kits for high-fatigue and injury-prone operations.',
    outputItemId: 'medkits',
    outputItemName: 'Emergency Medkits',
    outputQuantity: 1,
    durationWeeks: 1,
    baseFundingCost: 16,
    inputMaterials: {
      medical_supplies: 2,
    },
    gradeOutputRule: { kind: 'catalog' },
  },
  {
    recipeId: 'combat-stims',
    name: 'Combat Stim Batch',
    description: 'Licensed two-dose field stimulant packs for critical response units.',
    outputItemId: 'combat_stims',
    outputItemName: 'Combat Stims',
    outputQuantity: 1,
    durationWeeks: 1,
    baseFundingCost: 18,
    inputMaterials: {
      medical_supplies: 2,
    },
    gradeOutputRule: { kind: 'fixed', gradeId: 'grade_1' },
    protocolMaterial: {
      // Authoring bounds describe this single-output fabrication hook, not a dose potency.
      policy: {
        id: 'fabricated-equipment-v1',
        actionBands: { standard: { minCost: 0, maxScope: 1, maxExceptions: 0 } },
        powerBands: { standard: { maxPower: 1 } },
      },
      template: {
        id: 'protocol-combat-stims',
        family: 'protocol-material',
        type: 'licensed-stimulant',
        sourceType: 'chemical',
        // The existing workshop command has no individual preparer or skill gate.
        recognitionThreshold: 0,
        preparation: { method: 'fabrication', delivery: 'equipment', steps: ['fabricate'] },
        effect: { effectType: 'equipment:combat_stims', magnitude: 1 },
        runtime: {
          hook: 'prepare-material',
          policyRef: 'fabricated-equipment-v1',
          actionBand: 'standard',
          powerBand: 'standard',
          cost: 0,
          scope: 1,
          exceptions: 0,
          power: 1,
        },
        presentation: {
          summary:
            'Licensed Combat Stim fabrication; use remains governed by the existing dose and overdrive rules.',
        },
      },
    },
  },
  {
    recipeId: 'silver-rounds',
    name: 'Silver Rounds',
    description: 'Ammunition run for combat-heavy response units.',
    outputItemId: 'silver_rounds',
    outputItemName: 'Silver Rounds',
    outputQuantity: 3,
    durationWeeks: 2,
    baseFundingCost: 18,
    inputMaterials: {
      ballistic_supplies: 2,
      occult_reagents: 1,
    },
    gradeOutputRule: { kind: 'minimum_catalog', minimumGradeId: 'grade_1' },
  },
  {
    recipeId: 'signal-jammers',
    name: 'Signal Jammers',
    description: 'Portable disruption kits for intel and field-control work.',
    outputItemId: 'signal_jammers',
    outputItemName: 'Signal Jammers',
    outputQuantity: 1,
    durationWeeks: 2,
    baseFundingCost: 22,
    inputMaterials: {
      electronic_parts: 2,
    },
    gradeOutputRule: {
      kind: 'bounded_catalog',
      minimumGradeId: 'grade_1',
      maximumGradeId: 'grade_2',
    },
  },
  {
    recipeId: 'emf-sensors',
    name: 'EMF Sensors',
    description: 'Portable EMF arrays for anomaly sweeps, witness sites, and evidence recovery.',
    outputItemId: 'emf_sensors',
    outputItemName: 'EMF Sensors',
    outputQuantity: 1,
    durationWeeks: 2,
    baseFundingCost: 20,
    inputMaterials: {
      electronic_parts: 2,
      occult_reagents: 1,
    },
    gradeOutputRule: { kind: 'catalog' },
  },
  {
    recipeId: 'warding-kits',
    name: 'Warding Kits',
    description: 'Portable field kits for rapid ward placement and occult stabilization.',
    outputItemId: 'warding_kits',
    outputItemName: 'Warding Kits',
    outputQuantity: 1,
    durationWeeks: 2,
    baseFundingCost: 24,
    inputMaterials: {
      warding_resin: 2,
      occult_reagents: 1,
    },
    gradeOutputRule: {
      kind: 'bounded_catalog',
      minimumGradeId: 'grade_1',
      maximumGradeId: 'grade_2',
    },
  },
  {
    recipeId: 'ritual-components',
    name: 'Ritual Components',
    description: 'Prepared ritual bundles for anomaly handling and occult field work.',
    outputItemId: 'ritual_components',
    outputItemName: 'Ritual Components',
    outputQuantity: 2,
    durationWeeks: 1,
    baseFundingCost: 17,
    compatibleInput: { preferredId: 'warding_resin', use: 'ward_binder' },
    inputMaterials: {
      occult_reagents: 2,
      warding_resin: 1,
    },
    gradeOutputRule: { kind: 'fixed', gradeId: 'grade_1' },
  },
]

export function validateProductionCatalogGradeRules(catalog: readonly ProductionRecipe[]) {
  for (const recipe of catalog) {
    const ruleValidation = validateEquipmentGradeFabricationRule(recipe.gradeOutputRule)
    if (!ruleValidation.valid) {
      throw new Error(
        `Invalid fabrication grade rule for recipe "${recipe.recipeId}": ${ruleValidation.issues
          .map((issue) => `${issue.field}:${issue.code}`)
          .join(',')}`
      )
    }

    const definition = getEquipmentDefinition(recipe.outputItemId)
    if (!definition) {
      throw new Error(
        `Invalid fabrication grade rule for recipe "${recipe.recipeId}": output is not supported equipment.`
      )
    }

    const resolution = resolveEquipmentGradeFabricationOutcome(
      ruleValidation.value,
      getEquipmentGradeCatalogParticipation(definition.gradeProfile),
      getEquipmentGradeCatalogVisibility(definition.gradeProfile)
    )
    if (!resolution.valid) {
      throw new Error(
        `Invalid fabrication grade outcome for recipe "${recipe.recipeId}": ${resolution.issues
          .map((issue) => `${issue.field}:${issue.code}`)
          .join(',')}`
      )
    }
  }
}

validateProductionCatalogGradeRules(productionCatalog)

export const inventoryItemLabels: Record<string, string> = Object.fromEntries([
  ...productionMaterialCatalog.map((material) => [material.materialId, material.name] as const),
  ...getEquipmentCatalogEntries().map((definition) => [definition.id, definition.name] as const),
  ...productionCatalog.map((recipe) => [recipe.outputItemId, recipe.outputItemName] as const),
])

export function getProductionRecipe(recipeId: string) {
  return productionCatalog.find((recipe) => recipe.recipeId === recipeId)
}

/** A legacy or incomplete paid receipt cannot prove the batch composition. */
export function snapshotFabricatedBatchInputs(value: unknown): FabricatedBatchInputs | undefined {
  if (!isResolvedProductionInputSnapshot(value)) return undefined
  const rows = []
  for (const { materialId, materialName, quantity, form } of value) {
    if (!getProductionMaterial(materialId) || !isProductionMaterialForm(form)) return undefined
    rows.push(Object.freeze({ materialId, materialName, quantity, form }))
  }
  return Object.freeze(rows)
}

export function getProductionMaterial(materialId: string) {
  return productionMaterialCatalog.find((material) => material.materialId === materialId)
}

export function getRecipeInputMaterials(recipe: ProductionRecipe): ProductionMaterialRequirement[] {
  if (
    !recipe.inputMaterials ||
    typeof recipe.inputMaterials !== 'object' ||
    Array.isArray(recipe.inputMaterials)
  )
    return []
  return Object.entries(recipe.inputMaterials)
    .map(([materialId, quantity]) => ({
      materialId,
      quantity,
      materialName: getProductionMaterial(materialId)?.name ?? materialId,
    }))
    .sort((left, right) => left.materialName.localeCompare(right.materialName))
}

export function getCompatibleRecipeMaterials(recipe: ProductionRecipe) {
  const rule = recipe.compatibleInput
  if (
    !rule ||
    rule.use !== 'ward_binder' ||
    !recipe.inputMaterials ||
    !Object.hasOwn(recipe.inputMaterials, rule.preferredId)
  ) {
    return []
  }
  const preferred = getProductionMaterial(rule.preferredId)
  if (preferred?.fabricationUse !== rule.use) return []
  const alternatives = productionMaterialCatalog
    .filter(
      (material) =>
        material.fabricationUse === rule.use &&
        !Object.hasOwn(recipe.inputMaterials, material.materialId)
    )
    .sort((left, right) => (left.materialId < right.materialId ? -1 : 1))
  return [preferred, ...alternatives]
}

export function resolveFabricationInputs(
  recipe: ProductionRecipe,
  inventory: Record<string, number>
) {
  const requirements = getRecipeInputMaterials(recipe)
  const compatible = getCompatibleRecipeMaterials(recipe)
  const stock = (id: string) => inventory[id] ?? 0
  const valid =
    requirements.length > 0 &&
    requirements.every(
      ({ materialId, quantity }) =>
        getProductionMaterial(materialId) && Number.isSafeInteger(quantity) && quantity > 0
    ) &&
    (recipe.compatibleInput === undefined || compatible.length >= 2) &&
    [...requirements, ...compatible].every(
      ({ materialId }) => Number.isSafeInteger(stock(materialId)) && stock(materialId) >= 0
    )

  const materials = requirements.map((row) => {
    if (!valid) return row
    const selected =
      row.materialId === recipe.compatibleInput?.preferredId
        ? compatible.find((material) => stock(material.materialId) >= row.quantity)
        : undefined
    const material = selected ?? getProductionMaterial(row.materialId)
    return material
      ? {
          materialId: material.materialId,
          materialName: material.name,
          quantity: row.quantity,
          form: material.form,
        }
      : row
  })
  const missing = materials
    .map((material) => ({
      materialId: material.materialId,
      materialName: material.materialName,
      shortfall: material.quantity - stock(material.materialId),
    }))
    .filter((material) => material.shortfall > 0)
  return { valid, materials, compatible, missing, available: valid && missing.length === 0 }
}

for (const recipe of productionCatalog) {
  if (!resolveFabricationInputs(recipe, {}).valid) {
    throw new Error(`Invalid fabrication inputs for recipe "${recipe.recipeId}"`)
  }
}

/** A paid order can outlive its recipe and material labels. */
export function isResolvedProductionInputSnapshot(
  value: unknown
): value is ProductionMaterialRequirement[] {
  if (!Array.isArray(value) || value.length === 0) return false
  const seen = new Set<string>()
  return value.every((row) => {
    if (
      !row ||
      typeof row.materialId !== 'string' ||
      !row.materialId.trim() ||
      typeof row.materialName !== 'string' ||
      !row.materialName.trim() ||
      !Number.isSafeInteger(row.quantity) ||
      row.quantity <= 0 ||
      seen.has(row.materialId)
    )
      return false
    seen.add(row.materialId)
    return true
  })
}

export function createStartingInventory() {
  const inventory = Object.fromEntries(
    Object.keys(inventoryItemLabels).map((itemId) => [itemId, 0])
  ) as Record<string, number>

  for (const material of productionMaterialCatalog) {
    inventory[material.materialId] = material.startingStock
  }

  return inventory
}

export function createStartingMarket(): MarketState {
  return {
    week: 1,
    featuredRecipeId: productionCatalog[0]?.recipeId ?? 'ward-seals',
    pressure: 'stable',
    costMultiplier: 1,
    licensedHandlingAttestationWeek: 1,
  }
}

export function getRecipeFundingCost(recipe: ProductionRecipe, market: MarketState) {
  const featuredDiscount = market.featuredRecipeId === recipe.recipeId ? 0.12 : 0
  const modifier = Math.max(0.7, market.costMultiplier - featuredDiscount)

  return Math.max(1, Math.round(recipe.baseFundingCost * modifier))
}

export function getRecipeMarketBuyCost(recipe: ProductionRecipe, market: MarketState) {
  const fabricationCost = getRecipeFundingCost(recipe, market)
  const procurementMarkup = 1.4

  return Math.max(1, Math.round(fabricationCost * procurementMarkup))
}

export function getRecipeMarketCategory(recipeId: string): MarketListingCategory {
  return RECIPE_MARKET_CATEGORY[recipeId] ?? 'equipment'
}

export function getMarketPressureLabel(pressure: MarketPressure) {
  if (pressure === 'discounted') {
    return 'Surplus'
  }

  if (pressure === 'tight') {
    return 'Shortage'
  }

  return 'Stable'
}

export function rollNextMarket(week: number, rng: () => number): MarketState {
  const featuredRecipe =
    productionCatalog[randInt(rng, 0, Math.max(productionCatalog.length - 1, 0))] ??
    productionCatalog[0]
  const pressureRoll = randInt(rng, 0, 2)
  const pressure: MarketPressure =
    pressureRoll === 0 ? 'discounted' : pressureRoll === 2 ? 'tight' : 'stable'
  const costMultiplier = pressure === 'discounted' ? 0.9 : pressure === 'tight' ? 1.15 : 1

  return {
    week,
    featuredRecipeId: featuredRecipe?.recipeId ?? 'ward-seals',
    pressure,
    costMultiplier,
  }
}
