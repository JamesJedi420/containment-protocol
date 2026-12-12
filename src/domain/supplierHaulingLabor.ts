import type { FundingState, GameState } from './models'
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

/** Credit the closing week before the supplier evaluates which orders can arrive. */
export function creditSupplierHaulingShifts(
  closingGame: GameState,
  funding: FundingState
): FundingState {
  if (!funding.procurementBacklog.some(needsHandling)) return funding
  const closing = queryStaffTimeAllocation(closingGame)
  const procurementBacklog = funding.procurementBacklog.map((entry) => {
    if (!needsHandling(entry)) return entry
    const id = shiftId(entry.requestId, closingGame.week)
    const receipt = closing.active.find(
      (claim) => claim.id === id && claim.destination === `supplier-haul:${entry.requestId}`
    )
    if (
      !receipt ||
      !closing.usableCommitmentIds.includes(id) ||
      receipt.staffIds.length !== 1 ||
      closing.capacity.byStaffId[receipt.staffIds[0]]?.specialty !== 'logistics'
    )
      return entry
    return { ...entry, haulingWeeksRemaining: entry.haulingWeeksRemaining - 1 }
  })
  return { ...funding, procurementBacklog }
}

function needsHandling(
  entry: FundingState['procurementBacklog'][number]
): entry is typeof entry & { haulingWeeksRemaining: number } {
  return entry.status === 'pending' && (entry.haulingWeeksRemaining ?? 0) > 0
}

/** Keep closing staff booked through other week-close consumers, then claim the incoming window. */
export function advanceSupplierHaulingShifts(previous: GameState, next: GameState): GameState {
  if (next.week !== previous.week + 1) return next
  const ledger = next.staffTimeAllocations
  let game = next
  if (ledger && 'commitments' in ledger) {
    for (const claim of ledger.commitments) {
      if (
        claim.week === previous.week &&
        claim.status === 'active' &&
        claim.destination.startsWith('supplier-haul:') &&
        claim.id === `${claim.destination}:${previous.week}`
      ) {
        game = releaseStaffTime(game, claim.id, queryStaffTimeAllocation(game).revision).game
      }
    }
  }
  if (!game.gameOver) {
    for (const order of next.agency?.fundingState?.procurementBacklog ?? []) {
      if (needsHandling(order)) game = reserveSupplierHaulingShift(game, order.requestId) ?? game
    }
  }
  return game
}
