import {
  readEnumParam,
  readStringParam,
  writeEnumParam,
  writeStringParam,
} from '../../app/searchParams'
import { inventoryItemLabels } from '../../data/production'
import { assessFundingPressure, getCanonicalFundingState } from '../../domain/funding'
import {
  assessCallableObligationProcurement,
  assessFactionFavorExchangeProcurement,
  getAvailableMarketCategories,
  getCurrentMarketTransactions,
  getElectronicPartsDeliveryLabor,
  getProcurementListings,
  type ProcurementListing,
  type ProcurementTransactionView,
} from '../../domain/market'
import { hasInventoryCapacity } from '../../domain/inventoryQuantity'
import { type GameState } from '../../domain/models'
import {
  getMarketSellableInventoryStock,
  placeDelayedMarketOrder as previewPlaceDelayedMarketOrder,
  purchaseMarketInventory as previewPurchaseMarketInventory,
} from '../../domain/sim/market'
import { FUNDING_CALIBRATION } from '../../domain/sim/calibration'
import { queryStaffTimeAllocation } from '../../domain/staffTimeAllocation'
import { availableHaulingWorker } from '../../domain/supplierHaulingLabor'
import { MARKET_UI_TEXT } from '../../data/copy'

const MARKET_LISTING_CATEGORIES = getAvailableMarketCategories()

export const MARKET_CATEGORY_FILTERS = ['all', ...MARKET_LISTING_CATEGORIES, 'featured'] as const
export const MARKET_SORTS = [
  'recommended',
  'name',
  'price-asc',
  'price-desc',
  'availability',
] as const

export type MarketCategoryFilter = (typeof MARKET_CATEGORY_FILTERS)[number]
export type MarketSort = (typeof MARKET_SORTS)[number]

export interface MarketFilters {
  q: string
  category: MarketCategoryFilter
  sort: MarketSort
}

export interface MarketListingView extends ProcurementListing {
  canBuyOne: boolean
  canBuyThree: boolean
  supplierLaborLabel?: string
  haulingBlockedReason?: string
  canOrderOne: boolean
  canOrderThree: boolean
  canRedeemFavorOne: boolean
  canRedeemFavorThree: boolean
  canCallObligationOne: boolean
  canCallObligationThree: boolean
  canAffordOne: boolean
  canAffordThree: boolean
  canSellOne: boolean
  canSellThree: boolean
  budgetBlockedReason?: string
  buyThreeBudgetBlockedReason?: string
  availabilityBlockedReason?: string
  buyBlockedReason?: string
  orderBlockedReason?: string
  sellBlockedReason?: string
}

export interface ProcurementBudgetPreviewView {
  label: string
  totalCostLabel: string
  fundingAfterLabel: string
  pressureAfterLabel: string
  consequenceSummary: string
  affordable: boolean
  blockedReason?: string
}

export interface ProcurementOptionListItemView {
  id: string
  title: string
  subtitle: string
  sourceLabel: string
  costLabel: string
  availabilityLabel: string
  affordabilityLabel: string
  tone: 'neutral' | 'info' | 'warning' | 'danger'
  blockerSummary?: string
}

export interface ProcurementDetailView {
  id: string
  title: string
  description: string
  sourceLabel: string
  availabilityLabel: string
  affordabilityLabel: string
  costDetails: string[]
  acquisitionDetails: string[]
  blockerDetails: string[]
  budgetPreviews: ProcurementBudgetPreviewView[]
  backlogImpactSummary: string
  tags: string[]
  canBuyOne: boolean
  canBuyThree: boolean
  canOrderOne: boolean
  canOrderThree: boolean
  canSellOne: boolean
  canSellThree: boolean
  buyBlockedReason?: string
  orderBlockedReason?: string
  sellBlockedReason?: string
}

export interface ProcurementBacklogRowView {
  id: string
  title: string
  statusLabel: string
  costLabel: string
  detail: string
  tone: 'neutral' | 'warning' | 'danger'
}

export interface ProcurementBudgetSummaryView {
  fundingLabel: string
  marketPressureLabel: string
  budgetPressureLabel: string
  pendingBacklogLabel: string
  summary: string
  details: string[]
}

export interface ProcurementScreenView {
  summary: string
  listings: ProcurementOptionListItemView[]
  selectedListingId: string | null
  selectedDetail: ProcurementDetailView | null
  budgetSummary: ProcurementBudgetSummaryView
  backlogRows: ProcurementBacklogRowView[]
  transactions: ProcurementTransactionView[]
}

