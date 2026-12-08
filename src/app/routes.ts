const RECRUITMENT_PATH = '/recruitment'
export const MAIN_MENU_HEADING_ID = 'main-menu-heading'
export const MAIN_MENU_CONTINUE_ID = 'main-menu-continue'
export const MAIN_MENU_CONTINUE_NAVIGATION = 'main-menu-continue-navigation'
export const MAIN_MENU_OPENER_NAVIGATION = 'main-menu-opener-navigation'
export const RECRUITMENT_CANDIDATE_PARAM = 'candidate'
export const FIRST_DOSSIER_CASE_NAVIGATION = 'first-dossier-case'
export const FIRST_DOSSIER_CASE_OPENER_ID = 'first-dossier-case-opener'
export const FIRST_DOSSIER_INTEL_NAVIGATION = 'first-dossier-intel'
export const FIRST_DOSSIER_INTEL_OPENER_ID = 'first-dossier-intel-opener'
export const LATEST_REPORT_ARCHIVE_NAVIGATION = 'latest-report-archive'
export const LATEST_REPORT_ARCHIVE_OPENER_ID = 'latest-report-archive-opener'
export const RECENT_REPORTS_ARCHIVE_NAVIGATION = 'recent-reports-archive'
export const RECENT_REPORTS_ARCHIVE_OPENER_ID = 'recent-reports-archive-opener'
export const REPORT_ARCHIVE_DOSSIER_NAVIGATION = 'report-archive-dossier'
export const REPORT_ARCHIVE_FOCUS_ID = 'weekly-report-archive-content'
export const REPORT_DOSSIER_FOCUS_ID = 'weekly-report-dossier-content'
export const SHELL_REPORT_ARCHIVE_NAVIGATION = 'shell-report-archive'
export const SHELL_REPORT_ARCHIVE_OPENER_ID = 'shell-report-archive-opener'
export const SHELL_REPORT_DOSSIER_NAVIGATION = 'shell-report-dossier'
export const SHELL_WEEK_CLOSE_REPORT_OPENER_ID = 'shell-week-close-report-opener'
export const LATEST_REPORT_CASE_NAVIGATION = 'latest-report-case'
export const LATEST_REPORT_CHEMISTRY_NAVIGATION = 'latest-report-chemistry'
export const LATEST_REPORT_DOSSIER_NAVIGATION = 'latest-report-dossier'
export const LATEST_REPORT_DOSSIER_OPENER_ID = 'latest-report-dossier-opener'
export const LATEST_REPORT_COACHING_NAVIGATION = 'latest-report-coaching'
export const LATEST_REPORT_HIRE_NAVIGATION = 'latest-report-hire'
export const LATEST_REPORT_INJURY_NAVIGATION = 'latest-report-injury'
export const LATEST_REPORT_PROCUREMENT_NAVIGATION = 'latest-report-procurement'
export const LATEST_REPORT_RECRUITMENT_NAVIGATION = 'latest-report-recruitment'
export const LATEST_REPORT_TEAM_ROSTER_NAVIGATION = 'latest-report-team-roster'
export const LATEST_REPORT_TRAINING_NAVIGATION = 'latest-report-training'

export function getFirstDossierIntelOrigin(state: unknown): string | undefined {
  return getNavigationOrigin(state, FIRST_DOSSIER_INTEL_NAVIGATION)
}

export function getMainMenuContinueOrigin(state: unknown): string | undefined {
  return getNavigationOrigin(state, MAIN_MENU_CONTINUE_NAVIGATION)
}

export function getMainMenuOpenerOrigin(state: unknown): string | undefined {
  return getNavigationOrigin(state, MAIN_MENU_OPENER_NAVIGATION)
}

export function getLatestReportDossierOrigin(state: unknown): string | undefined {
  return getNavigationOrigin(state, LATEST_REPORT_DOSSIER_NAVIGATION)
}

export function getShellReportDossierOpener(state: unknown) {
  const originKey = getNavigationOrigin(state, SHELL_REPORT_DOSSIER_NAVIGATION)
  if (originKey === undefined) return undefined

  const fromWeekClose =
    state &&
    typeof state === 'object' &&
    'openerId' in state &&
    state.openerId === SHELL_WEEK_CLOSE_REPORT_OPENER_ID
  return {
    originKey,
    id: fromWeekClose ? SHELL_WEEK_CLOSE_REPORT_OPENER_ID : SHELL_REPORT_ARCHIVE_OPENER_ID,
  }
}

export function getReportArchiveOpener(state: unknown) {
  const latest = getNavigationOrigin(state, LATEST_REPORT_ARCHIVE_NAVIGATION)
  if (latest !== undefined) {
    return { originKey: latest, id: LATEST_REPORT_ARCHIVE_OPENER_ID }
  }
  const recent = getNavigationOrigin(state, RECENT_REPORTS_ARCHIVE_NAVIGATION)
  if (recent !== undefined) {
    return { originKey: recent, id: RECENT_REPORTS_ARCHIVE_OPENER_ID }
  }
  const shell = getNavigationOrigin(state, SHELL_REPORT_ARCHIVE_NAVIGATION)
  if (shell !== undefined) {
    return { originKey: shell, id: SHELL_REPORT_ARCHIVE_OPENER_ID }
  }
}

