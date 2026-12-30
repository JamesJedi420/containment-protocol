import { Link } from 'react-router'
import { APP_ROUTES } from '../../app/routes'
import { useGameStore } from '../../app/store/gameStore'
import { formatOutcomeCountSummary } from '../../domain/reportNotes'
import { buildAgencyOverview, formatCadenceSummary } from '../../domain/strategicState'
import { projectAgencyTeamReadiness } from './agencyTeamReadinessView'
import { FacilityRegisterPanel } from './FacilityRegisterPanel'
import { projectFacilityRegisterView } from './facilityRegisterView'
import { BreachOriginRecoveryPanel } from './BreachOriginRecoveryPanel'
import { projectBreachOriginRecoveryGameplayView } from './breachOriginRecoveryGameplayView'
import { ProtectedRemoteWorkPanel } from './ProtectedRemoteWorkPanel'
import { projectProtectedRemoteWorkGameplayView } from './protectedRemoteWorkGameplayView'
import { OperationalPlanPanel } from './OperationalPlanPanel'
import { projectOperationalPlanGameplayView } from './operationalPlanGameplayView'
import { projectFacilityMaintenanceView } from './facilityMaintenanceView'
import { OperationalStaffingPanel } from './OperationalStaffingPanel'
import { projectOperationalStaffingView } from './operationalStaffingView'
import { MaintenanceConversionPanel } from './MaintenanceConversionPanel'

