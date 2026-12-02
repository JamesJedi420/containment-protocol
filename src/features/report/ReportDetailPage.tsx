import { useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation, useNavigationType, useParams } from 'react-router'
import LocalNotFound from '../../app/LocalNotFound'
import {
  APP_ROUTES,
  getLatestReportDossierOrigin,
  getReportArchiveDossierOrigin,
  getTopbarReportDossierOrigin,
  LATEST_REPORT_CASE_NAVIGATION,
  REPORT_DOSSIER_FOCUS_ID,
  SHELL_REPORT_DOSSIER_NAVIGATION,
} from '../../app/routes'
import { useGameStore } from '../../app/store/gameStore'
import {
  REPORT_KNOWLEDGE_PREVIEW_TEXT,
  REPORT_LABELS,
  REPORT_UI_TEXT,
  SHELL_UI_TEXT,
  TOOLTIPS,
} from '../../data/copy'
import { calcWeekScore } from '../../domain/sim/scoring'
import { TrendSummaryPanel } from '../../components/TrendSummaryPanel'
import { ReportCaseGroup, ReportTeamStatusList } from './reportDetailHelpers'
import {
  buildReportKnowledgePreview,
  buildReportKnowledgeView,
  type ReportKnowledgeAudience,
} from './reportKnowledgeView'
import { getRunTrendSummary } from './reportTrendView'
import {
  filterReportNotesByCategory,
  getAvailableReportNoteCategories,
  REPORT_NOTE_CATEGORY_LABELS,
  type ReportNoteCategory,
} from './reportNoteView'
import {
  buildDrillDownHrefWithFeedContext,
  resolveOperationsBackTarget,
} from '../shared/operationsRouteDrillDown'
import { buildReportWeekNavigation } from './reportWeekNavigation'
import { buildOperationalCertaintyView } from '../../domain/operationalCertainty'

const REPORT_WEEK_NAVIGATION = 'report-week-navigation'

