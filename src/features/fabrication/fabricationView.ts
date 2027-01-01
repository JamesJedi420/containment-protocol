import {
  getRecipeFundingCost,
  productionMaterialCatalog,
  resolveFabricationInputs,
  type ProductionRecipe,
} from '../../data/production'
import { resolveProductionRecipeGradeOutcome } from '../../domain/crafting'
import { evaluateEclipseWardSupply } from '../../domain/eclipseWardSupply'
import {
  evaluateTransportBurden,
  getFabricationInputDensityProfile,
} from '../../domain/materialDensity'
import type { GameState } from '../../domain/models'

export function buildMaterialStoresView(inventory: GameState['inventory']) {
  return productionMaterialCatalog.map((material) => {
    const quantity = inventory[material.materialId] ?? 0
    const profile = getFabricationInputDensityProfile(material)
    const load = profile && evaluateTransportBurden(profile, quantity)
    return {
      materialId: material.materialId,
      name: material.name,
      quantity,
      transportLabel:
        profile &&
        load &&
        (load.totalMass === 0
          ? 'No stock to move.'
          : `Stock to move: ${Number(load.totalMass.toFixed(2))} mass units. Density: ${profile.densityClass}. ${profile.massUnits} mass units per item. ${load.burdenFlag ? 'Each unit exceeds one-person carry.' : 'Each unit can be carried by one person.'}`),
    }
  })
}

export function buildFabricationRecipeView(
  recipe: ProductionRecipe,
  game: Pick<GameState, 'market' | 'inventory' | 'funding'>
) {
  const fundingCost = getRecipeFundingCost(recipe, game.market)
  const inputs = resolveFabricationInputs(recipe, game.inventory)
  const gradeOutcome = resolveProductionRecipeGradeOutcome(recipe)
  return {
    fundingCost,
    inputs,
    gradeOutcome,
    canQueue: game.funding >= fundingCost && inputs.available && gradeOutcome.valid,
  }
}

export function buildEclipseWardSupplyView(game: GameState) {
  const result = evaluateEclipseWardSupply(game)
  return result.status === 'hidden' ? undefined : { status: result.status, message: result.message }
}