export const DEFAULT_MARKET_FILTERS: MarketFilters = {
  q: '',
  category: 'all',
  sort: 'recommended',
}

export function readMarketFilters(searchParams: URLSearchParams): MarketFilters {
  return {
    q: readStringParam(searchParams, 'q'),
    category: readEnumParam(
      searchParams,
      'category',
      MARKET_CATEGORY_FILTERS,
      DEFAULT_MARKET_FILTERS.category
    ),
    sort: readEnumParam(searchParams, 'sort', MARKET_SORTS, DEFAULT_MARKET_FILTERS.sort),
  }
}

export function writeMarketFilters(filters: MarketFilters, baseSearchParams?: URLSearchParams) {
  const nextSearchParams = new URLSearchParams(baseSearchParams)

  writeStringParam(nextSearchParams, 'q', filters.q)
  writeEnumParam(nextSearchParams, 'category', filters.category, DEFAULT_MARKET_FILTERS.category)
  writeEnumParam(nextSearchParams, 'sort', filters.sort, DEFAULT_MARKET_FILTERS.sort)

  return nextSearchParams
}

export function getMarketListings(game: GameState): MarketListingView[] {
  return getProcurementListings(game).map((listing) => buildListingView(listing, game))
}

export function getFilteredMarketListings(game: GameState, filters: MarketFilters) {
  return getMarketListings(game)
    .filter((listing) => matchesFilters(listing, filters))
    .sort((left, right) => compareListings(left, right, filters.sort))
}

export function getCurrentWeekMarketTransactions(game: GameState): ProcurementTransactionView[] {
  return getCurrentMarketTransactions(game)
}

export function getFeaturedMarketListing(game: GameState) {
  return getMarketListings(game).find((listing) => listing.featured)
}

export function getProcurementScreenView(
  game: GameState,
  filters: MarketFilters,
  selectedListingId?: string | null
): ProcurementScreenView {
  const listings = getFilteredMarketListings(game, filters)
  const fundingState = getCanonicalFundingState(game)
  const fundingPressure = assessFundingPressure(game)
  const selectedListing =
    listings.find((listing) => listing.id === selectedListingId) ?? listings[0] ?? null
  const pendingBacklog = fundingState.procurementBacklog.filter(
    (entry) => entry.status === 'pending'
  )
  const staleRequestIds = new Set(fundingPressure.staleProcurementRequestIds)
  const transactions = getCurrentWeekMarketTransactions(game).slice(0, 5)

  return {
    summary:
      listings.length > 0
        ? `${listings.length} procurement channel${listings.length === 1 ? '' : 's'} visible, ${pendingBacklog.length} pending supplier request${pendingBacklog.length === 1 ? '' : 's'}, budget pressure ${fundingPressure.budgetPressure}/4.`
        : `No visible procurement channels match the current filter set. Budget pressure is ${fundingPressure.budgetPressure}/4 with ${pendingBacklog.length} pending supplier request${pendingBacklog.length === 1 ? '' : 's'}.`,
    listings: listings.map((listing) => buildProcurementOptionListItem(listing, game)),
    selectedListingId: selectedListing?.id ?? null,
    selectedDetail: selectedListing ? buildProcurementDetailView(selectedListing, game) : null,
    budgetSummary: buildProcurementBudgetSummary(
      game,
      fundingState,
      fundingPressure,
      pendingBacklog.length
    ),
    backlogRows: pendingBacklog.slice(0, 5).map((entry, index) => {
      const listingLabel =
        listings.find((listing) => listing.itemId === entry.itemId)?.itemName ??
        inventoryItemLabels[entry.itemId] ??
        entry.itemId
      const delayWeeks = entry.delayWeeks ?? FUNDING_CALIBRATION.procurementDelayedFulfillmentWeeks
      const etaWeek = entry.requestedWeek + delayWeeks

      return {
        id: entry.requestId,
        title: listingLabel,
        statusLabel: staleRequestIds.has(entry.requestId) ? 'Stale pending' : 'Pending delivery',
        costLabel: `$${entry.cost}`,
        detail: `Queue ${index + 1} / ordered week ${entry.requestedWeek} / ${entry.haulingWeeksRemaining ? `earliest delivery week ${etaWeek} / handling weeks remaining ${entry.haulingWeeksRemaining}` : `ETA week ${etaWeek}`} / qty ${entry.quantity}`,
        tone: staleRequestIds.has(entry.requestId) ? 'danger' : 'warning',
      } satisfies ProcurementBacklogRowView
    }),
    transactions,
  }
}