export default function ReportDetailPage() {
  const { week } = useParams()
  const { key, search, state } = useLocation()
  const navigationType = useNavigationType()
  const dossier = useRef<HTMLElement>(null)
  const { game } = useGameStore()
  const [knowledgeAudience, setKnowledgeAudience] = useState<ReportKnowledgeAudience>('public')
  const audienceId = useId()
  const weekLabelId = useId()
  const [selectedNoteCategory, setSelectedNoteCategory] = useState<ReportNoteCategory | 'all'>(
    'all'
  )
  const locationSearch = new URLSearchParams(search)
  const reportWeek = Number(week)
  const report = Number.isInteger(reportWeek)
    ? game.reports.find((entry) => entry.week === reportWeek)
    : undefined

  useEffect(() => {
    if (
      navigationType === 'PUSH' &&
      (state === REPORT_WEEK_NAVIGATION ||
        state === SHELL_REPORT_DOSSIER_NAVIGATION ||
        getTopbarReportDossierOrigin(state) !== undefined ||
        getLatestReportDossierOrigin(state) !== undefined ||
        getReportArchiveDossierOrigin(state) !== undefined)
    ) {
      dossier.current?.focus()
    }
  }, [key, navigationType, state])

  if (!report) {
    const backTarget = resolveOperationsBackTarget(locationSearch, APP_ROUTES.report)

    return (
      <LocalNotFound
        title={SHELL_UI_TEXT.reportNotFoundTitle}
        message={SHELL_UI_TEXT.reportNotFoundMessage}
        backTo={backTarget.href}
        backLabel={backTarget.label || SHELL_UI_TEXT.backToTemplate.replace('{label}', 'Reports')}
      />
    )
  }

  const existingCaseIds = new Set(Object.keys(game.cases))
  const currentCases = game.cases
  const caseSnapshots = report.caseSnapshots ?? {}
  const weekScore = calcWeekScore(report)
  const trendSummary = getRunTrendSummary(game, [report])
  const noteCategoryOptions = getAvailableReportNoteCategories(report.notes)
  const filteredNotes = filterReportNotesByCategory(report.notes, selectedNoteCategory)
  const weekNavigation = buildReportWeekNavigation(game.reports, report.week)
  const reportBackTarget = resolveOperationsBackTarget(locationSearch, APP_ROUTES.report)
  const certainty = buildOperationalCertaintyView(game)

  const knowledgePreview = buildReportKnowledgePreview(
    buildReportKnowledgeView(game.knowledge, report.caseSnapshots),
    knowledgeAudience
  )

  return (
    <section className="space-y-4">
      {reportBackTarget.label ? (
        <Link to={reportBackTarget.href} className="btn btn-sm btn-ghost w-fit">
          {reportBackTarget.label}
        </Link>
      ) : null}
      <article
        ref={dossier}
        id={REPORT_DOSSIER_FOCUS_ID}
        tabIndex={-1}
        className="panel panel-primary space-y-4 focus-ring"
        role="region"
        aria-label="Weekly report dossier"
        aria-describedby={weekLabelId}
      >
        <section
          aria-labelledby={audienceId + '-heading'}
          className="rounded border border-white/10 bg-white/5 p-3 text-sm"
        >
          <h2 id={audienceId + '-heading'} className="font-semibold">
            {REPORT_KNOWLEDGE_PREVIEW_TEXT.heading}
          </h2>
          <p id={audienceId + '-help'} className="mt-1 text-sm text-[var(--color-text-soft)]">
            {REPORT_KNOWLEDGE_PREVIEW_TEXT.description}
          </p>
          <fieldset aria-describedby={audienceId + '-help'} className="mt-3">
            <legend className="text-sm font-medium">{REPORT_KNOWLEDGE_PREVIEW_TEXT.legend}</legend>
            <div className="flex flex-wrap gap-x-4">
              {(['public', 'internal'] as const).map((audience) => (
                <label
                  key={audience}
                  htmlFor={audienceId + '-' + audience}
                  className="inline-flex min-h-12 cursor-pointer items-center gap-2"
                >
                  <input
                    id={audienceId + '-' + audience}
                    name={audienceId}
                    type="radio"
                    value={audience}
                    checked={knowledgeAudience === audience}
                    onChange={() => setKnowledgeAudience(audience)}
                    className="accent-[var(--color-accent)]"
                  />
                  {REPORT_KNOWLEDGE_PREVIEW_TEXT[audience]}
                </label>
              ))}
            </div>
          </fieldset>
          {knowledgePreview.groups.length === 0 ? (
            <p className="mt-2">{REPORT_KNOWLEDGE_PREVIEW_TEXT.empty}</p>
          ) : (
            <ul className="mt-2 space-y-3 break-words">
              {knowledgePreview.groups.map((group) => (
                <li key={group.teamId}>
                  <p className="font-semibold">
                    {REPORT_KNOWLEDGE_PREVIEW_TEXT.team} {group.teamId}
                  </p>
                  <ul className="mt-1 space-y-2">
                    {group.rows.map((row) => (
                      <li key={row.subjectId}>
                        <p>
                          {REPORT_KNOWLEDGE_PREVIEW_TEXT.subject} {row.subjectId}: {row.explanation}
                        </p>
                        <p className="text-[var(--color-text-soft)]">
                          {REPORT_KNOWLEDGE_PREVIEW_TEXT.tier}: {row.tier}
                        </p>
                        {row.annotations.map((annotation) => (
                          <p key={annotation} className="text-[var(--color-text-soft)]">
                            {annotation}
                          </p>
                        ))}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-2">
            <p id={weekLabelId} className="text-sm font-medium">
              {REPORT_LABELS.week} {report.week}
            </p>
            {weekNavigation.previousWeek !== undefined || weekNavigation.nextWeek !== undefined ? (
              <nav
                className="flex flex-wrap items-center gap-3 text-sm"
                aria-label="Weekly report navigation"
              >
                {weekNavigation.previousWeek !== undefined ? (
                  <Link
                    to={buildDrillDownHrefWithFeedContext(
                      APP_ROUTES.reportDetail(weekNavigation.previousWeek),
                      locationSearch
                    )}
                    state={REPORT_WEEK_NAVIGATION}
                    className="opacity-70 hover:underline"
                  >
                    {REPORT_UI_TEXT.previousWeekLink} ({weekNavigation.previousWeek})
                  </Link>
                ) : null}
                {weekNavigation.nextWeek !== undefined ? (
                  <Link
                    to={buildDrillDownHrefWithFeedContext(
                      APP_ROUTES.reportDetail(weekNavigation.nextWeek),
                      locationSearch
                    )}
                    state={REPORT_WEEK_NAVIGATION}
                    className="opacity-70 hover:underline"
                  >
                    {REPORT_UI_TEXT.nextWeekLink} ({weekNavigation.nextWeek})
                  </Link>
                ) : null}
              </nav>
            ) : null}
          </div>
          <p
            className={`text-sm font-semibold ${weekScore >= 0 ? 'text-green-400' : 'text-red-400'}`}
          >
            {weekScore >= 0 ? '+' : ''}
            {weekScore} {REPORT_LABELS.points}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 text-sm opacity-70 sm:grid-cols-4">
          <span className="font-bold text-cyan-200">
            {REPORT_LABELS.new}: {report.newCases.length}
          </span>
          <span className="font-bold text-amber-200">
            {REPORT_LABELS.progressed}: {report.progressedCases.length}
          </span>
          <span className="font-bold text-rose-200">
            {REPORT_LABELS.partial}: {report.partialCases.length}
          </span>
          <span className="font-bold text-emerald-200">
            {REPORT_LABELS.resolved}: {report.resolvedCases.length}
          </span>
          <span>
            {REPORT_LABELS.failed}: {report.failedCases.length}
          </span>
          <span>
            {REPORT_LABELS.spawned}: {report.spawnedCases.length}
          </span>
          <span>
            {REPORT_LABELS.unresolved}: {report.unresolvedTriggers.length}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 text-sm opacity-60 sm:grid-cols-4">
          <span>
            {REPORT_LABELS.avgFatigue}: {report.avgFatigue}
          </span>
          <span>
            {REPORT_LABELS.maxStage}: {report.maxStage}
          </span>
          <span>
            {REPORT_LABELS.rngBefore}: {report.rngStateBefore}
          </span>
          <span>
            {REPORT_LABELS.rngAfter}: {report.rngStateAfter}
          </span>
          <span>
            Directive:{' '}
            {(report.notes.find((n) => n.type === 'directive.applied')?.metadata?.directiveLabel as
              string | null | undefined) ?? 'None'}
          </span>
        </div>
      </article>

      <article
        className="panel panel-support space-y-3"
        role="region"
        aria-label="Operational certainty summary"
      >
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-wide opacity-50">Operational certainty</p>
          <p className="text-sm opacity-70">{certainty.summary}</p>
        </div>

        <div className="space-y-1">
          <p className="text-xs uppercase tracking-wide opacity-50">Map facts</p>
          <div className="flex flex-wrap gap-2 text-xs">
            {certainty.mapBuckets.map((bucket) => (
              <span
                key={bucket.id}
                className={`rounded-full border px-2 py-0.5 ${getCertaintyChipClassName(bucket.level)}`}
              >
                {bucket.label}: {bucket.count} · {bucket.reasonLabel}
              </span>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <p className="text-xs uppercase tracking-wide opacity-50">Registry facts</p>
          <div className="flex flex-wrap gap-2 text-xs">
            {certainty.registryBuckets.map((bucket) => (
              <span
                key={bucket.id}
                className={`rounded-full border px-2 py-0.5 ${getCertaintyChipClassName(bucket.level)}`}
              >
                {bucket.label}: {bucket.count} · {bucket.reasonLabel}
              </span>
            ))}
          </div>
        </div>
      </article>

      <div className="detail-layout" role="region" aria-label="Report analysis layout">
        <div className="detail-main">
          <article
            className="panel panel-support space-y-2"
            role="region"
            aria-label="Weekly notes"
          >
            <div className="space-y-2" title={TOOLTIPS['report.notes']}>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <p className="text-xs uppercase tracking-wide opacity-50">
                  {REPORT_UI_TEXT.notesHeader}
                </p>
                <div className="space-y-1">
                  <label
                    htmlFor="report-note-category"
                    className="text-xs font-semibold uppercase tracking-[0.24em] opacity-50"
                  >
                    {REPORT_UI_TEXT.noteCategoryLabel}
                  </label>
                  <select
                    id="report-note-category"
                    className="form-select"
                    value={selectedNoteCategory}
                    onChange={(event) =>
                      setSelectedNoteCategory(event.target.value as ReportNoteCategory | 'all')
                    }
                  >
                    <option value="all">{REPORT_UI_TEXT.allNoteCategories}</option>
                    {noteCategoryOptions.map((category) => (
                      <option key={category} value={category}>
                        {REPORT_NOTE_CATEGORY_LABELS[category]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {filteredNotes.length > 0 ? (
                <ul className="space-y-1 text-sm opacity-60">
                  {filteredNotes.map((note) => (
                    <li key={note.id}>{note.content}</li>
                  ))}
                </ul>
              ) : report.notes.length > 0 ? (
                <p className="text-sm opacity-50">No notes match the selected category.</p>
              ) : (
                <p className="text-sm opacity-50">{REPORT_UI_TEXT.noNotesWeek}</p>
              )}
            </div>
          </article>

          <article className="panel panel-support space-y-2" role="region" aria-label="Trend brief">
            <TrendSummaryPanel
              title={`Week ${report.week} trend brief`}
              subtitle="This section uses only the current week's report slice and live state."
              summary={trendSummary}
            />
          </article>

          <article
            className="panel panel-support space-y-4"
            role="region"
            aria-label="Case outcomes"
          >
            <p className="text-sm text-text-soft">
              Cases are grouped by the outcomes recorded that week.{' '}
              <Link
                to={APP_ROUTES.cases}
                state={LATEST_REPORT_CASE_NAVIGATION}
                className="focus-ring underline"
              >
                Check current cases
              </Link>
              .
            </p>
            <ReportCaseGroup
              title={REPORT_UI_TEXT.newCasesHeader}
              emptyLabel={REPORT_UI_TEXT.noNewCases}
              caseIds={report.newCases}
              existingCaseIds={existingCaseIds}
              currentCases={currentCases}
              snapshots={caseSnapshots}
            />
            <ReportCaseGroup
              title={REPORT_UI_TEXT.progressedCasesHeader}
              emptyLabel={REPORT_UI_TEXT.noProgressedCases}
              caseIds={report.progressedCases}
              existingCaseIds={existingCaseIds}
              currentCases={currentCases}
              snapshots={caseSnapshots}
            />
            <ReportCaseGroup
              title={REPORT_UI_TEXT.partialCasesHeader}
              emptyLabel={REPORT_UI_TEXT.noPartialCases}
              caseIds={report.partialCases}
              existingCaseIds={existingCaseIds}
              currentCases={currentCases}
              snapshots={caseSnapshots}
            />
            <ReportCaseGroup
              title={REPORT_UI_TEXT.resolvedCasesHeader}
              emptyLabel={REPORT_UI_TEXT.noResolvedCases}
              caseIds={report.resolvedCases}
              existingCaseIds={existingCaseIds}
              currentCases={currentCases}
              snapshots={caseSnapshots}
            />
            <ReportCaseGroup
              title={REPORT_UI_TEXT.failedCasesHeader}
              emptyLabel={REPORT_UI_TEXT.noFailedCases}
              caseIds={report.failedCases}
              existingCaseIds={existingCaseIds}
              currentCases={currentCases}
              snapshots={caseSnapshots}
            />
            <ReportCaseGroup
              title={REPORT_UI_TEXT.unresolvedCasesHeader}
              emptyLabel={REPORT_UI_TEXT.noUnresolvedCases}
              caseIds={report.unresolvedTriggers}
              existingCaseIds={existingCaseIds}
              currentCases={currentCases}
              snapshots={caseSnapshots}
            />
            <ReportCaseGroup
              title={REPORT_UI_TEXT.spawnedCasesHeader}
              emptyLabel={REPORT_UI_TEXT.noSpawnedCases}
              caseIds={report.spawnedCases}
              existingCaseIds={existingCaseIds}
              currentCases={currentCases}
              snapshots={caseSnapshots}
            />
          </article>
        </div>

        <aside className="detail-side" aria-label="Team status summary">
          <article className="panel panel-primary space-y-2" role="region" aria-label="Team status">
            <p className="text-xs uppercase tracking-wide opacity-50">
              {REPORT_UI_TEXT.teamStatusHeader}
            </p>
            <ReportTeamStatusList
              teamStatus={report.teamStatus}
              emptyLabel={REPORT_UI_TEXT.noTeamStatus}
              existingCaseIds={existingCaseIds}
              currentCases={currentCases}
              snapshots={caseSnapshots}
            />
          </article>
        </aside>
      </div>
    </section>
  )
}

function getCertaintyChipClassName(level: 'confirmed' | 'suspected' | 'inferred' | 'contradicted') {
  if (level === 'contradicted') {
    return 'border-red-400/30 bg-red-500/10 text-red-200'
  }
  if (level === 'suspected' || level === 'inferred') {
    return 'border-amber-400/30 bg-amber-500/10 text-amber-200'
  }
  return 'border-cyan-400/30 bg-cyan-500/10 text-cyan-100'
}
