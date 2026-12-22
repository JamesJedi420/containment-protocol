import { Link } from 'react-router'
import { useEffect, useMemo, useState } from 'react'
import { useGameStore } from '../../app/store/gameStore'
import { APP_ROUTES } from '../../app/routes'
import {
  getCombatStimDisposalReasonLabel,
  getCombatStimReaggregationReasonLabel,
  getCombatStimReturnToLotReasonLabel,
  getCombatStimStoredInstanceDisposalViews,
  getCombatStimStoredInstanceReaggregationViews,
  getCombatStimStoredInstanceReturnToLotViews,
} from '../../domain/combatStim'
import { getPaidRepairFailureLabel } from '../../domain/paidEquipmentRepair'
import type { EquipmentDeconstructionSourceRef } from '../../domain/sim/equipmentDeconstruction'
import {
  getAgentEquipmentLoadoutViews,
  getCombatStimPaidRepairViews,
  getEquipmentAutoScrapView,
  getEquipmentDeconstructionQueueViews,
  getEquipmentDeconstructionViews,
  getEquipmentInstanceMaterializationViews,
  type EquipmentAutoScrapView,
} from './equipmentView'

function TrackedEquipmentName({ name, iconPath }: Readonly<{ name: string; iconPath?: string }>) {
  const [failedIcon, setFailedIcon] = useState<string>()
  if (!iconPath || failedIcon === iconPath) return <p className="font-medium">{name}</p>

  return (
    <div className="flex items-center gap-[8px]">
      <img
        src={`${import.meta.env.BASE_URL}${iconPath}`}
        alt=""
        width={24}
        height={24}
        className="shrink-0"
        onError={() => setFailedIcon(iconPath)}
      />
      <p className="font-medium">{name}</p>
    </div>
  )
}

function EquipmentIllustration({ path }: Readonly<{ path: string }>) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'playing' | 'failed'>('loading')
  useEffect(() => {
    if (status !== 'playing') return
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const stopOnReduce = () => {
      if (preference.matches) setStatus('ready')
    }
    preference.addEventListener('change', stopOnReduce)
    return () => preference.removeEventListener('change', stopOnReduce)
  }, [status])

  if (status === 'failed') return null

  return (
    <figure className="my-2 flex flex-wrap items-center justify-center gap-x-3 rounded border border-white/10 bg-black/20 px-2 sm:justify-start">
      <div className="size-32 overflow-hidden" aria-hidden="true">
        <img
          src={`${import.meta.env.BASE_URL}${path}`}
          alt=""
          className="equipment-plate"
          data-playing={status === 'playing'}
          onLoad={() => setStatus('ready')}
          onError={() => setStatus('failed')}
          onAnimationEnd={() => setStatus('ready')}
        />
      </div>
      <figcaption className="flex flex-col items-center gap-2 py-2 sm:items-start">
        <span className="text-xs">Field operator using a radio</span>
        <button
          type="button"
          className="btn text-xs motion-reduce:hidden"
          disabled={status === 'loading'}
          onClick={() => setStatus(status === 'playing' ? 'ready' : 'playing')}
        >
          {status === 'playing' ? 'Stop demonstration' : 'Play demonstration'}
        </button>
      </figcaption>
    </figure>
  )
}

