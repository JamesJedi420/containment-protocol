import type { AgencyTeamSummary } from '../../domain/agency'
import type { GameState } from '../../domain/models'
import { isTeamBlockedByTraining } from '../../domain/sim/training'

export function projectAgencyTeamReadiness(game: GameState, teams: AgencyTeamSummary) {
  // Stability uses the original status count. Only split it for the Agency display.
  const trainingBlocked = Object.values(game.teams).filter(
    (team) =>
      (team.status?.state ?? 'ready') === 'ready' && isTeamBlockedByTraining(team, game.agents)
  ).length

  return { ready: teams.ready - trainingBlocked, trainingBlocked }
}
