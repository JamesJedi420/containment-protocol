import {
  getRecipeFundingCost,
  resolveFabricationInputs,
  type ProductionRecipe,
} from '../../data/production'
import { resolveProductionRecipeGradeOutcome } from '../../domain/crafting'
import type { GameState } from '../../domain/models'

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