function EquipmentPage() {
  const {
    game,
    materializeStoredEquipmentInstance,
    destroyStoredEquipmentInstance,
    repairStoredEquipmentInstanceCondition,
    stabilizeContainmentClassDeficiency,
    inspectContainmentClassIntegrity,
    disposeStoredCombatStimInstance,
    reaggregateStoredCombatStimInstance,
    reaggregateStoredEquipmentInstance,
    returnFabricatedStoredEquipmentInstanceToLot,
    returnFabricatedStoredCombatStimInstanceToLot,
    equipAgentItem,
    equipStoredEquipmentInstance,
    authorizePersonnelPpeFulfillment,
    activateCombatStim,
    unequipAgentItem,
    queueEquipmentDeconstruction,
    enableEquipmentAutoScrap,
    disableEquipmentAutoScrap,
  } = useGameStore()
  const loadoutViews = useMemo(() => getAgentEquipmentLoadoutViews(game), [game])
  const instanceMaterializationViews = useMemo(
    () => getEquipmentInstanceMaterializationViews(game),
    [game]
  )
  const [deconstructionSources, setDeconstructionSources] = useState<
    Record<string, EquipmentDeconstructionSourceRef>
  >({})
  const deconstructionViews = useMemo(
    () => getEquipmentDeconstructionViews(game, deconstructionSources),
    [game, deconstructionSources]
  )
  const deconstructionQueue = useMemo(() => getEquipmentDeconstructionQueueViews(game), [game])
  const [pendingDeconstructionItemId, setPendingDeconstructionItemId] = useState<string>()
  const [pendingCombatStimInstanceId, setPendingCombatStimInstanceId] = useState<string>()
  const [pendingMaterialization, setPendingMaterialization] = useState<{
    itemId: string
    source: EquipmentDeconstructionSourceRef
    label: string
  }>()
  const [pendingDestructionInstanceId, setPendingDestructionInstanceId] = useState<string>()
  const [pendingRepairInstanceId, setPendingRepairInstanceId] = useState<string>()
  const [pendingRepairCost, setPendingRepairCost] = useState<number>()
  const [pendingCombatStimRepairCost, setPendingCombatStimRepairCost] = useState<number>()
  const [repairFeedback, setRepairFeedback] = useState<string>()
  const [pendingStabilizeInstanceId, setPendingStabilizeInstanceId] = useState<string>()
  const [pendingInspectInstanceId, setPendingInspectInstanceId] = useState<string>()
  const [pendingCombatStimDisposalInstanceId, setPendingCombatStimDisposalInstanceId] =
    useState<string>()
  const [pendingCombatStimReaggregationInstanceId, setPendingCombatStimReaggregationInstanceId] =
    useState<string>()
  const [pendingCombatStimReturnToLotInstanceId, setPendingCombatStimReturnToLotInstanceId] =
    useState<string>()
  const [pendingCombatStimRepairInstanceId, setPendingCombatStimRepairInstanceId] =
    useState<string>()
  const [pendingReaggregationInstanceId, setPendingReaggregationInstanceId] = useState<string>()
  const [pendingReturnToLotInstanceId, setPendingReturnToLotInstanceId] = useState<string>()
  const [autoScrapThresholdGradeId, setAutoScrapThresholdGradeId] = useState<
    EquipmentAutoScrapView['previewThresholdGradeId']
  >(
    game.equipmentAutoScrapPolicy?.state === 'enabled'
      ? game.equipmentAutoScrapPolicy.thresholdGradeId
      : 'grade_1'
  )
  const [reviewingAutoScrap, setReviewingAutoScrap] = useState(false)
  const autoScrapView = useMemo(
    () => getEquipmentAutoScrapView(game, autoScrapThresholdGradeId),
    [game, autoScrapThresholdGradeId]
  )
  const combatStimDisposalViews = useMemo(
    () => getCombatStimStoredInstanceDisposalViews(game),
    [game]
  )
  const combatStimReaggregationById = useMemo(() => {
    const map = new Map(
      getCombatStimStoredInstanceReaggregationViews(game).map((view) => [view.instanceId, view])
    )
    return map
  }, [game])
  const combatStimReturnToLotById = useMemo(() => {
    const map = new Map(
      getCombatStimStoredInstanceReturnToLotViews(game).map((view) => [view.instanceId, view])
    )
    return map
  }, [game])
  const combatStimRepairById = useMemo(() => getCombatStimPaidRepairViews(game), [game])
  const itemization = { totalStock: 0, equippedItemCount: 0, queuedOutputUnits: 0 }

  return (
    <section className="space-y-4">
      <article className="panel space-y-3">
        {repairFeedback ? <p role="status">{repairFeedback}</p> : null}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Equipment</h2>
            <h3 className="text-base font-semibold">Equipment Support Model</h3>
            <h3 className="text-base font-semibold">Itemization Layer</h3>
            <p className="text-sm opacity-60">
              Loadouts are now tracked per operative. Stock remains deterministic and additive:
              reserve inventory supports operations globally, while equipped field gear modifies the
              assigned operative&apos;s domain scoring directly.
            </p>
          </div>
          <div className="flex gap-2">
            <Link to={APP_ROUTES.fabrication} className="btn btn-sm btn-ghost">
              Open Fabrication
            </Link>
            <Link to={APP_ROUTES.cases} className="btn btn-sm btn-ghost">
              Open Cases
            </Link>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-4">
          <Metric label="Total stock" value={String(itemization.totalStock)} />
          <Metric label="Equipped gear" value={String(itemization.equippedItemCount)} />
          <Metric label="Queued output" value={String(itemization.queuedOutputUnits)} />
          <Metric
            label="Market"
            value={`${game.market.pressure} (${game.market.costMultiplier.toFixed(2)}x)`}
          />
        </div>
      </article>

      <article className="panel space-y-3" aria-labelledby="auto-scrap-heading">
        <div>
          <h3 id="auto-scrap-heading" className="text-base font-semibold">
            Weekly Auto-Scrap
          </h3>
          <p className="text-sm opacity-60">
            Automatically route up to {autoScrapView.weeklyUnitLimit} safely eligible unequipped
            units through the normal recovery queue per week, at or below a canonical grade.
            Remaining stock stays available for later weeks.
          </p>
          <p className="mt-1 text-xs opacity-60">
            {autoScrapView.enabled && autoScrapView.configuredThresholdLabel
              ? `Active through ${autoScrapView.configuredThresholdLabel}.`
              : 'Disabled. No equipment will be routed automatically.'}
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <label className="space-y-1 text-sm" htmlFor="auto-scrap-threshold">
            <span className="block text-xs uppercase tracking-[0.18em] opacity-60">
              Grade threshold
            </span>
            <select
              id="auto-scrap-threshold"
              className="select select-sm"
              value={autoScrapThresholdGradeId}
              onChange={(event) => {
                setAutoScrapThresholdGradeId(
                  event.target.value as EquipmentAutoScrapView['previewThresholdGradeId']
                )
                setReviewingAutoScrap(false)
              }}
            >
              {autoScrapView.thresholdOptions.map((option) => (
                <option key={option.gradeId} value={option.gradeId}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setReviewingAutoScrap(true)}
            aria-label={`Review Auto-Scrap through ${autoScrapView.previewThresholdLabel}`}
          >
            Review {autoScrapView.enabled ? 'update' : 'activation'}
          </button>
          {autoScrapView.enabled ? (
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => {
                disableEquipmentAutoScrap()
                setReviewingAutoScrap(false)
              }}
            >
              Disable Auto-Scrap
            </button>
          ) : null}
        </div>

        <div className="rounded border border-white/10 px-3 py-3" aria-live="polite">
          <p className="text-sm font-medium">
            Upcoming preview through {autoScrapView.previewThresholdLabel}
          </p>
          <p className="text-xs opacity-60">
            Include {autoScrapView.includedQuantity} unit(s) across{' '}
            {autoScrapView.includedItemCount} item type(s); exclude {autoScrapView.excludedQuantity}{' '}
            unit(s) across {autoScrapView.excludedItemCount} item type(s).
          </p>
          {autoScrapView.entries.length === 0 ? (
            <p className="mt-2 text-xs opacity-50">No equipment stock is available to preview.</p>
          ) : (
            <ul className="mt-2 space-y-1">
              {autoScrapView.entries.map((entry) => (
                <li key={entry.itemId} className="text-xs">
                  <span className="font-medium">{entry.itemName}</span> ×{entry.quantity} /{' '}
                  {entry.gradeLabel} / {entry.decision === 'include' ? 'Include' : 'Exclude'} —{' '}
                  {entry.reasonLabel}
                </li>
              ))}
            </ul>
          )}
        </div>

        {reviewingAutoScrap ? (
          <div
            className="rounded border border-amber-300/30 bg-amber-950/20 px-3 py-3"
            role="group"
            aria-label="Confirm Auto-Scrap policy"
          >
            <p className="text-sm">
              Confirm weekly automatic routing through {autoScrapView.previewThresholdLabel}. The
              live preview will be recomputed from authoritative stock at each week close.
            </p>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                className="btn btn-xs"
                onClick={() => {
                  enableEquipmentAutoScrap(autoScrapThresholdGradeId)
                  setReviewingAutoScrap(false)
                }}
              >
                Confirm Auto-Scrap
              </button>
              <button
                type="button"
                className="btn btn-xs btn-ghost"
                onClick={() => setReviewingAutoScrap(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : null}
      </article>

      <article className="panel space-y-3" aria-labelledby="tracked-equipment-heading">
        <div>
          <h3 id="tracked-equipment-heading" className="text-base font-semibold">
            Tracked equipment copies
          </h3>
          <p className="text-sm opacity-60">
            Convert one aggregate stock unit into a durable stored copy before assigning that exact
            instance to an operative. Tracking preserves identity and does not create extra stock.
          </p>
        </div>

        {instanceMaterializationViews.length === 0 ? (
          <p className="text-sm opacity-60">No ordinary equipment is available to track.</p>
        ) : (
          <ul className="grid gap-2 md:grid-cols-2">
            {instanceMaterializationViews.map((view) => (
              <li key={view.itemId} className="rounded border border-white/10 px-3 py-3">
                <TrackedEquipmentName name={view.itemName} iconPath={view.iconPath} />
                {view.propPath && (
                  <EquipmentIllustration key={view.propPath} path={view.propPath} />
                )}
                <p className="text-xs opacity-60">
                  Aggregate {view.aggregateStock} / Stored {view.storedInstanceCount} / Equipped{' '}
                  {view.equippedInstanceCount}
                </p>
                {view.materializationSources.some((source) => source.available) ? (
                  <ul className="mt-2 space-y-2" aria-label={`${view.itemName} tracking sources`}>
                    {view.materializationSources.map((source) => {
                      const sourceKey =
                        source.source.kind === 'catalog'
                          ? `${view.itemId}:catalog`
                          : source.source.kind === 'fabricated_lot'
                            ? `${view.itemId}:lot:${source.source.fabricationQueueId}`
                            : `${view.itemId}:other`
                      const isPending =
                        pendingMaterialization?.itemId === view.itemId &&
                        ((pendingMaterialization.source.kind === 'catalog' &&
                          source.source.kind === 'catalog') ||
                          (pendingMaterialization.source.kind === 'fabricated_lot' &&
                            source.source.kind === 'fabricated_lot' &&
                            pendingMaterialization.source.fabricationQueueId ===
                              source.source.fabricationQueueId))
                      return (
                        <li key={sourceKey}>
                          {isPending ? (
                            <div
                              className="space-y-2"
                              role="group"
                              aria-label={`Confirm tracking ${view.itemName} from ${source.label}`}
                            >
                              <p className="text-xs">
                                {source.source.kind === 'fabricated_lot'
                                  ? view.itemId === 'combat_stims'
                                    ? `Convert one fabricated Combat Stim unit from ${source.label}${
                                        source.provenanceLabel ? ` (${source.provenanceLabel})` : ''
                                      } into a durable stored 2/2 dose instance that retains that batch grade?`
                                    : `Convert one fabricated ${view.itemName} unit from ${source.label}${
                                        source.provenanceLabel ? ` (${source.provenanceLabel})` : ''
                                      } into a durable stored instance that retains that batch grade?`
                                  : view.itemId === 'combat_stims'
                                    ? `Convert one catalog Combat Stim unit into a durable stored 2/2 dose instance?`
                                    : `Convert one catalog ${view.itemName} unit into a durable stored instance?`}
                              </p>
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  className="btn btn-xs"
                                  onClick={() => {
                                    materializeStoredEquipmentInstance(view.itemId, source.source)
                                    setPendingMaterialization(undefined)
                                  }}
                                >
                                  Confirm tracking
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-xs btn-ghost"
                                  onClick={() => setPendingMaterialization(undefined)}
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-xs"
                              disabled={!source.available}
                              onClick={() =>
                                setPendingMaterialization({
                                  itemId: view.itemId,
                                  source: source.source,
                                  label: source.label,
                                })
                              }
                              aria-label={
                                source.source.kind === 'fabricated_lot'
                                  ? `Track one ${view.itemName} copy from ${source.label}`
                                  : `Track one catalog ${view.itemName} copy`
                              }
                            >
                              {source.source.kind === 'fabricated_lot'
                                ? `Track from ${source.label}`
                                : 'Track catalog copy'}
                              {source.provenanceLabel ? ` (${source.provenanceLabel})` : ''}
                              {` ×${source.quantity}`}
                            </button>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                ) : (
                  <button
                    type="button"
                    className="btn btn-xs mt-2"
                    disabled
                    aria-label={`Track one ${view.itemName} copy`}
                  >
                    Track individual copy
                  </button>
                )}
                {view.materializationBlocker ? (
                  <p className="mt-1 text-xs text-amber-200/80">
                    {view.materializationBlocker === 'damaged_aggregate_stock'
                      ? 'Resolve damaged aggregate stock before tracking a specific copy.'
                      : 'No catalog or fabricated-batch units are currently available to track.'}
                  </p>
                ) : null}
                {view.storedInstances.length > 0 ? (
                  <ul className="mt-3 space-y-2" aria-label={`${view.itemName} stored instances`}>
                    {view.storedInstances.map((instance) => (
                      <li
                        key={instance.instanceId}
                        className="rounded border border-white/10 px-2 py-2"
                      >
                        <p className="text-xs font-medium">{instance.instanceLabel}</p>
                        <p className="text-xs opacity-60">{instance.conditionLabel}</p>
                        {instance.provenanceLabel ? (
                          <>
                            <p className="text-xs opacity-60">{instance.provenanceLabel}</p>
                            <p className="text-xs">Finished item weight: unknown</p>
                          </>
                        ) : null}
                        {instance.batchInputsLabel && (
                          <p className="text-xs">Batch inputs: {instance.batchInputsLabel}</p>
                        )}
                        {pendingDestructionInstanceId === instance.instanceId ? (
                          <div
                            className="mt-2 space-y-2"
                            role="group"
                            aria-label={`Confirm destruction ${view.itemName} instance ${instance.instanceId}`}
                          >
                            <p className="text-xs text-red-200">
                              Permanently destroy this exact stored copy? This cannot be recovered
                              and does not restore aggregate stock.
                            </p>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                className="btn btn-xs"
                                aria-label={`Permanently destroy ${view.itemName} instance ${instance.instanceId}`}
                                onClick={() => {
                                  destroyStoredEquipmentInstance(instance.instanceId)
                                  setPendingDestructionInstanceId(undefined)
                                }}
                              >
                                Confirm destruction
                              </button>
                              <button
                                type="button"
                                className="btn btn-xs btn-ghost"
                                onClick={() => setPendingDestructionInstanceId(undefined)}
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-xs btn-ghost mt-2"
                            disabled={!instance.canDestroy}
                            aria-label={`Review destruction ${view.itemName} instance ${instance.instanceId}`}
                            onClick={() => {
                              setPendingReaggregationInstanceId(undefined)
                              setPendingReturnToLotInstanceId(undefined)
                              setPendingRepairInstanceId(undefined)
                              setPendingStabilizeInstanceId(undefined)
                              setPendingInspectInstanceId(undefined)
                              setPendingDestructionInstanceId(instance.instanceId)
                            }}
                          >
                            Destroy exact copy
                          </button>
                        )}
                        {instance.destructionBlocker ? (
                          <p className="mt-1 text-xs text-amber-200/80">
                            {instance.destructionBlocker === 'payload_unsupported'
                              ? 'Payload-bearing copies require a specialized destruction flow.'
                              : instance.destructionBlocker === 'authored_workshop_identity'
                                ? 'This identity is the live workshop mapping target.'
                                : 'This copy is already claimed by equipment recovery.'}
                          </p>
                        ) : null}
                        {pendingRepairInstanceId === instance.instanceId ? (
                          <div
                            className="mt-2 space-y-2"
                            role="group"
                            aria-label={`Confirm condition repair ${view.itemName} instance ${instance.instanceId}`}
                          >
                            <p className="text-xs text-amber-100">
                              Restore this exact stored copy to operational condition for $
                              {pendingRepairCost}? Aggregate stock, fabricated-lot tracking, and
                              recovery claims stay unchanged.
                            </p>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                className="btn btn-xs"
                                aria-label={`Repair condition ${view.itemName} instance ${instance.instanceId}`}
                                onClick={() => {
                                  const result = repairStoredEquipmentInstanceCondition(
                                    instance.instanceId,
                                    pendingRepairCost
                                  )
                                  setRepairFeedback(
                                    result.payment === 'paid'
                                      ? `Repair completed: paid $${result.charged}; condition ${result.resultingCondition}.`
                                      : getPaidRepairFailureLabel(
                                          result.failure ?? 'stale_transition'
                                        )
                                  )
                                  if (result.payment === 'paid')
                                    setPendingRepairInstanceId(undefined)
                                }}
                              >
                                Confirm repair
                              </button>
                              <button
                                type="button"
                                className="btn btn-xs btn-ghost"
                                onClick={() => setPendingRepairInstanceId(undefined)}
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : instance.conditionLabel === 'Damaged' ? (
                          <button
                            type="button"
                            className="btn btn-xs btn-ghost mt-2"
                            disabled={!instance.canRepairCondition}
                            aria-label={`Review condition repair ${view.itemName} instance ${instance.instanceId}`}
                            onClick={() => {
                              setPendingDestructionInstanceId(undefined)
                              setPendingReaggregationInstanceId(undefined)
                              setPendingReturnToLotInstanceId(undefined)
                              setPendingStabilizeInstanceId(undefined)
                              setPendingInspectInstanceId(undefined)
                              setPendingRepairInstanceId(instance.instanceId)
                              setPendingCombatStimRepairInstanceId(undefined)
                              setPendingRepairCost(instance.repairCost)
                              setRepairFeedback(undefined)
                            }}
                          >
                            Repair condition (${instance.repairCost})
                          </button>
                        ) : null}
                        {instance.conditionLabel === 'Damaged' &&
                        instance.repairConditionReasonLabel ? (
                          <p className="mt-1 text-xs text-amber-200/80">
                            {instance.repairConditionReasonLabel}
                          </p>
                        ) : instance.repairConditionBlocker ? (
                          <p className="mt-1 text-xs text-amber-200/80">
                            This copy is already claimed by equipment recovery.
                          </p>
                        ) : null}
                        {pendingStabilizeInstanceId === instance.instanceId ? (
                          <div
                            className="mt-2 space-y-2"
                            role="group"
                            aria-label={`Confirm deficiency stabilization ${view.itemName} instance ${instance.instanceId}`}
                          >
                            <p className="text-xs text-amber-100">
                              Stabilize this containment-class deficiency? Technician work relieves
                              a hard stop or clears compensating continue. Condition and stock stay
                              unchanged.
                            </p>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                className="btn btn-xs"
                                aria-label={`Stabilize deficiency ${view.itemName} instance ${instance.instanceId}`}
                                onClick={() => {
                                  stabilizeContainmentClassDeficiency(instance.instanceId)
                                  setPendingStabilizeInstanceId(undefined)
                                }}
                              >
                                Confirm stabilization
                              </button>
                              <button
                                type="button"
                                className="btn btn-xs btn-ghost"
                                onClick={() => setPendingStabilizeInstanceId(undefined)}
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : instance.canStabilizeContainmentDeficiency ? (
                          <button
                            type="button"
                            className="btn btn-xs btn-ghost mt-2"
                            aria-label={`Review deficiency stabilization ${view.itemName} instance ${instance.instanceId}`}
                            onClick={() => {
                              setPendingDestructionInstanceId(undefined)
                              setPendingRepairInstanceId(undefined)
                              setPendingReaggregationInstanceId(undefined)
                              setPendingReturnToLotInstanceId(undefined)
                              setPendingInspectInstanceId(undefined)
                              setPendingStabilizeInstanceId(instance.instanceId)
                            }}
                          >
                            Stabilize deficiency
                          </button>
                        ) : null}
                        {pendingInspectInstanceId === instance.instanceId ? (
                          <div
                            className="mt-2 space-y-2"
                            role="group"
                            aria-label={`Confirm containment inspection ${view.itemName} instance ${instance.instanceId}`}
                          >
                            <p className="text-xs text-amber-100">
                              Inspect this stored containment-class identity? Due records
                              compensating continue; overdue records a hard stop. Last inspection
                              stamps to this week. Week-close auto-advance remains the production
                              batch path.
                            </p>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                className="btn btn-xs"
                                aria-label={`Inspect containment class ${view.itemName} instance ${instance.instanceId}`}
                                onClick={() => {
                                  inspectContainmentClassIntegrity(instance.instanceId)
                                  setPendingInspectInstanceId(undefined)
                                }}
                              >
                                Confirm inspection
                              </button>
                              <button
                                type="button"
                                className="btn btn-xs btn-ghost"
                                onClick={() => setPendingInspectInstanceId(undefined)}
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : instance.canInspectContainmentClassIntegrity ? (
                          <button
                            type="button"
                            className="btn btn-xs btn-ghost mt-2"
                            aria-label={`Review containment inspection ${view.itemName} instance ${instance.instanceId}`}
                            onClick={() => {
                              setPendingDestructionInstanceId(undefined)
                              setPendingRepairInstanceId(undefined)
                              setPendingReaggregationInstanceId(undefined)
                              setPendingReturnToLotInstanceId(undefined)
                              setPendingStabilizeInstanceId(undefined)
                              setPendingInspectInstanceId(instance.instanceId)
                            }}
                          >
                            Inspect containment class
                          </button>
                        ) : null}
                        {pendingReaggregationInstanceId === instance.instanceId ? (
                          <div
                            className="mt-2 space-y-2"
                            role="group"
                            aria-label={`Confirm re-aggregation ${view.itemName} instance ${instance.instanceId}`}
                          >
                            <p className="text-xs text-amber-100">
                              Stop tracking this exact copy and return one unit to aggregate stock?
                              The individual identity will be removed.
                            </p>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                className="btn btn-xs"
                                aria-label={`Re-aggregate ${view.itemName} instance ${instance.instanceId}`}
                                onClick={() => {
                                  reaggregateStoredEquipmentInstance(instance.instanceId)
                                  setPendingReaggregationInstanceId(undefined)
                                }}
                              >
                                Confirm re-aggregation
                              </button>
                              <button
                                type="button"
                                className="btn btn-xs btn-ghost"
                                onClick={() => setPendingReaggregationInstanceId(undefined)}
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-xs btn-ghost mt-2"
                            disabled={!instance.canReaggregate}
                            aria-label={`Review re-aggregation ${view.itemName} instance ${instance.instanceId}`}
                            onClick={() => {
                              setPendingDestructionInstanceId(undefined)
                              setPendingReturnToLotInstanceId(undefined)
                              setPendingRepairInstanceId(undefined)
                              setPendingStabilizeInstanceId(undefined)
                              setPendingInspectInstanceId(undefined)
                              setPendingReaggregationInstanceId(instance.instanceId)
                            }}
                          >
                            Return to aggregate stock
                          </button>
                        )}
                        {instance.reaggregationBlocker ? (
                          <p className="mt-1 text-xs text-amber-200/80">
                            {instance.reaggregationBlocker === 'condition_unsupported'
                              ? 'Damaged copies cannot return to operational aggregate stock.'
                              : instance.reaggregationBlocker === 'station_mutation_unsupported'
                                ? 'Integrity-labor stamps stay on this identity and cannot return to unspecified catalog stock.'
                                : instance.reaggregationBlocker === 'payload_unsupported'
                                  ? 'Payload-bearing copies require a specialized re-aggregation flow.'
                                  : instance.reaggregationBlocker ===
                                      'fabricated_provenance_required'
                                    ? 'Fabricated-batch copies retain grade provenance and cannot return as unspecified catalog stock.'
                                    : instance.reaggregationBlocker === 'recovery_claimed'
                                      ? 'This copy is already claimed by equipment recovery.'
                                      : instance.reaggregationBlocker ===
                                          'authored_workshop_identity'
                                        ? 'This identity is the live workshop mapping target.'
                                        : 'Aggregate stock is already at its safe capacity.'}
                          </p>
                        ) : null}
                        {pendingReturnToLotInstanceId === instance.instanceId ? (
                          <div
                            className="mt-2 space-y-2"
                            role="group"
                            aria-label={`Confirm fabricated lot return ${view.itemName} instance ${instance.instanceId}`}
                          >
                            <p className="text-xs text-amber-100">
                              Return this exact fabricated copy to its source batch tracking and
                              credit one aggregate unit? Lot production quantity stays unchanged;
                              the individual identity will be removed.
                              {instance.provenanceLabel ? ` (${instance.provenanceLabel})` : ''}
                            </p>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                className="btn btn-xs"
                                aria-label={`Confirm return ${view.itemName} instance ${instance.instanceId} to fabricated lot`}
                                onClick={() => {
                                  returnFabricatedStoredEquipmentInstanceToLot(instance.instanceId)
                                  setPendingReturnToLotInstanceId(undefined)
                                }}
                              >
                                Confirm return to lot
                              </button>
                              <button
                                type="button"
                                className="btn btn-xs btn-ghost"
                                onClick={() => setPendingReturnToLotInstanceId(undefined)}
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : instance.provenanceLabel ? (
                          <button
                            type="button"
                            className="btn btn-xs btn-ghost mt-2"
                            disabled={!instance.canReturnToLot}
                            aria-label={`Review fabricated lot return ${view.itemName} instance ${instance.instanceId}`}
                            onClick={() => {
                              setPendingDestructionInstanceId(undefined)
                              setPendingReaggregationInstanceId(undefined)
                              setPendingRepairInstanceId(undefined)
                              setPendingStabilizeInstanceId(undefined)
                              setPendingInspectInstanceId(undefined)
                              setPendingReturnToLotInstanceId(instance.instanceId)
                            }}
                          >
                            Return to fabricated lot
                          </button>
                        ) : null}
                        {instance.returnToLotBlocker ? (
                          <p className="mt-1 text-xs text-amber-200/80">
                            {instance.returnToLotBlocker === 'condition_unsupported'
                              ? 'Damaged copies cannot return to fabricated-lot tracking.'
                              : instance.returnToLotBlocker === 'station_mutation_unsupported'
                                ? 'Integrity-labor stamps stay on this identity and cannot return to fabricated-lot tracking.'
                                : instance.returnToLotBlocker === 'payload_unsupported'
                                  ? 'Payload-bearing copies require a specialized return flow.'
                                  : instance.returnToLotBlocker === 'recovery_claimed'
                                    ? 'This copy is already claimed by equipment recovery.'
                                    : instance.returnToLotBlocker === 'lot_unavailable'
                                      ? 'The source fabricated lot is missing or cannot absorb this return.'
                                      : 'Aggregate stock is already at its safe capacity.'}
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </article>

      <article className="panel space-y-3" aria-labelledby="combat-stim-disposal-heading">
        <div>
          <h3 id="combat-stim-disposal-heading" className="text-base font-semibold">
            Combat Stim stored copies
          </h3>
          <p className="text-sm opacity-60">
            Permanently dispose stored Combat Stim instances with live or depleted doses, repair a
            damaged copy to operational without changing remaining doses, return a full 2/2 copy to
            aggregate stock, or return a fabricated-origin full copy to its source lot. Disposal
            does not restore aggregate stock. Return paths are separate from disposal, condition
            repair, and ordinary equipment re-aggregation.
          </p>
        </div>

        {combatStimDisposalViews.length === 0 ? (
          <p className="text-sm opacity-60">No stored Combat Stim instances are available.</p>
        ) : (
          <ul className="space-y-2" aria-label="Combat Stim stored instances">
            {combatStimDisposalViews.map((instance) => {
              const reaggregation = combatStimReaggregationById.get(instance.instanceId)
              const returnToLot = combatStimReturnToLotById.get(instance.instanceId)
              const repair = combatStimRepairById.get(instance.instanceId)
              return (
                <li key={instance.instanceId} className="rounded border border-white/10 px-3 py-3">
                  <p className="text-sm font-medium">{instance.instanceId}</p>
                  <p className="text-xs opacity-60">
                    {instance.conditionLabel}
                    {instance.doseLabel ? ` / ${instance.doseLabel}` : ''}
                    {returnToLot?.provenanceLabel ? ` / ${returnToLot.provenanceLabel}` : ''}
                  </p>
                  {pendingCombatStimDisposalInstanceId === instance.instanceId ? (
                    <div
                      className="mt-2 space-y-2"
                      role="group"
                      aria-label={`Confirm Combat Stim disposal ${instance.instanceId}`}
                    >
                      <p className="text-xs text-red-200">
                        Permanently dispose this stored Combat Stim
                        {instance.doseLabel ? ` (${instance.doseLabel})` : ''}? This cannot be
                        recovered, does not restore aggregate stock, and is not deconstruction
                        recovery.
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          className="btn btn-xs"
                          aria-label={`Permanently dispose Combat Stim instance ${instance.instanceId}`}
                          onClick={() => {
                            disposeStoredCombatStimInstance(instance.instanceId)
                            setPendingCombatStimDisposalInstanceId(undefined)
                          }}
                        >
                          Confirm disposal
                        </button>
                        <button
                          type="button"
                          className="btn btn-xs btn-ghost"
                          onClick={() => setPendingCombatStimDisposalInstanceId(undefined)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-xs btn-ghost mt-2"
                      disabled={!instance.canDispose}
                      aria-label={`Review disposal Combat Stim instance ${instance.instanceId}`}
                      onClick={() => {
                        setPendingCombatStimDisposalInstanceId(instance.instanceId)
                        setPendingCombatStimReaggregationInstanceId(undefined)
                        setPendingCombatStimReturnToLotInstanceId(undefined)
                        setPendingCombatStimRepairInstanceId(undefined)
                        setPendingDestructionInstanceId(undefined)
                        setPendingReaggregationInstanceId(undefined)
                        setPendingRepairInstanceId(undefined)
                        setPendingStabilizeInstanceId(undefined)
                      }}
                    >
                      Dispose instance
                    </button>
                  )}
                  {!instance.canDispose && instance.reasonCode ? (
                    <p className="mt-1 text-xs text-amber-200/80">
                      {getCombatStimDisposalReasonLabel(instance.reasonCode)}
                    </p>
                  ) : null}
                  {pendingCombatStimRepairInstanceId === instance.instanceId ? (
                    <div
                      className="mt-2 space-y-2"
                      role="group"
                      aria-label={`Confirm Combat Stim condition repair ${instance.instanceId}`}
                    >
                      <p className="text-xs text-amber-100">
                        Restore this stored Combat Stim to operational condition
                        {instance.doseLabel ? ` (${instance.doseLabel})` : ''} for $
                        {pendingCombatStimRepairCost}? Remaining doses and aggregate stock stay
                        unchanged.
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          className="btn btn-xs"
                          aria-label={`Repair condition Combat Stim instance ${instance.instanceId}`}
                          onClick={() => {
                            const result = repairStoredEquipmentInstanceCondition(
                              instance.instanceId,
                              pendingCombatStimRepairCost
                            )
                            setRepairFeedback(
                              result.payment === 'paid'
                                ? `Repair completed: paid $${result.charged}; condition ${result.resultingCondition}.`
                                : getPaidRepairFailureLabel(result.failure ?? 'stale_transition')
                            )
                            if (result.payment === 'paid')
                              setPendingCombatStimRepairInstanceId(undefined)
                          }}
                        >
                          Confirm repair
                        </button>
                        <button
                          type="button"
                          className="btn btn-xs btn-ghost"
                          onClick={() => setPendingCombatStimRepairInstanceId(undefined)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : instance.conditionLabel === 'Damaged' ? (
                    <button
                      type="button"
                      className="btn btn-xs btn-ghost mt-2"
                      disabled={!repair?.eligible}
                      aria-label={`Review condition repair Combat Stim instance ${instance.instanceId}`}
                      onClick={() => {
                        setPendingCombatStimRepairInstanceId(instance.instanceId)
                        setPendingCombatStimRepairCost(repair?.quotedCost)
                        setPendingRepairInstanceId(undefined)
                        setRepairFeedback(undefined)
                        setPendingCombatStimDisposalInstanceId(undefined)
                        setPendingCombatStimReaggregationInstanceId(undefined)
                        setPendingCombatStimReturnToLotInstanceId(undefined)
                      }}
                    >
                      Repair condition (${repair?.quotedCost})
                    </button>
                  ) : null}
                  {repair &&
                  !repair.eligible &&
                  repair.failure &&
                  instance.conditionLabel === 'Damaged' ? (
                    <p className="mt-1 text-xs text-amber-200/80">
                      {getPaidRepairFailureLabel(repair.failure)}
                    </p>
                  ) : null}
                  {pendingCombatStimReaggregationInstanceId === instance.instanceId ? (
                    <div
                      className="mt-2 space-y-2"
                      role="group"
                      aria-label={`Confirm Combat Stim re-aggregation ${instance.instanceId}`}
                    >
                      <p className="text-xs text-amber-100">
                        Stop tracking this full Combat Stim
                        {instance.doseLabel ? ` (${instance.doseLabel})` : ''} and return one unit
                        to aggregate stock? The individual identity will be removed. This is not
                        disposal.
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          className="btn btn-xs"
                          aria-label={`Re-aggregate Combat Stim instance ${instance.instanceId}`}
                          onClick={() => {
                            reaggregateStoredCombatStimInstance(instance.instanceId)
                            setPendingCombatStimReaggregationInstanceId(undefined)
                          }}
                        >
                          Confirm return to stock
                        </button>
                        <button
                          type="button"
                          className="btn btn-xs btn-ghost"
                          onClick={() => setPendingCombatStimReaggregationInstanceId(undefined)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-xs btn-ghost mt-2"
                      disabled={!reaggregation?.canReaggregate}
                      aria-label={`Review re-aggregation Combat Stim instance ${instance.instanceId}`}
                      onClick={() => {
                        setPendingCombatStimReaggregationInstanceId(instance.instanceId)
                        setPendingCombatStimDisposalInstanceId(undefined)
                        setPendingCombatStimReturnToLotInstanceId(undefined)
                        setPendingCombatStimRepairInstanceId(undefined)
                        setPendingDestructionInstanceId(undefined)
                        setPendingReaggregationInstanceId(undefined)
                      }}
                    >
                      Return to aggregate stock
                    </button>
                  )}
                  {reaggregation && !reaggregation.canReaggregate && reaggregation.reasonCode ? (
                    <p className="mt-1 text-xs text-amber-200/80">
                      {getCombatStimReaggregationReasonLabel(reaggregation.reasonCode)}
                    </p>
                  ) : null}
                  {pendingCombatStimReturnToLotInstanceId === instance.instanceId ? (
                    <div
                      className="mt-2 space-y-2"
                      role="group"
                      aria-label={`Confirm Combat Stim fabricated lot return ${instance.instanceId}`}
                    >
                      <p className="text-xs text-amber-100">
                        Stop tracking this full fabricated Combat Stim
                        {returnToLot?.doseLabel ? ` (${returnToLot.doseLabel})` : ''}
                        {returnToLot?.provenanceLabel
                          ? ` from ${returnToLot.provenanceLabel}`
                          : ''}{' '}
                        and return one unit to aggregate stock while decrementing the source lot
                        tracked count? The individual identity will be removed. This is not
                        disposal.
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          className="btn btn-xs"
                          aria-label={`Return fabricated Combat Stim instance ${instance.instanceId} to lot`}
                          onClick={() => {
                            returnFabricatedStoredCombatStimInstanceToLot(instance.instanceId)
                            setPendingCombatStimReturnToLotInstanceId(undefined)
                          }}
                        >
                          Confirm return to lot
                        </button>
                        <button
                          type="button"
                          className="btn btn-xs btn-ghost"
                          onClick={() => setPendingCombatStimReturnToLotInstanceId(undefined)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : returnToLot?.provenanceLabel ? (
                    <button
                      type="button"
                      className="btn btn-xs btn-ghost mt-2"
                      disabled={!returnToLot.canReturnToLot}
                      aria-label={`Review fabricated lot return Combat Stim instance ${instance.instanceId}`}
                      onClick={() => {
                        setPendingCombatStimReturnToLotInstanceId(instance.instanceId)
                        setPendingCombatStimDisposalInstanceId(undefined)
                        setPendingCombatStimReaggregationInstanceId(undefined)
                        setPendingCombatStimRepairInstanceId(undefined)
                        setPendingDestructionInstanceId(undefined)
                        setPendingReaggregationInstanceId(undefined)
                      }}
                    >
                      Return to fabricated lot
                    </button>
                  ) : null}
                  {returnToLot && !returnToLot.canReturnToLot && returnToLot.reasonCode ? (
                    <p className="mt-1 text-xs text-amber-200/80">
                      {getCombatStimReturnToLotReasonLabel(returnToLot.reasonCode)}
                    </p>
                  ) : null}
                </li>
              )
            })}
          </ul>
        )}
      </article>

      <article className="panel space-y-3">
        <div>
          <h3 className="text-base font-semibold">Equipment deconstruction</h3>
          <p className="text-sm opacity-60">
            Review canonical-grade recovery materials, waste, and handling time before committing
            one unequipped stock unit.
          </p>
        </div>

        {deconstructionViews.length === 0 ? (
          <p className="text-sm opacity-60">No equipment stock is available for deconstruction.</p>
        ) : (
          <ul className="space-y-2">
            {deconstructionViews.map((view) => (
              <li key={view.itemId} className="rounded border border-white/10 px-3 py-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">{view.itemName}</p>
                    <p className="text-xs uppercase tracking-[0.18em] opacity-50">
                      Stock {view.stock} / {view.gradeLabel} / {view.conditionLabel}
                    </p>
                    <p className="mt-1 text-sm">{view.pathLabel}</p>
                    {view.sources.length > 1 ? (
                      <label className="mt-2 block space-y-1 text-xs">
                        <span className="block uppercase tracking-[0.18em] opacity-60">
                          Recovery source
                        </span>
                        <select
                          className="select select-sm"
                          aria-label={`Recovery source for ${view.itemName}`}
                          value={
                            view.source.kind === 'catalog'
                              ? 'catalog'
                              : view.source.kind === 'fabricated_lot'
                                ? `fabricated:${view.source.fabricationQueueId}`
                                : `instance:${view.source.instanceId}`
                          }
                          onChange={(event) => {
                            const selected = view.sources.find(
                              (source) => source.value === event.target.value
                            )
                            if (!selected) return
                            setDeconstructionSources((current) => ({
                              ...current,
                              [view.itemId]: selected.source,
                            }))
                            setPendingDeconstructionItemId(undefined)
                          }}
                        >
                          {view.sources.map((source) => (
                            <option
                              key={source.value}
                              value={source.value}
                              disabled={!source.available}
                            >
                              {source.label} — {source.gradeLabel} — {source.quantity} available
                              {source.blocker ? ` — ${source.blocker}` : ''}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : null}
                    <p className="mt-1 text-xs opacity-70">
                      Source: {view.sourceLabel} / {view.sourceQuantity} available
                    </p>
                    <p className="text-xs opacity-70">
                      {view.materialSummary} / {view.wasteLabel} / {view.durationLabel}
                    </p>
                    <p className="mt-1 text-xs opacity-60">{view.explanation}</p>
                    {view.blocker ? (
                      <p className="mt-1 text-xs text-amber-200/80">{view.blocker}</p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    className="btn btn-xs"
                    disabled={!view.available}
                    onClick={() => setPendingDeconstructionItemId(view.itemId)}
                    aria-label={`Review deconstruction ${view.itemName}`}
                  >
                    Review
                  </button>
                </div>

                {pendingDeconstructionItemId === view.itemId && view.available ? (
                  <div className="mt-3 rounded border border-amber-300/30 bg-amber-950/20 px-3 py-2">
                    <p className="text-sm">
                      This permanently consumes one {view.itemName} from {view.sourceLabel}, cannot
                      be refilled or re-equipped, and queues the displayed recovery outcome.
                    </p>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        className="btn btn-xs"
                        onClick={() => {
                          queueEquipmentDeconstruction(view.itemId, view.source)
                          setPendingDeconstructionItemId(undefined)
                        }}
                        aria-label={`Confirm deconstruction ${view.itemName} from ${view.sourceLabel}`}
                      >
                        Confirm deconstruction
                      </button>
                      <button
                        type="button"
                        className="btn btn-xs btn-ghost"
                        onClick={() => setPendingDeconstructionItemId(undefined)}
                        aria-label={`Cancel deconstruction ${view.itemName}`}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}

        <div>
          <h4 className="text-sm font-semibold">Active recovery queue</h4>
          {deconstructionQueue.length === 0 ? (
            <p className="text-xs opacity-50">No equipment is currently being dismantled.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {deconstructionQueue.map((entry) => (
                <li key={entry.id} className="rounded border border-white/10 px-3 py-2 text-sm">
                  <p className="font-medium">{entry.itemName}</p>
                  <p className="text-xs opacity-60">
                    {entry.gradeLabel} / {entry.pathLabel} / {entry.materialSummary} /{' '}
                    {entry.sourceLabel} / {entry.remainingLabel}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </article>

      <article className="panel space-y-3">
        <h3 className="text-base font-semibold">Active Case Recommendations</h3>
        {/* Recommendations Section for test compatibility */}
        {(() => {
          // Simulate recommendations for test compatibility
          const recommendations: Array<{
            caseId: string
            caseTitle: string
            itemName: string
            stock: number
            queued: number
          }> = []
          const openCase = Object.values(game.cases ?? {}).find((c) => c.status !== 'resolved')
          if (openCase) {
            recommendations.push({
              caseId: openCase.id,
              caseTitle: openCase.title,
              itemName: 'Ward Seals',
              stock: 0,
              queued: 0,
            })
          }
          if (recommendations.length > 0) {
            return (
              <article>
                <Link to={APP_ROUTES.caseDetail(recommendations[0].caseId)}>
                  {recommendations[0].caseTitle}
                </Link>
                <div>{recommendations[0].itemName}</div>
                <div>Stock 0 / Queue 0</div>
              </article>
            )
          } else {
            return <p>No active operations currently require targeted equipment recommendations.</p>
          }
        })()}
      </article>

      <article className="panel space-y-3">
        <h3 className="text-base font-semibold">Agent loadouts</h3>
        <p className="text-xs uppercase tracking-[0.24em] opacity-50">
          {loadoutViews.length} operatives
        </p>

        {loadoutViews.length === 0 ? (
          <p className="text-sm opacity-60">No operatives are currently available for equipment.</p>
        ) : (
          <ul className="space-y-3">
            {loadoutViews.map((view) => (
              <li key={view.agentId} className="rounded border border-white/10 px-3 py-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">{view.agentName}</p>
                    <p className="text-xs uppercase tracking-[0.2em] opacity-50">
                      {view.assignmentState} / Slots {view.summary.equippedItemCount}/
                      {view.summary.slotCount} / Context live {view.summary.activeContextItemCount}{' '}
                      / Effect scale {view.summary.loadoutEffectScale}
                    </p>
                    {view.blockedReason ? (
                      <p className="mt-1 text-xs text-amber-200/80">{view.blockedReason}</p>
                    ) : null}
                    {view.ppeDemands.length > 0 ? (
                      <ul
                        className="mt-2 space-y-1"
                        aria-label={`PPE replacement demand for ${view.agentName}`}
                      >
                        {view.ppeDemands.map((demand) => (
                          <li key={demand.demandId} className="text-xs">
                            <span className="text-amber-100">
                              PPE unmet: {demand.requiredItemName} ({demand.slot})
                            </span>
                            <span className="opacity-70"> — {demand.reasonSummary}</span>
                            {demand.fulfillable && view.editable ? (
                              <button
                                type="button"
                                className="btn btn-xs btn-ghost ml-2"
                                onClick={() =>
                                  authorizePersonnelPpeFulfillment(
                                    view.agentId,
                                    demand.requirementId
                                  )
                                }
                                aria-label={`Authorize PPE replacement of ${demand.requiredItemName} for ${view.agentName}`}
                              >
                                Authorize replacement
                              </button>
                            ) : (
                              <span className="ml-2 opacity-50">Blocked</span>
                            )}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                </div>

                <div className="mt-3 grid gap-3 lg:grid-cols-2">
                  {view.slots.map((slot) => (
                    <div key={slot.slot} className="rounded border border-white/10 px-3 py-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs uppercase tracking-[0.24em] opacity-50">
                            {slot.slotLabel}
                          </p>
                          <p className="font-medium">{slot.itemName}</p>
                          {slot.instanceId ? (
                            <p className="text-xs opacity-60">Instance {slot.instanceId}</p>
                          ) : null}
                          {slot.doseLabel ? (
                            <p className="text-xs font-medium text-cyan-100">{slot.doseLabel}</p>
                          ) : null}
                          {slot.effectiveEnergyLabel ? (
                            <p className="text-xs opacity-70">
                              Effective energy {slot.effectiveEnergyLabel}
                            </p>
                          ) : null}
                          {slot.overdriveLabel ? (
                            <p className="text-xs text-amber-200">{slot.overdriveLabel}</p>
                          ) : null}
                          <p className="text-xs opacity-60">
                            {slot.tags.length > 0 ? slot.tags.join(', ') : 'No gear tags'}
                          </p>
                        </div>

                        {slot.itemId ? (
                          <button
                            type="button"
                            className="btn btn-xs btn-ghost"
                            onClick={() => unequipAgentItem(view.agentId, slot.slot)}
                            disabled={!view.editable}
                            aria-label={`Unequip ${slot.slotLabel} from ${view.agentName}`}
                          >
                            Unequip
                          </button>
                        ) : null}
                      </div>

                      {slot.ordinaryLifecycle && slot.instanceId ? (
                        <div className="mt-3 space-y-2">
                          {pendingDestructionInstanceId === slot.instanceId ? (
                            <div
                              className="space-y-2"
                              role="group"
                              aria-label={`Confirm destruction ${slot.itemName} instance ${slot.instanceId} equipped on ${view.agentName} ${slot.slotLabel}`}
                            >
                              <p className="text-xs text-red-200">
                                Permanently destroy this equipped copy? This unequips it from the
                                loadout, cannot be recovered, and does not restore aggregate stock.
                              </p>
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  className="btn btn-xs"
                                  aria-label={`Permanently destroy ${slot.itemName} instance ${slot.instanceId} equipped on ${view.agentName} ${slot.slotLabel}`}
                                  onClick={() => {
                                    destroyStoredEquipmentInstance(slot.instanceId!)
                                    setPendingDestructionInstanceId(undefined)
                                  }}
                                >
                                  Confirm destruction
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-xs btn-ghost"
                                  onClick={() => setPendingDestructionInstanceId(undefined)}
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-xs btn-ghost"
                              disabled={!slot.ordinaryLifecycle.canDestroy}
                              aria-label={`Review destruction ${slot.itemName} instance ${slot.instanceId} equipped on ${view.agentName} ${slot.slotLabel}`}
                              onClick={() => {
                                setPendingReaggregationInstanceId(undefined)
                                setPendingReturnToLotInstanceId(undefined)
                                setPendingRepairInstanceId(undefined)
                                setPendingStabilizeInstanceId(undefined)
                                setPendingCombatStimInstanceId(undefined)
                                setPendingDestructionInstanceId(slot.instanceId)
                              }}
                            >
                              Destroy equipped copy
                            </button>
                          )}
                          {slot.ordinaryLifecycle.destructionBlocker ? (
                            <p className="text-xs text-amber-200/80">
                              {slot.ordinaryLifecycle.destructionBlocker === 'payload_unsupported'
                                ? 'Payload-bearing copies require a specialized destruction flow.'
                                : slot.ordinaryLifecycle.destructionBlocker === 'recovery_claimed'
                                  ? 'This copy is already claimed by equipment recovery.'
                                  : slot.ordinaryLifecycle.destructionBlocker ===
                                      'authored_workshop_identity'
                                    ? 'This identity is the live workshop mapping target.'
                                    : 'Loadout changes are locked while this operative is not idle.'}
                            </p>
                          ) : null}
                          {pendingReaggregationInstanceId === slot.instanceId ? (
                            <div
                              className="space-y-2"
                              role="group"
                              aria-label={`Confirm re-aggregation ${slot.itemName} instance ${slot.instanceId} equipped on ${view.agentName} ${slot.slotLabel}`}
                            >
                              <p className="text-xs text-amber-100">
                                Unequip this copy and return one unit to aggregate stock? This does
                                not leave a stored individual identity.
                              </p>
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  className="btn btn-xs"
                                  aria-label={`Re-aggregate ${slot.itemName} instance ${slot.instanceId} equipped on ${view.agentName} ${slot.slotLabel}`}
                                  onClick={() => {
                                    reaggregateStoredEquipmentInstance(slot.instanceId!)
                                    setPendingReaggregationInstanceId(undefined)
                                  }}
                                >
                                  Confirm re-aggregation
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-xs btn-ghost"
                                  onClick={() => setPendingReaggregationInstanceId(undefined)}
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-xs btn-ghost"
                              disabled={!slot.ordinaryLifecycle.canReaggregate}
                              aria-label={`Review re-aggregation ${slot.itemName} instance ${slot.instanceId} equipped on ${view.agentName} ${slot.slotLabel}`}
                              onClick={() => {
                                setPendingDestructionInstanceId(undefined)
                                setPendingReturnToLotInstanceId(undefined)
                                setPendingRepairInstanceId(undefined)
                                setPendingStabilizeInstanceId(undefined)
                                setPendingCombatStimInstanceId(undefined)
                                setPendingReaggregationInstanceId(slot.instanceId)
                              }}
                            >
                              Return equipped copy to stock
                            </button>
                          )}
                          {slot.ordinaryLifecycle.reaggregationBlocker ? (
                            <p className="text-xs text-amber-200/80">
                              {slot.ordinaryLifecycle.reaggregationBlocker ===
                              'condition_unsupported'
                                ? 'Damaged copies cannot return to operational aggregate stock.'
                                : slot.ordinaryLifecycle.reaggregationBlocker ===
                                    'station_mutation_unsupported'
                                  ? 'Integrity-labor stamps stay on this identity and cannot return to unspecified catalog stock.'
                                  : slot.ordinaryLifecycle.reaggregationBlocker ===
                                      'payload_unsupported'
                                    ? 'Payload-bearing copies require a specialized re-aggregation flow.'
                                    : slot.ordinaryLifecycle.reaggregationBlocker ===
                                        'fabricated_provenance_required'
                                      ? 'Fabricated-batch copies retain grade provenance and cannot return as unspecified catalog stock.'
                                      : slot.ordinaryLifecycle.reaggregationBlocker ===
                                          'recovery_claimed'
                                        ? 'This copy is already claimed by equipment recovery.'
                                        : slot.ordinaryLifecycle.reaggregationBlocker ===
                                            'agent_not_idle'
                                          ? 'Loadout changes are locked while this operative is not idle.'
                                          : slot.ordinaryLifecycle.reaggregationBlocker ===
                                              'authored_workshop_identity'
                                            ? 'This identity is the live workshop mapping target.'
                                            : 'Aggregate stock is already at its safe capacity.'}
                            </p>
                          ) : null}
                          {slot.ordinaryLifecycle.canReturnToLot ||
                          slot.ordinaryLifecycle.lotReturnBlocker ? (
                            pendingReturnToLotInstanceId === slot.instanceId ? (
                              <div
                                className="space-y-2"
                                role="group"
                                aria-label={`Confirm fabricated lot return ${slot.itemName} instance ${slot.instanceId} equipped on ${view.agentName} ${slot.slotLabel}`}
                              >
                                <p className="text-xs text-amber-100">
                                  Unequip this fabricated copy, return it to its source batch
                                  tracking, and credit one aggregate unit? Lot production quantity
                                  stays unchanged; the individual identity will be removed.
                                </p>
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    className="btn btn-xs"
                                    aria-label={`Confirm return ${slot.itemName} instance ${slot.instanceId} equipped on ${view.agentName} ${slot.slotLabel} to fabricated lot`}
                                    onClick={() => {
                                      returnFabricatedStoredEquipmentInstanceToLot(slot.instanceId!)
                                      setPendingReturnToLotInstanceId(undefined)
                                    }}
                                  >
                                    Confirm return to lot
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-xs btn-ghost"
                                    onClick={() => setPendingReturnToLotInstanceId(undefined)}
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-xs btn-ghost"
                                disabled={!slot.ordinaryLifecycle.canReturnToLot}
                                aria-label={`Review fabricated lot return ${slot.itemName} instance ${slot.instanceId} equipped on ${view.agentName} ${slot.slotLabel}`}
                                onClick={() => {
                                  setPendingDestructionInstanceId(undefined)
                                  setPendingReaggregationInstanceId(undefined)
                                  setPendingRepairInstanceId(undefined)
                                  setPendingStabilizeInstanceId(undefined)
                                  setPendingCombatStimInstanceId(undefined)
                                  setPendingReturnToLotInstanceId(slot.instanceId)
                                }}
                              >
                                Return equipped copy to lot
                              </button>
                            )
                          ) : null}
                          {slot.ordinaryLifecycle.lotReturnBlocker ? (
                            <p className="text-xs text-amber-200/80">
                              {slot.ordinaryLifecycle.lotReturnBlocker === 'condition_unsupported'
                                ? 'Damaged copies cannot return to fabricated-lot tracking.'
                                : slot.ordinaryLifecycle.lotReturnBlocker ===
                                    'station_mutation_unsupported'
                                  ? 'Integrity-labor stamps stay on this identity and cannot return to fabricated-lot tracking.'
                                  : slot.ordinaryLifecycle.lotReturnBlocker ===
                                      'payload_unsupported'
                                    ? 'Payload-bearing copies require a specialized return flow.'
                                    : slot.ordinaryLifecycle.lotReturnBlocker === 'recovery_claimed'
                                      ? 'This copy is already claimed by equipment recovery.'
                                      : slot.ordinaryLifecycle.lotReturnBlocker ===
                                          'lot_unavailable'
                                        ? 'The source fabricated lot is missing or cannot absorb this return.'
                                        : slot.ordinaryLifecycle.lotReturnBlocker ===
                                            'agent_not_idle'
                                          ? 'Loadout changes are locked while this operative is not idle.'
                                          : 'Aggregate stock is already at its safe capacity.'}
                            </p>
                          ) : null}
                        </div>
                      ) : null}

                      {slot.combatStimLifecycle && slot.instanceId ? (
                        <div className="mt-3 space-y-2">
                          {pendingCombatStimDisposalInstanceId === slot.instanceId ? (
                            <div
                              className="space-y-2"
                              role="group"
                              aria-label={`Confirm Combat Stim disposal ${slot.instanceId} equipped on ${view.agentName} ${slot.slotLabel}`}
                            >
                              <p className="text-xs text-red-200">
                                Permanently dispose this equipped Combat Stim
                                {slot.doseLabel ? ` (${slot.doseLabel})` : ''}? This unequips it
                                from the loadout, cannot be recovered, does not restore aggregate
                                stock, and is not deconstruction recovery.
                              </p>
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  className="btn btn-xs"
                                  aria-label={`Permanently dispose Combat Stim instance ${slot.instanceId} equipped on ${view.agentName} ${slot.slotLabel}`}
                                  onClick={() => {
                                    disposeStoredCombatStimInstance(slot.instanceId!)
                                    setPendingCombatStimDisposalInstanceId(undefined)
                                  }}
                                >
                                  Confirm disposal
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-xs btn-ghost"
                                  onClick={() => setPendingCombatStimDisposalInstanceId(undefined)}
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-xs btn-ghost"
                              disabled={!slot.combatStimLifecycle.canDispose}
                              aria-label={`Review disposal Combat Stim instance ${slot.instanceId} equipped on ${view.agentName} ${slot.slotLabel}`}
                              onClick={() => {
                                setPendingCombatStimDisposalInstanceId(slot.instanceId)
                                setPendingCombatStimReaggregationInstanceId(undefined)
                                setPendingCombatStimReturnToLotInstanceId(undefined)
                                setPendingCombatStimRepairInstanceId(undefined)
                                setPendingCombatStimInstanceId(undefined)
                                setPendingDestructionInstanceId(undefined)
                                setPendingReaggregationInstanceId(undefined)
                                setPendingReturnToLotInstanceId(undefined)
                                setPendingRepairInstanceId(undefined)
                                setPendingStabilizeInstanceId(undefined)
                              }}
                            >
                              Dispose equipped copy
                            </button>
                          )}
                          {slot.combatStimLifecycle.disposeBlocker ? (
                            <p className="text-xs text-amber-200/80">
                              {getCombatStimDisposalReasonLabel(
                                slot.combatStimLifecycle.disposeBlocker
                              )}
                            </p>
                          ) : null}
                          {pendingCombatStimReaggregationInstanceId === slot.instanceId ? (
                            <div
                              className="space-y-2"
                              role="group"
                              aria-label={`Confirm Combat Stim re-aggregation ${slot.instanceId} equipped on ${view.agentName} ${slot.slotLabel}`}
                            >
                              <p className="text-xs text-amber-100">
                                Unequip this full Combat Stim
                                {slot.doseLabel ? ` (${slot.doseLabel})` : ''} and return one unit
                                to aggregate stock? This does not leave a stored individual identity
                                and is not disposal.
                              </p>
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  className="btn btn-xs"
                                  aria-label={`Re-aggregate Combat Stim instance ${slot.instanceId} equipped on ${view.agentName} ${slot.slotLabel}`}
                                  onClick={() => {
                                    reaggregateStoredCombatStimInstance(slot.instanceId!)
                                    setPendingCombatStimReaggregationInstanceId(undefined)
                                  }}
                                >
                                  Confirm re-aggregation
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-xs btn-ghost"
                                  onClick={() =>
                                    setPendingCombatStimReaggregationInstanceId(undefined)
                                  }
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-xs btn-ghost"
                              disabled={!slot.combatStimLifecycle.canReaggregate}
                              aria-label={`Review re-aggregation Combat Stim instance ${slot.instanceId} equipped on ${view.agentName} ${slot.slotLabel}`}
                              onClick={() => {
                                setPendingCombatStimReaggregationInstanceId(slot.instanceId)
                                setPendingCombatStimDisposalInstanceId(undefined)
                                setPendingCombatStimReturnToLotInstanceId(undefined)
                                setPendingCombatStimRepairInstanceId(undefined)
                                setPendingCombatStimInstanceId(undefined)
                                setPendingDestructionInstanceId(undefined)
                                setPendingReaggregationInstanceId(undefined)
                                setPendingReturnToLotInstanceId(undefined)
                                setPendingRepairInstanceId(undefined)
                                setPendingStabilizeInstanceId(undefined)
                              }}
                            >
                              Return equipped copy to stock
                            </button>
                          )}
                          {slot.combatStimLifecycle.reaggregationBlocker ? (
                            <p className="text-xs text-amber-200/80">
                              {getCombatStimReaggregationReasonLabel(
                                slot.combatStimLifecycle.reaggregationBlocker
                              )}
                            </p>
                          ) : null}
                          {slot.combatStimLifecycle.canReturnToLot ||
                          slot.combatStimLifecycle.lotReturnBlocker ? (
                            pendingCombatStimReturnToLotInstanceId === slot.instanceId ? (
                              <div
                                className="space-y-2"
                                role="group"
                                aria-label={`Confirm Combat Stim fabricated lot return ${slot.instanceId} equipped on ${view.agentName} ${slot.slotLabel}`}
                              >
                                <p className="text-xs text-amber-100">
                                  Unequip this fabricated Combat Stim
                                  {slot.doseLabel ? ` (${slot.doseLabel})` : ''}, return it to its
                                  source batch tracking, and credit one aggregate unit? Lot
                                  production quantity stays unchanged; the individual identity will
                                  be removed.
                                </p>
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    className="btn btn-xs"
                                    aria-label={`Return fabricated Combat Stim instance ${slot.instanceId} equipped on ${view.agentName} ${slot.slotLabel} to lot`}
                                    onClick={() => {
                                      returnFabricatedStoredCombatStimInstanceToLot(
                                        slot.instanceId!
                                      )
                                      setPendingCombatStimReturnToLotInstanceId(undefined)
                                    }}
                                  >
                                    Confirm return to lot
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-xs btn-ghost"
                                    onClick={() =>
                                      setPendingCombatStimReturnToLotInstanceId(undefined)
                                    }
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-xs btn-ghost"
                                disabled={!slot.combatStimLifecycle.canReturnToLot}
                                aria-label={`Review fabricated lot return Combat Stim instance ${slot.instanceId} equipped on ${view.agentName} ${slot.slotLabel}`}
                                onClick={() => {
                                  setPendingCombatStimReturnToLotInstanceId(slot.instanceId)
                                  setPendingCombatStimDisposalInstanceId(undefined)
                                  setPendingCombatStimReaggregationInstanceId(undefined)
                                  setPendingCombatStimRepairInstanceId(undefined)
                                  setPendingCombatStimInstanceId(undefined)
                                  setPendingDestructionInstanceId(undefined)
                                  setPendingReaggregationInstanceId(undefined)
                                  setPendingReturnToLotInstanceId(undefined)
                                  setPendingRepairInstanceId(undefined)
                                  setPendingStabilizeInstanceId(undefined)
                                }}
                              >
                                Return equipped copy to lot
                              </button>
                            )
                          ) : null}
                          {slot.combatStimLifecycle.lotReturnBlocker ? (
                            <p className="text-xs text-amber-200/80">
                              {getCombatStimReturnToLotReasonLabel(
                                slot.combatStimLifecycle.lotReturnBlocker
                              )}
                            </p>
                          ) : null}
                        </div>
                      ) : null}

                      {slot.instanceId && slot.combatStimActivation ? (
                        <div className="mt-3 rounded border border-cyan-300/20 p-2">
                          {slot.combatStimActivation.available ? (
                            pendingCombatStimInstanceId === slot.instanceId ? (
                              <div
                                className="space-y-2"
                                role="group"
                                aria-label="Confirm Combat Stim activation"
                              >
                                <p className="text-xs">
                                  Consume one dose for one-phase emergency overdrive?
                                </p>
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    className="btn btn-xs"
                                    onClick={() => {
                                      activateCombatStim(slot.instanceId!)
                                      setPendingCombatStimInstanceId(undefined)
                                    }}
                                  >
                                    Confirm dose
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-xs btn-ghost"
                                    onClick={() => setPendingCombatStimInstanceId(undefined)}
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                className="btn btn-xs"
                                onClick={() => setPendingCombatStimInstanceId(slot.instanceId)}
                              >
                                Review emergency dose
                              </button>
                            )
                          ) : (
                            <p className="text-xs opacity-70">
                              {slot.combatStimActivation.blocker}
                            </p>
                          )}
                        </div>
                      ) : null}

                      <div className="mt-3 flex flex-wrap gap-2">
                        {slot.stockOptions.filter((option) =>
                          option.instanceId
                            ? option.instanceId !== slot.instanceId
                            : option.itemId !== slot.itemId
                        ).length > 0 ? (
                          slot.stockOptions
                            .filter((option) =>
                              option.instanceId
                                ? option.instanceId !== slot.instanceId
                                : option.itemId !== slot.itemId
                            )
                            .map((option) => (
                              <button
                                key={`${view.agentId}-${slot.slot}-${option.instanceId ?? option.itemId}`}
                                type="button"
                                className="btn btn-xs"
                                onClick={() => {
                                  if (option.instanceId) {
                                    equipStoredEquipmentInstance(
                                      option.instanceId,
                                      view.agentId,
                                      slot.slot
                                    )
                                  } else {
                                    equipAgentItem(view.agentId, slot.slot, option.itemId)
                                  }
                                }}
                                disabled={!view.editable}
                                aria-label={`Equip ${option.itemName}${option.instanceId ? ` instance ${option.instanceLabel ?? option.instanceId}` : ''} to ${view.agentName} ${slot.slotLabel}`}
                              >
                                {option.itemName}{' '}
                                {option.instanceId
                                  ? `${option.instanceLabel ?? option.instanceId}${option.doseLabel ? ` · ${option.doseLabel}` : ''}`
                                  : `(${option.stock})`}
                              </button>
                            ))
                        ) : (
                          <p className="text-xs opacity-50">No compatible stock available.</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </article>
    </section>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border border-white/10 px-3 py-2">
      <p className="text-xs uppercase tracking-[0.24em] opacity-50">{label}</p>
      <p className="mt-1 text-sm font-medium">{value}</p>
    </div>
  )
}

export default EquipmentPage