export function getReportArchiveDossierOrigin(state: unknown): string | undefined {
  return getNavigationOrigin(state, REPORT_ARCHIVE_DOSSIER_NAVIGATION)
}

export function getFirstDossierCaseNavigation(state: unknown) {
  const originKey = getNavigationOrigin(state, FIRST_DOSSIER_CASE_NAVIGATION)
  if (
    originKey !== undefined &&
    state &&
    typeof state === 'object' &&
    'casePath' in state &&
    typeof state.casePath === 'string' &&
    state.casePath.startsWith(`${APP_ROUTES.cases}?`)
  ) {
    return { originKey, casePath: state.casePath }
  }
}

function getNavigationOrigin(state: unknown, intent: string): string | undefined {
  if (
    state &&
    typeof state === 'object' &&
    'intent' in state &&
    state.intent === intent &&
    'originKey' in state &&
    typeof state.originKey === 'string'
  ) {
    return state.originKey
  }
}

export const APP_ROUTES = {
  mainMenu: '/main-menu',
  operationsDesk: '/',
  dashboard: '/',
  help: '/help',
  agents: '/agents',
  cards: '/cards',
  agentDetail: (agentId: string) => `/agents/${encodeURIComponent(agentId)}`,
  recruitment: RECRUITMENT_PATH,
  recruitmentCandidate: (candidateId: string) =>
    `${RECRUITMENT_PATH}?${new URLSearchParams({ [RECRUITMENT_CANDIDATE_PARAM]: candidateId })}`,
  registry: '/registry',
  registryDetail: (agentId: string) => `/registry/${encodeURIComponent(agentId)}`,
  contracts: '/contracts',
  cases: '/cases',
  caseDetail: (caseId: string) => `/cases/${encodeURIComponent(caseId)}`,
  teams: '/teams',
  teamDetail: (teamId: string) => `/teams/${encodeURIComponent(teamId)}`,
  trainingDivision: '/training-division',
  equipment: '/equipment',
  fabrication: '/fabrication',
  containmentSite: '/containment-site',
  marketsSuppliers: '/markets-suppliers',
  factions: '/factions',
  rankings: '/rankings',
  agency: '/agency',
  report: '/report',
  reportDetail: (week: number | string) => `/report/${week}`,
  intel: '/intel',
  intelDetail: (templateId: string) => `/intel/${encodeURIComponent(templateId)}`,
  patternSourceSeries: '/pattern-source-series',
  publishQueue: '/publish-queue',
  departmentWorkshop: '/department-workshop',
  departmentWorkshopActivate: '/department-workshop/activate',
  modifiableDataPacks: '/modifiable-data-packs',
  selfCensoringInformation: '/self-censoring-information',
  publicDisclosureState: '/public-disclosure-state',
  publicDisclosureCampaign: '/campaign/public-disclosure',
  truthLayerRecords: '/truth-layer-records',
  coverStoryRecords: '/cover-story-records',
  massAnomalousPopulationEmergence: '/mass-anomalous-population-emergence',
  visualTriggerHazard: '/visual-trigger-hazard',
  hazardousContentPropagation: '/hazardous-content-propagation',
  propagationGraph: '/propagation-graph',
  participatoryChannels: '/participatory-channels',
  entityWelfareReclassification: '/entity-welfare-reclassification',
  affiliationPersonStatus: '/affiliation-person-status',
  containedPersonTherapeuticCare: '/contained-person-therapeutic-care',
  coerciveContainedPersonProtocol: '/coercive-contained-person-protocol',
  psychologicalResilience: '/psychological-resilience',
  cognitiveHazardExposure: '/cognitive-hazard-exposure',
  surveillanceInterventionTuning: '/surveillance-intervention-tuning',
  namingHazardDescriptor: '/naming-hazard-descriptor',
  containedPersonIntegratedHealthBundle: '/contained-person-integrated-health-bundle',
  welfareDebtAccounting: '/welfare-debt-accounting',
  ruleDocumentCompliance: '/rule-document-compliance',
  recurrentCatastropheAmelioration: '/recurrent-catastrophe-amelioration',
  postIncidentReview: '/post-incident-review',
  postIncidentReviewRecommendations: '/post-incident-review-recommendations',
  postIncidentReviewRecommendationActions: '/post-incident-review-recommendation-actions',
} as const

export const APP_ROUTE_PATTERNS = {
  agentDetail: '/agents/:agentId',
  registryDetail: '/registry/:agentId',
  caseDetail: '/cases/:caseId',
  teamDetail: '/teams/:teamId',
  reportDetail: '/report/:week',
  intelDetail: '/intel/:templateId',
} as const