export default function AgencyPage() {
  const {
    game,
    orderFacilityMaintenanceRecovery,
    purchaseFacilityMaintenancePackage,
    convertFacilityMaintenanceResources,
    applyBreachOriginRecoveryStep,
    applyProtectedRemoteWorkStep,
    applyOperationalPlanStep,
    assignOperationalStaffPost,
    reassignOperationalStaffPost,
    unassignOperationalStaffPost,
  } = useGameStore()
  const maintenance = projectFacilityMaintenanceView(game)
  const staffing = projectOperationalStaffingView(game)
  const facilityRegister = projectFacilityRegisterView(game)
  const breachOriginRecovery = projectBreachOriginRecoveryGameplayView(game)
  const protectedRemoteWork = projectProtectedRemoteWorkGameplayView(game)
  const operationalPlan = projectOperationalPlanGameplayView(game)
  const overview = buildAgencyOverview(game)
  const { summary } = overview
  const teamReadiness = projectAgencyTeamReadiness(game, summary.teams)

  return (
    <section className="space-y-4">
      <article className="panel panel-primary space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Agency Command</h2>
            <p className="text-sm opacity-60">
              Organization-level posture aggregated from incident pressure, academy throughput,
              logistics readiness, faction activity, and field performance.
            </p>
            <p className="mt-2 text-xs uppercase tracking-[0.24em] opacity-50">{summary.name}</p>
          </div>
          <div className="flex gap-2">
            <Link to={APP_ROUTES.trainingDivision} className="btn btn-sm btn-ghost">
              Academy
            </Link>
            <Link to={APP_ROUTES.fabrication} className="btn btn-sm btn-ghost">
              Fabrication
            </Link>
            <Link to={APP_ROUTES.containmentSite} className="btn btn-sm btn-ghost">
              Containment Site
            </Link>
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
          <Metric label="Containment" value={String(overview.containmentRating)} />
          <Metric label="Clearance" value={String(overview.clearanceLevel)} />
          <Metric label="Funding" value={`$${overview.funding}`} />
          <Metric label="Active incidents" value={String(overview.activeCases)} />
          <Metric label="Committed teams" value={String(overview.activeTeams)} />
          <Metric label="Ready operatives" value={String(overview.readyAgents)} />
          {/* Support Staff Capacity */}
          {summary.supportStaff && (
            <Metric
              label="Support Staff"
              value={`Total: ${summary.supportStaff.total} | Admin: ${summary.supportStaff.admin} | Logistics: ${summary.supportStaff.logistics} | Medical: ${summary.supportStaff.medical} | Intel: ${summary.supportStaff.intel}`}
            />
          )}
        </div>

        <div className="mt-2">
          <h3 className="text-xs uppercase tracking-wide opacity-50 mb-1">
            Escalation & Pressure Cadence
          </h3>
          <ul className="text-xs opacity-80 space-y-1">
            {formatCadenceSummary(overview).map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </div>
      </article>

      <OperationalStaffingPanel
        staffing={staffing}
        onChangePost={(request, destination) => {
          if (destination === null) return unassignOperationalStaffPost(request)
          const assignment = { ...request, postId: destination }
          return request.expectedPreviousPostId === null
            ? assignOperationalStaffPost(assignment)
            : reassignOperationalStaffPost(assignment)
        }}
      />

      <FacilityRegisterPanel register={facilityRegister} />

      <BreachOriginRecoveryPanel
        game={game}
        view={breachOriginRecovery}
        applyStep={applyBreachOriginRecoveryStep}
      />

      <ProtectedRemoteWorkPanel
        view={protectedRemoteWork}
        applyStep={applyProtectedRemoteWorkStep}
      />

      <OperationalPlanPanel view={operationalPlan} applyStep={applyOperationalPlanStep} />

      <article className="panel space-y-3" aria-labelledby="facility-maintenance-heading">
        <h3 id="facility-maintenance-heading" className="text-base font-semibold">
          Facility maintenance
        </h3>
        <p className="text-sm">
          Maintenance debt: {maintenance.debt ?? 'Unavailable'} · Pressure: {maintenance.pressure}
        </p>
        <p className="text-sm">
          Recovery budget:{' '}
          {maintenance.resources
            ? `${maintenance.resources.maintenanceHours} hours / ${maintenance.resources.partsReserve} parts`
            : 'Unavailable'}
        </p>
        {maintenance.required && (
          <p className="text-sm">
            Recovery cost: {maintenance.required.maintenanceHours} hours /{' '}
            {maintenance.required.partsReserve} parts
          </p>
        )}
        <p id="facility-maintenance-explanation" className="text-sm opacity-80" aria-live="polite">
          {maintenance.explanation}
        </p>
        <button
          type="button"
          className="btn btn-sm btn-primary"
          disabled={!maintenance.canOrder}
          aria-describedby="facility-maintenance-explanation"
          onClick={orderFacilityMaintenanceRecovery}
        >
          Order facility recovery
        </button>
        <p className="text-sm">
          Maintenance package: {maintenance.purchase.package.maintenanceHours} hours /{' '}
          {maintenance.purchase.package.partsReserve} parts · Price:{' '}
          {maintenance.purchase.package.price} funding · Available funding:{' '}
          {maintenance.purchase.availableFunding ?? 'Unavailable'}
        </p>
        <p
          id="facility-maintenance-purchase-explanation"
          className="text-sm opacity-80"
          aria-live="polite"
        >
          {maintenance.purchase.explanation}
        </p>
        <button
          type="button"
          className="btn btn-sm btn-primary"
          disabled={!maintenance.purchase.canPurchase}
          aria-describedby="facility-maintenance-purchase-explanation"
          onClick={purchaseFacilityMaintenancePackage}
        >
          Buy maintenance package
        </button>
        <MaintenanceConversionPanel
          conversion={maintenance.conversion}
          onConvert={convertFacilityMaintenanceResources}
        />
      </article>

      <div className="grid gap-4 xl:grid-cols-2">
        <article className="panel space-y-3">
          <h3 className="text-base font-semibold">Command posture</h3>
          <div className="grid gap-3 md:grid-cols-2">
            <Metric label="Reputation" value={String(summary.reputation)} />
            <Metric
              label="Pressure"
              value={`${summary.pressure.score} (${summary.pressure.level})`}
            />
            <Metric
              label="Rival pressure"
              value={`${summary.rivalPressure.score} (${summary.rivalPressure.band})`}
            />
            <Metric
              label="Stability"
              value={`${summary.stability.score} (${summary.stability.level})`}
            />
            <Metric
              label="Institutional legitimacy"
              value={summary.legitimacyCover.institutionalLabel}
            />
            <Metric label="Operational cover" value={summary.legitimacyCover.coverLabel} />
            <Metric
              label="Major incidents active"
              value={String(summary.activeOperations.majorIncidents)}
            />
          </div>
          <ul className="space-y-2 text-sm opacity-80">
            <li>
              Teams: {summary.teams.total} total / {teamReadiness.ready} ready /{' '}
              {teamReadiness.trainingBlocked > 0 && (
                <>{teamReadiness.trainingBlocked} blocked by training / </>
              )}
              {summary.teams.assigned} deployed
            </li>
            <li>
              Operations: {summary.activeOperations.activeCases} active /{' '}
              {summary.activeOperations.inProgressCases} underway /{' '}
              {summary.activeOperations.openOperationSlots} open incident capacity
            </li>
            <li>
              Pressure split: incidents {summary.pressure.incident}, factions{' '}
              {summary.pressure.faction}, operations {summary.pressure.operations}, procurement{' '}
              {summary.pressure.market}
            </li>
            <li>{summary.rivalPressure.summary}</li>
            <li>{summary.legitimacyCover.summary}</li>
            <li>
              Stability split: containment {summary.stability.containment}, funding{' '}
              {summary.stability.funding}, readiness {summary.stability.readiness}, logistics{' '}
              {summary.stability.logistics}
            </li>
            {summary.supportStaff && (
              <li>
                Support staff: total {summary.supportStaff.total} (admin{' '}
                {summary.supportStaff.admin}, logistics {summary.supportStaff.logistics}, medical{' '}
                {summary.supportStaff.medical}, intel {summary.supportStaff.intel})
                {summary.supportStaff.pressure > 0
                  ? ` | Pressure: ${summary.supportStaff.pressure}`
                  : ''}
              </li>
            )}
          </ul>
        </article>

        <article className="panel space-y-3">
          <h3 className="text-base font-semibold">Academy and logistics posture</h3>
          <ul className="space-y-2 text-sm opacity-80">
            <li>Ready for training: {overview.academy.readyAgents}</li>
            <li>Training queue: {overview.academy.activeQueue}</li>
            <li>Average queue time: {overview.academy.averageWeeksQueued}w</li>
            <li>Stock on hand: {overview.logistics.totalStock}</li>
            <li>Fabrication queue: {overview.logistics.queuedOrders}</li>
            <li>Market posture: {overview.logistics.pressureLabel}</li>
          </ul>
        </article>

        <article className="panel space-y-3">
          <h3 className="text-base font-semibold">Strategic threat picture</h3>
          <ul className="space-y-2 text-sm opacity-80">
            <li>Major incident severity: {overview.incidents.severity}</li>
            <li>Incident pressure: {overview.incidents.pressureScore}</li>
            <li>Ranking tier: {overview.ranking.tier}</li>
            <li>Ranking score: {overview.ranking.score}</li>
            <li>Open incident capacity: {overview.encounters.openSlots}</li>
            <li>Top external actor: {overview.factions[0]?.label ?? 'None'}</li>
          </ul>
        </article>
      </div>

      <article className="panel space-y-3">
        <h3 className="text-base font-semibold">Academy recommendations</h3>
        {overview.academy.suggestedPrograms.length === 0 ? (
          <p className="text-sm opacity-60">
            No ready operatives available for academy recommendations.
          </p>
        ) : (
          <ul className="space-y-2">
            {overview.academy.suggestedPrograms.map((entry) => (
              <li
                key={`${entry.agentId}-${entry.trainingId}`}
                className="flex items-center justify-between gap-3 rounded border border-white/10 px-3 py-2"
              >
                <span>
                  {entry.agentName} {'->'} {entry.trainingName}
                </span>
                <span className="text-sm opacity-70">+{entry.scoreDelta.toFixed(2)} score</span>
              </li>
            ))}
          </ul>
        )}
      </article>

      <article className="panel space-y-3">
        <h3 className="text-base font-semibold">External faction actors</h3>
        <ul className="space-y-2">
          {overview.factions.slice(0, 4).map((faction) => (
            <li key={faction.id} className="rounded border border-white/10 px-3 py-2">
              <div className="flex items-center justify-between gap-3">
                <span className="font-medium">{faction.label}</span>
                <span className="text-sm opacity-60">
                  {faction.stance} / standing {faction.standing >= 0 ? '+' : ''}
                  {faction.standing} / pressure {faction.pressureScore}
                </span>
              </div>
              <p className="mt-1 text-xs opacity-60">{faction.feedback}</p>
            </li>
          ))}
        </ul>
      </article>

      <article className="panel space-y-3">
        <h3 className="text-base font-semibold">Commercial Chokepoint & Council Power</h3>
        <ul className="space-y-2 text-sm opacity-80">
          <li>Chokepoint leverage: {summary.chokepointLeverage}</li>
          <li>
            Council power distribution:
            <ul className="ml-4">
              {Object.entries(summary.councilPowerDistribution).length === 0 ? (
                <li className="opacity-60">No council data</li>
              ) : (
                Object.entries(summary.councilPowerDistribution).map(([council, pct]) => (
                  <li key={council}>
                    {council}: {pct}%
                  </li>
                ))
              )}
            </ul>
          </li>
          <li>External revenue share: {summary.externalRevenueShare}%</li>
        </ul>
      </article>

      <article className="panel space-y-3">
        <h3 className="text-base font-semibold">Latest operations summary</h3>
        <ul className="space-y-2 text-sm opacity-80">
          <li>Latest week: {summary.report.latestWeek ?? 'No reports logged'}</li>
          <li>Outcomes: {formatOutcomeCountSummary(summary.report)}</li>
          <li>Report notes: {summary.report.notes}</li>
          <li>
            Battle layer: {summary.report.battles} engagement(s) / hostile routed{' '}
            {summary.report.hostileRouted} / friendly routed {summary.report.friendlyRouted} /
            durable contacts hit {summary.report.specialDamaged}
          </li>
          <li>
            Ranking: {summary.ranking.tier} / {summary.ranking.score}
          </li>
        </ul>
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