function buildListingView(listing: ProcurementListing, game: GameState): MarketListingView {
  const isDelayedSupplierListing =
    typeof listing.delayedFulfillmentWeeks === 'number' && listing.delayedFulfillmentWeeks > 0
  const sellableInventoryStock = getMarketSellableInventoryStock(game, listing)
  const canAffordOne = game.funding >= listing.buyPrice
  const canAffordThree = game.funding >= listing.buyPrice * 3
  const canBuyOne =
    !isDelayedSupplierListing &&
    listing.cashPurchaseAllowed &&
    listing.accessAvailable &&
    listing.resourceStatuses.every((status) => status.purchaseAvailable) &&
    listing.availableBundles >= 1 &&
    canAffordOne
  const meetsThreeBundleRequirements =
    !isDelayedSupplierListing &&
    listing.cashPurchaseAllowed &&
    listing.accessAvailable &&
    listing.resourceStatuses.every((status) => status.purchaseAvailable) &&
    !listing.resourceStatuses.some((status) => status.substitution) &&
    listing.availableBundles >= 3
  const canBuyThree = meetsThreeBundleRequirements && canAffordThree
  const buyThreeBudgetBlockedReason =
    meetsThreeBundleRequirements &&
    canAffordOne &&
    !canAffordThree &&
    hasInventoryCapacity(game.inventory[listing.itemId], 3 * listing.bundleQuantity)
      ? fundingShortfall(listing.buyPrice * 3, game.funding)
      : undefined
  const canOrderOne =
    isDelayedSupplierListing &&
    listing.cashPurchaseAllowed &&
    listing.accessAvailable &&
    canAffordOne
  const transport = getElectronicPartsDeliveryLabor(listing.id, 3 * listing.bundleQuantity)
  const haulingBlockedReason =
    transport && transport.laborDelta > 0 && !availableHaulingWorker(queryStaffTimeAllocation(game))
      ? 'A free worker in a Logistics post is required to order 3 bundles.'
      : undefined
  const canOrderThree =
    !haulingBlockedReason &&
    isDelayedSupplierListing &&
    listing.cashPurchaseAllowed &&
    listing.accessAvailable &&
    canAffordThree
  const canSellOne = sellableInventoryStock >= listing.bundleQuantity
  const canSellThree = sellableInventoryStock >= listing.bundleQuantity * 3
  const favorAssessment =
    listing.favorExchange && assessFactionFavorExchangeProcurement(game, listing.id)
  const obligationAssessment =
    listing.callableObligation && assessCallableObligationProcurement(game, listing.id)
  const favorResourcesReady = listing.resourceStatuses.every((status) => status.purchaseAvailable)
  const canRedeemFavorOne =
    !listing.cashPurchaseAllowed &&
    Boolean(listing.favorExchange) &&
    listing.favorRedeemAvailable &&
    favorAssessment?.eligible === true &&
    favorResourcesReady &&
    listing.availableBundles >= 1
  const canRedeemFavorThree =
    canRedeemFavorOne &&
    !listing.resourceStatuses.some((status) => status.substitution) &&
    listing.availableBundles >= 3
  const canCallObligationOne =
    listing.cashPurchaseAllowed &&
    Boolean(listing.callableObligation) &&
    listing.accessAvailable &&
    obligationAssessment?.eligible === true &&
    favorResourcesReady &&
    listing.availableBundles >= 1 &&
    !canAffordOne
  const canCallObligationThree =
    listing.cashPurchaseAllowed &&
    Boolean(listing.callableObligation) &&
    listing.accessAvailable &&
    obligationAssessment?.eligible === true &&
    favorResourcesReady &&
    listing.availableBundles >= 3 &&
    !listing.resourceStatuses.some((status) => status.substitution) &&
    !canAffordThree

  const budgetBlockedReason =
    listing.cashPurchaseAllowed && !canAffordOne
      ? fundingShortfall(listing.buyPrice, game.funding)
      : undefined
  const availabilityBlockedReason =
    listing.availableBundles < 1 ? MARKET_UI_TEXT.exhaustedListing : undefined
  let buyBlockedReason: string | undefined
  let orderBlockedReason: string | undefined
  if (isDelayedSupplierListing) {
    buyBlockedReason = MARKET_UI_TEXT.delayedDeliveryBlocked
    if (!listing.accessAvailable && listing.accessBlockedReason) {
      orderBlockedReason = listing.accessBlockedReason
    } else if (listing.marketPacket.blockedReason) {
      orderBlockedReason = listing.marketPacket.blockedReason
    } else if (!canAffordOne) {
      orderBlockedReason = budgetBlockedReason
    }
  } else if (!listing.accessAvailable && listing.accessBlockedReason) {
    buyBlockedReason = listing.accessBlockedReason
  } else if (listing.marketPacket.blockedReason) {
    buyBlockedReason = listing.marketPacket.blockedReason
  } else if (!listing.cashPurchaseAllowed && listing.favorExchange) {
    buyBlockedReason = favorAssessment?.eligible
      ? `${listing.favorExchange.exchangeLabel} ready — redeem favor instead of cash purchase.`
      : favorAssessment?.detail
  } else if (listing.resourceStatuses.some((status) => !status.purchaseAvailable)) {
    buyBlockedReason = listing.resourceStatuses.find(
      (status) => !status.purchaseAvailable
    )?.blockerReason
  } else if (availabilityBlockedReason) {
    buyBlockedReason = availabilityBlockedReason
  } else if (budgetBlockedReason && obligationAssessment?.eligible) {
    buyBlockedReason = `${listing.callableObligation!.obligationLabel} ready — call obligation instead of cash purchase.`
  } else if (budgetBlockedReason) {
    buyBlockedReason = budgetBlockedReason
  }

  let sellBlockedReason: string | undefined
  if (sellableInventoryStock < listing.bundleQuantity) {
    sellBlockedReason = MARKET_UI_TEXT.noSellStock
  }

  return {
    haulingBlockedReason,
    ...listing,
    supplierLaborLabel:
      transport &&
      `A 3-bundle load weighs ${Number(transport.totalMass.toFixed(2))} mass units and needs ${transport.laborDelta} extra person-weeks of handling (adds ${Math.ceil(transport.laborDelta)} weeks to delivery). ${haulingBlockedReason ?? 'One Logistics worker handles the load each week until handling is complete.'}`,
    canBuyOne,
    canBuyThree,
    canOrderOne,
    canOrderThree,
    canRedeemFavorOne,
    canRedeemFavorThree,
    canCallObligationOne,
    canCallObligationThree,
    canAffordOne,
    canAffordThree,
    canSellOne,
    canSellThree,
    ...(buyThreeBudgetBlockedReason ? { buyThreeBudgetBlockedReason } : {}),
    ...(budgetBlockedReason ? { budgetBlockedReason } : {}),
    ...(availabilityBlockedReason ? { availabilityBlockedReason } : {}),
    buyBlockedReason,
    ...(orderBlockedReason ? { orderBlockedReason } : {}),
    sellBlockedReason,
  }
}

