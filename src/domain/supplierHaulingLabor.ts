import type { GameState } from './models'
import { commitStaffTime, queryStaffTimeAllocation, releaseStaffTime } from './staffTimeAllocation'

export function availableHaulingWorker(query: ReturnType<typeof queryStaffTimeAllocation>) {
  return query.availableIds.find((id) => query.capacity.byStaffId[id].specialty === 'logistics')
}

function shiftId(requestId: string, week: number) {
  return `supplier-haul:${requestId}:${week}`
}

export function reserveSupplierHaulingShift(game: GameState, requestId: string) {
  const query = queryStaffTimeAllocation(game)
  const worker = availableHaulingWorker(query)
  if (!worker) return undefined
  const result = commitStaffTime(game, {
    id: shiftId(requestId, game.week),
    destination: `supplier-haul:${requestId}`,
    staffIds: [worker],
    week: game.week,
    displacedAlternative: null,
    revision: query.revision,
  })
  return result.status === 'applied' ? result.game : undefined
}

/** Only usable time in the closing week earns credit. Claim the next window from the final roster. */
export function advanceSupplierHaulingShifts(previous: GameState, next: GameState): GameState {
  const funding = next.agency?.fundingState
  if (
    !funding ||
    next.week !== previous.week + 1 ||
    !funding.procurementBacklog.some((entry) => (entry.haulingWeeksRemaining ?? 0) > 0)
  )
    return next
  const closing = queryStaffTimeAllocation(previous)
  let game = next
  const procurementBacklog = funding.procurementBacklog.map((entry) => {
    if (!entry.haulingWeeksRemaining) return entry
    const id = shiftId(entry.requestId, previous.week)
    const receipt = closing.active.find(
      (claim) => claim.id === id && claim.destination === `supplier-haul:${entry.requestId}`
    )
    const worked =
      receipt &&
      closing.usableCommitmentIds.includes(id) &&
      receipt.staffIds.length === 1 &&
      closing.capacity.byStaffId[receipt.staffIds[0]]?.specialty === 'logistics'
    if (receipt) {
      const released = releaseStaffTime(game, id, queryStaffTimeAllocation(game).revision)
      if (released.status !== 'applied') return entry
      game = released.game
    }
    if (entry.status !== 'pending') return entry
    const remaining = worked ? entry.haulingWeeksRemaining - 1 : entry.haulingWeeksRemaining
    if (remaining > 0 && !game.gameOver) {
      game = reserveSupplierHaulingShift(game, entry.requestId) ?? game
    }
    return { ...entry, haulingWeeksRemaining: remaining }
  })
  return { ...game, agency: { ...game.agency!, fundingState: { ...funding, procurementBacklog } } }
}