function formatCurrency(value: number) {
  return `$${value}`
}

function pluralize(count: number, singular: string, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`
}

function uniqueBounded(values: string[], limit: number) {
  return [...new Set(values.filter((value) => value.trim().length > 0))].slice(0, limit)
}

function getListingTone(listing: MarketListingView): ProcurementOptionListItemView['tone'] {
  if (listing.availableBundles <= 0) {
    return 'danger'
  }

  if (
    !listing.accessAvailable ||
    !listing.resourceStatuses.every((status) => status.purchaseAvailable) ||
    !listing.canBuyOne
  ) {
    return 'warning'
  }

  if (listing.featured) {
    return 'info'
  }

  return 'neutral'
}

function buildProcurementOptionListItem(
  listing: MarketListingView,
  game: GameState
): ProcurementOptionListItemView {
  const tone = getListingTone(listing)

  return {
    id: listing.id,
    title: listing.itemName,
    subtitle: listing.description,
    sourceLabel: `${listing.featured ? 'Featured / ' : ''}${listing.source.replace(/_/g, ' ')}`,
    costLabel: `${formatCurrency(listing.buyPrice)} / bundle`,
    availabilityLabel:
      listing.availableBundles > 0
        ? `${pluralize(listing.availableBundles, 'bundle')} open`
        : 'Channel exhausted',
    affordabilityLabel: listing.canAffordOne
      ? `Affordable now (${formatCurrency(game.funding)} on hand)`
      : (listing.budgetBlockedReason ??
        MARKET_UI_TEXT.insufficientFundingBy.replace(
          '{amount}',
          formatCurrency(Math.max(0, listing.buyPrice - game.funding))
        )),
    tone,
    ...(listing.buyBlockedReason || listing.sellBlockedReason
      ? { blockerSummary: listing.buyBlockedReason ?? listing.sellBlockedReason }
      : {}),
  }
}

function fundingShortfall(totalCost: number, funding: number) {
  return MARKET_UI_TEXT.insufficientFundingBy.replace(
    '{amount}',
    formatCurrency(Math.max(0, totalCost - funding))
  )
}

function buildBudgetPreview(
  game: GameState,
  listing: MarketListingView,
  bundles: number
): ProcurementBudgetPreviewView {
  const totalCost = listing.buyPrice * bundles
  const isDelayedSupplierListing =
    typeof listing.delayedFulfillmentWeeks === 'number' && listing.delayedFulfillmentWeeks > 0
  const actionLabel = isDelayedSupplierListing ? 'Order' : 'Buy'

  if (!listing.accessAvailable) {
    return {
      label: `${actionLabel} ${bundles}`,
      totalCostLabel: formatCurrency(totalCost),
      fundingAfterLabel: formatCurrency(game.funding),
      pressureAfterLabel: `${assessFundingPressure(game).budgetPressure}/4`,
      consequenceSummary:
        game.funding >= totalCost
          ? 'Budget can cover this request, but the acquisition class is not available through the current channel.'
          : 'Access is blocked before budget can authorize this procurement action.',
      affordable: false,
      blockedReason: listing.accessBlockedReason,
    }
  }

  if (
    !isDelayedSupplierListing &&
    !listing.resourceStatuses.every((status) => status.purchaseAvailable)
  ) {
    const blockedStatus = listing.resourceStatuses.find((status) => !status.purchaseAvailable)

    return {
      label: `${actionLabel} ${bundles}`,
      totalCostLabel: formatCurrency(totalCost),
      fundingAfterLabel: formatCurrency(game.funding),
      pressureAfterLabel: `${assessFundingPressure(game).budgetPressure}/4`,
      consequenceSummary:
        blockedStatus?.blockerReason ??
        'A required procurement resource is already committed to another use.',
      affordable: false,
      blockedReason: blockedStatus?.blockerReason,
    }
  }

  if (!isDelayedSupplierListing && listing.availableBundles < bundles) {
    return {
      label: `${actionLabel} ${bundles}`,
      totalCostLabel: formatCurrency(totalCost),
      fundingAfterLabel: formatCurrency(game.funding),
      pressureAfterLabel: `${assessFundingPressure(game).budgetPressure}/4`,
      consequenceSummary:
        listing.availableBundles < 1
          ? 'No supplier stock remains on the current market week.'
          : `Only ${pluralize(listing.availableBundles, 'bundle')} remain visible this week.`,
      affordable: false,
      blockedReason:
        listing.availableBundles < 1
          ? MARKET_UI_TEXT.exhaustedListing
          : `Only ${pluralize(listing.availableBundles, 'bundle')} are available right now.`,
    }
  }

  if (bundles === 3 && listing.haulingBlockedReason) {
    return {
      label: `${actionLabel} ${bundles}`,
      totalCostLabel: formatCurrency(totalCost),
      fundingAfterLabel: formatCurrency(game.funding),
      pressureAfterLabel: `${assessFundingPressure(game).budgetPressure}/4`,
      affordable: false,
      consequenceSummary: listing.haulingBlockedReason,
      blockedReason: listing.haulingBlockedReason,
    }
  }
  if (game.funding < totalCost) {
    return {
      label: `${actionLabel} ${bundles}`,
      totalCostLabel: formatCurrency(totalCost),
      fundingAfterLabel: formatCurrency(game.funding),
      pressureAfterLabel: `${assessFundingPressure(game).budgetPressure}/4`,
      consequenceSummary: 'Current funds do not cover this procurement action.',
      affordable: false,
      blockedReason: fundingShortfall(totalCost, game.funding),
    }
  }

  const nextGame =
    typeof listing.delayedFulfillmentWeeks === 'number' && listing.delayedFulfillmentWeeks > 0
      ? previewPlaceDelayedMarketOrder(game, listing.id, bundles)
      : previewPurchaseMarketInventory(game, listing.id, bundles)
  const nextFundingPressure = assessFundingPressure(nextGame)
  const currentFundingPressure = assessFundingPressure(game)
  const pressureDelta = nextFundingPressure.budgetPressure - currentFundingPressure.budgetPressure

  const transport = getElectronicPartsDeliveryLabor(listing.id, bundles * listing.bundleQuantity)
  const delayWeeks = (listing.delayedFulfillmentWeeks ?? 0) + Math.ceil(transport?.laborDelta ?? 0)
  const deliveryNote = isDelayedSupplierListing
    ? ` Inventory arrives after ${delayWeeks} campaign week${delayWeeks === 1 ? '' : 's'} on week-close.`
    : ''

  return {
    label: `${actionLabel} ${bundles}`,
    totalCostLabel: formatCurrency(totalCost),
    fundingAfterLabel: formatCurrency(nextGame.funding),
    pressureAfterLabel: `${nextFundingPressure.budgetPressure}/4`,
    consequenceSummary:
      (pressureDelta > 0
        ? `Raises budget pressure by ${pressureDelta} step${pressureDelta === 1 ? '' : 's'} and leaves ${formatCurrency(nextGame.funding)} available.`
        : `Leaves budget pressure steady and drops funding to ${formatCurrency(nextGame.funding)}.`) +
      deliveryNote,
    affordable: true,
  }
}

function buildProcurementDetailView(
  listing: MarketListingView,
  game: GameState
): ProcurementDetailView {
  const selectedTransactions = getCurrentWeekMarketTransactions(game)
    .filter((entry) => entry.listingId === listing.id)
    .slice(0, 2)

  return {
    id: listing.id,
    title: listing.itemName,
    description: listing.description,
    sourceLabel: listing.source.replace(/_/g, ' '),
    availabilityLabel: !listing.accessAvailable
      ? (listing.accessBlockedReason ?? 'Access blocked')
      : listing.availableBundles > 0
        ? `${pluralize(listing.availableBundles, 'bundle')} open this week`
        : 'Supplier channel exhausted this week',
    affordabilityLabel: listing.canAffordOne
      ? `Affordable now at ${formatCurrency(listing.buyPrice)} per bundle`
      : (listing.budgetBlockedReason ?? 'Current funding does not cover this procurement action.'),
    costDetails: uniqueBounded(
      [
        `Buy 1 bundle: ${formatCurrency(listing.buyPrice)} for ${listing.bundleQuantity} unit${listing.bundleQuantity === 1 ? '' : 's'}.`,
        `Buy 3 bundles: ${formatCurrency(listing.buyPrice * 3)} if stock and funding hold.`,
        `Sell 1 bundle: ${formatCurrency(listing.sellPrice)} recovery value.`,
        typeof listing.fabricationCost === 'number'
          ? `Fabrication alternative: ${formatCurrency(listing.fabricationCost)}.`
          : 'No fabrication alternative is exposed for this line.',
      ],
      6
    ),
    acquisitionDetails: uniqueBounded(
      [
        `Source: ${listing.featured ? 'featured ' : ''}${listing.source.replace(/_/g, ' ')} / ${listing.category}.`,
        `Exchange: ${listing.marketPacket.label} / ${listing.marketPacket.marketBoundary}.`,
        `Legality: ${listing.marketPacket.legalityAccessMode} / ${listing.marketPacket.participantChannelType}.`,
        `Liquidity: ${listing.marketPacket.liquidityProfile} / availability ${listing.marketPacket.availabilityMultiplier.toFixed(2)}x / price ${listing.marketPacket.priceMultiplier.toFixed(2)}x.`,
        `Access: ${listing.accessLabel} / ${listing.acquisitionClass}.`,
        ...listing.accessDetails,
        `Allocation: ${listing.allocationStatus.sourceLabel} supplier attention ${listing.allocationStatus.available}/${listing.allocationStatus.capacity} open.`,
        ...listing.resourceStatuses
          .filter((status) => status !== listing.allocationStatus)
          .map(
            (status) =>
              `Allocation: ${status.sourceLabel} ${status.resourceClass.replace(/_/g, ' ')} ${status.available}/${status.capacity} open.`
          ),
        ...listing.resourceStatuses.map((status) =>
          status.substitution ? `Substitution: ${status.substitution.summary}` : ''
        ),
        `Current stock on hand: ${listing.inventoryStock}.`,
        listing.shortagePressureDetail?.active
          ? `Vendor shortage: supplier trimmed ${listing.shortagePressureDetail.availabilityPenaltyBundles} bundle${listing.shortagePressureDetail.availabilityPenaltyBundles === 1 ? '' : 's'} (${listing.shortagePressureDetail.reasons.join(', ')}).`
          : '',
        listing.corruptionRoutingDetail?.active
          ? `Office-mediated diversion: ${listing.corruptionRoutingDetail.officialRole ?? 'compromised office'} rerouted ${listing.corruptionRoutingDetail.availabilityPenaltyBundles} roster bundle${listing.corruptionRoutingDetail.availabilityPenaltyBundles === 1 ? '' : 's'} (${listing.corruptionRoutingDetail.reasons.join(', ')}${listing.corruptionRoutingDetail.benefittingFactionId ? `; favors ${listing.corruptionRoutingDetail.benefittingFactionId}` : ''}).`
          : '',
        listing.callableObligationDetail?.active
          ? `Callable obligation: ${listing.callableObligationDetail.obligationLabel} from ${listing.callableObligationDetail.factionId} can substitute cash when funding is tight.`
          : listing.callableObligationDetail
            ? listing.callableObligationDetail.detail
            : '',
        `Market pressure: ${listing.pressureLabel}.`,
        selectedTransactions.length > 0
          ? `This week: ${selectedTransactions
              .map(
                (entry) =>
                  `${entry.action === 'buy' ? 'bought' : 'sold'} ${entry.quantity} for ${formatCurrency(entry.totalPrice)}`
              )
              .join('; ')}.`
          : 'No current-week transaction has hit this line yet.',
      ],
      12
    ),
    blockerDetails: uniqueBounded(
      [
        listing.accessBlockedReason ?? '',
        listing.marketPacket.blockedReason ?? '',
        ...listing.resourceStatuses.flatMap((status) => [
          status.blockerReason ?? '',
          status.substitution?.summary ?? '',
        ]),
        listing.buyBlockedReason ?? '',
        listing.sellBlockedReason ?? '',
        listing.availableBundles < 1
          ? listing.corruptionRoutingDetail?.active
            ? 'Compromised authority diverted roster bundles while funding still covers the line.'
            : listing.shortagePressureDetail?.active
              ? 'Vendor shortage pressure exhausted supplier bundles while funding still covers the line.'
              : 'Current-week supplier availability is exhausted for this listing.'
          : '',
        typeof listing.fabricationCost === 'number'
          ? 'Fabrication remains the slower but stable fallback if supplier stock collapses.'
          : '',
      ],
      6
    ),
    budgetPreviews: [buildBudgetPreview(game, listing, 1), buildBudgetPreview(game, listing, 3)],
    backlogImpactSummary:
      typeof listing.delayedFulfillmentWeeks === 'number' && listing.delayedFulfillmentWeeks > 0
        ? `Supplier delivery order charges funding now and adds a backlog entry. Base lead time is ${listing.delayedFulfillmentWeeks} campaign week${listing.delayedFulfillmentWeeks === 1 ? '' : 's'}.`
        : 'Direct market procurement resolves immediately through the live weekly exchange and does not add a new supplier backlog entry.',
    tags: listing.tags.slice(0, 6),
    canBuyOne: listing.canBuyOne,
    canBuyThree: listing.canBuyThree,
    canOrderOne: listing.canOrderOne,
    canOrderThree: listing.canOrderThree,
    canSellOne: listing.canSellOne,
    canSellThree: listing.canSellThree,
    ...(listing.buyBlockedReason ? { buyBlockedReason: listing.buyBlockedReason } : {}),
    ...(listing.orderBlockedReason ? { orderBlockedReason: listing.orderBlockedReason } : {}),
    ...(listing.sellBlockedReason ? { sellBlockedReason: listing.sellBlockedReason } : {}),
  }
}

function buildProcurementBudgetSummary(
  game: GameState,
  fundingState: ReturnType<typeof getCanonicalFundingState>,
  fundingPressure: ReturnType<typeof assessFundingPressure>,
  pendingBacklogCount: number
): ProcurementBudgetSummaryView {
  return {
    fundingLabel: formatCurrency(game.funding),
    marketPressureLabel: game.market.pressure.toUpperCase(),
    budgetPressureLabel: `${fundingPressure.budgetPressure}/4`,
    pendingBacklogLabel: String(pendingBacklogCount),
    summary:
      pendingBacklogCount > 0
        ? `${pluralize(pendingBacklogCount, 'pending supplier request')} and budget pressure ${fundingPressure.budgetPressure}/4 are currently shaping procurement flexibility.`
        : `Budget pressure is ${fundingPressure.budgetPressure}/4 and there are no pending supplier requests.`,
    details: uniqueBounded(
      [
        `Available funding: ${formatCurrency(fundingState.funding)}.`,
        fundingPressure.staleProcurementRequestIds.length > 0
          ? `${pluralize(fundingPressure.staleProcurementRequestIds.length, 'stale supplier request')} are now pressuring upgrades and readiness.`
          : '',
        fundingPressure.severeConstraint
          ? 'Current budget strain is severe enough to constrain facility progression and recovery throughput.'
          : fundingPressure.constrained
            ? 'Budget strain is present, but not yet at the severe constraint threshold.'
            : 'No current budget constraint is blocking wider campaign systems.',
        fundingPressure.pendingProcurementRequestIds.length > 0
          ? `${pluralize(fundingPressure.pendingProcurementRequestIds.length, 'backlog entry')} are already consuming supplier attention.`
          : '',
        fundingPressure.reasonCodes.includes('weekly-operating-cost')
          ? 'Payroll and facility upkeep were charged at week close, tightening procurement headroom.'
          : '',
        fundingPressure.reasonCodes.includes('weekly-inventory-holding-cost')
          ? 'Inventory carrying costs were charged at week close, tightening procurement headroom.'
          : '',
        fundingPressure.reasonCodes.includes('vendor-shortage-pressure')
          ? 'Vendor shortage pressure is rationing agency-roster supplier bundles (availability, not quoted price or carrying fees).'
          : '',
        fundingPressure.reasonCodes.includes('compromised-authority-procurement-diversion')
          ? 'Compromised authority is diverting office-mediated supplier roster attention (availability, not quoted price, carrying fees, or vendor shortage).'
          : '',
        fundingPressure.reasonCodes.includes('callable-obligation-procurement-leverage')
          ? 'Open institutions research lab boon can substitute cash on occult reagent procurement when funding is tight.'
          : '',
        game.factions?.corporate_supply?.availableFavors?.some(
          (favor) => favor.id === 'corporate-supply-salvage-credit'
        )
          ? 'Open salvage reclamation favor can redeem rare containment gear without spending funding.'
          : '',
      ],
      4
    ),
  }
}

function matchesFilters(listing: MarketListingView, filters: MarketFilters) {
  if (filters.category === 'featured' && !listing.featured) {
    return false
  }

  if (
    filters.category !== 'all' &&
    filters.category !== 'featured' &&
    listing.category !== filters.category
  ) {
    return false
  }

  if (!filters.q) {
    return true
  }

  const query = filters.q.toLowerCase()
  const haystack = [
    listing.itemName,
    listing.description,
    listing.category,
    listing.source,
    listing.marketPacket.label,
    listing.marketPacket.marketBoundary,
    listing.marketPacket.legalityAccessMode,
    listing.marketPacket.participantChannelType,
    listing.marketPacket.liquidityProfile,
    ...listing.marketPacket.knownDistortions,
    ...listing.tags,
    listing.featured ? 'featured' : '',
  ]
    .join(' ')
    .toLowerCase()

  return haystack.includes(query)
}

function compareListings(left: MarketListingView, right: MarketListingView, sort: MarketSort) {
  if (sort === 'name') {
    return left.itemName.localeCompare(right.itemName)
  }

  if (sort === 'price-asc') {
    return left.buyPrice - right.buyPrice || left.itemName.localeCompare(right.itemName)
  }

  if (sort === 'price-desc') {
    return right.buyPrice - left.buyPrice || left.itemName.localeCompare(right.itemName)
  }

  if (sort === 'availability') {
    return (
      right.availableBundles - left.availableBundles || left.itemName.localeCompare(right.itemName)
    )
  }

  const featuredDelta = Number(right.featured) - Number(left.featured)

  return (
    featuredDelta ||
    right.availableBundles - left.availableBundles ||
    left.buyPrice - right.buyPrice ||
    left.itemName.localeCompare(right.itemName)
  )
}
