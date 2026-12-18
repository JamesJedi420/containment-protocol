import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  type ComponentType,
  type MouseEvent,
} from 'react'
import {
  Link,
  NavLink,
  Outlet,
  useHref,
  useLocation,
  useMatch,
  useNavigationType,
} from 'react-router'
import Logo from '../components/Logo'
import {
  IconAgency,
  IconBack,
  IconCases,
  IconCards,
  IconContainment,
  IconDashboard,
  IconEquipment,
  IconFabrication,
  IconFactions,
  IconIntel,
  IconMarkets,
  IconRankings,
  IconRecruitment,
  IconRegistry,
  IconReports,
  IconTeams,
  IconTraining,
} from '../components/shellIcons'
import { ShellStatusBar } from '../components/layout/ShellStatusBar'
import { DASHBOARD_HEADLINE, GAME_OVER_REASONS, SHELL_UI_TEXT } from '../data/copy'
import { useGameStore } from './store/gameStore'
import {
  APP_ROUTE_PATTERNS,
  APP_ROUTES,
  FIRST_DOSSIER_CASE_OPENER_ID,
  FIRST_DOSSIER_INTEL_OPENER_ID,
  getFirstDossierCaseNavigation,
  getFirstDossierIntelOrigin,
  getLatestReportDossierOrigin,
  getMainMenuContinueOrigin,
  getMainMenuOpenerOrigin,
  getReportArchiveDossierOrigin,
  getReportArchiveOpener,
  getShellReportDossierOpener,
  LATEST_REPORT_DOSSIER_OPENER_ID,
  MAIN_MENU_CONTINUE_ID,
  MAIN_MENU_HEADING_ID,
  MAIN_MENU_OPENER_NAVIGATION,
  SHELL_REPORT_ARCHIVE_OPENER_ID,
} from './routes'
import { getShellMeta } from './shellView'
import { NavigationHistoryControls } from './NavigationHistoryControls'
import { installInputRuntime, startInputCapture } from './inputRuntime'
import {
  FUTURE_EXPANSION_APP_SYSTEMS,
  PRIMARY_APP_SYSTEMS,
  SECONDARY_MVP_APP_SYSTEMS,
  type AppSystemId,
} from './systemRegistry'

// The overlay is a development-only surface. Gating the dynamic import on PROD keeps its
// projection graph out of the production entry while MODE === 'test' still loads it.
const DeveloperOverlay: ComponentType = import.meta.env.PROD
  ? () => null
  : lazy(() =>
      import('../features/developer/DeveloperOverlay').then((module) => ({
        default: module.DeveloperOverlay,
      }))
    )

const SYSTEM_ICONS: Record<AppSystemId, typeof IconDashboard> = {
  operationsDesk: IconDashboard,
  cases: IconCases,
  cards: IconCards,
  agents: IconRegistry,
  recruitment: IconRecruitment,
  registry: IconRegistry,
  teams: IconTeams,
  trainingDivision: IconTraining,
  equipment: IconEquipment,
  fabrication: IconFabrication,
  containmentSite: IconContainment,
  marketsSuppliers: IconMarkets,
  factions: IconFactions,
  rankings: IconRankings,
  agency: IconAgency,
  report: IconReports,
  intel: IconIntel,
}

function handleSkipToMain(event: MouseEvent<HTMLAnchorElement>) {
  event.preventDefault()
  const { hash, ownerDocument } = event.currentTarget
  ownerDocument.getElementById(hash.slice(1))?.focus()
}

export default function AppShell() {
  useEffect(installInputRuntime, [])
  const { key, pathname, search, state } = useLocation()
  const navigationType = useNavigationType()
  const showingMainMenu = useMatch(APP_ROUTES.mainMenu) !== null
  const dossierOrigin = getFirstDossierIntelOrigin(state)
  const previousDossierOrigin = useRef(dossierOrigin)
  const caseNavigation =
    pathname === APP_ROUTES.cases ? getFirstDossierCaseNavigation(state) : undefined
  const caseOrigin = caseNavigation?.originKey
  const href = useHref(caseNavigation?.casePath ?? APP_ROUTES.cases)
  const previousCaseEntry = useRef({ origin: caseOrigin, href })
  const isReportArchive = useMatch(APP_ROUTES.report) !== null
  const reportArchiveOpener = isReportArchive ? getReportArchiveOpener(state) : undefined
  const isReportDossier = useMatch(APP_ROUTE_PATTERNS.reportDetail) !== null
  const canOpenMainMenu =
    pathname === APP_ROUTES.operationsDesk || isReportArchive || isReportDossier
  const shellDossierOpener = isReportDossier ? getShellReportDossierOpener(state) : undefined
  const reportOpenerId = shellDossierOpener?.id ?? reportArchiveOpener?.id
  const reportOpenedFromShell =
    shellDossierOpener !== undefined || reportArchiveOpener?.id === SHELL_REPORT_ARCHIVE_OPENER_ID
  const archiveDossierOrigin = isReportDossier ? getReportArchiveDossierOrigin(state) : undefined
  const reportOrigin =
    reportArchiveOpener?.originKey ??
    shellDossierOpener?.originKey ??
    archiveDossierOrigin ??
    (isReportDossier ? getLatestReportDossierOrigin(state) : undefined)
  const reportReturnPath =
    archiveDossierOrigin === undefined ? APP_ROUTES.operationsDesk : APP_ROUTES.report
  const reportOpenerSelector =
    archiveDossierOrigin !== undefined
      ? 'a[data-report-archive-week-link]'
      : `#${reportOpenerId ?? LATEST_REPORT_DOSSIER_OPENER_ID}`
  const reportHref = useHref(pathname)
  const previousReportEntry = useRef({
    origin: reportOrigin,
    href: reportHref,
    returnPath: reportReturnPath,
    openerSelector: reportOpenerSelector,
    fromShell: reportOpenedFromShell,
  })
  const continueOrigin = getMainMenuContinueOrigin(state)
  const menuOpenerOrigin = getMainMenuOpenerOrigin(state)
  const previousScreen = useRef<{
    pathname: string
    showingMainMenu: boolean
    continueOrigin: string | undefined
    menuOpenerOrigin: string | undefined
  } | null>(null)
  const mainMenuLink = useRef<HTMLAnchorElement>(null)
  const shellControls = useRef<HTMLDivElement>(null)
  const main = useRef<HTMLElement>(null)
  const { game, gameReplacementRevision } = useGameStore()
  const meta = getShellMeta(pathname, search, game)

  useLayoutEffect(() => {
    const origin = previousDossierOrigin.current
    previousDossierOrigin.current = dossierOrigin
    if (navigationType === 'POP' && pathname === APP_ROUTES.cases && key === origin) {
      // The history controls already focused main. Restore the opener when it still exists.
      main.current?.querySelector<HTMLAnchorElement>(`#${FIRST_DOSSIER_INTEL_OPENER_ID}`)?.focus()
    }
  }, [dossierOrigin, key, navigationType, pathname])

  useLayoutEffect(() => {
    const previous = previousCaseEntry.current
    previousCaseEntry.current = { origin: caseOrigin, href }
    if (
      navigationType === 'POP' &&
      pathname === APP_ROUTES.operationsDesk &&
      key === previous.origin
    ) {
      const opener = main.current?.querySelector<HTMLAnchorElement>(
        `#${FIRST_DOSSIER_CASE_OPENER_ID}`
      )
      if (opener?.getAttribute('href') === previous.href) opener.focus()
    }
  }, [caseOrigin, href, key, navigationType, pathname])

  useLayoutEffect(() => {
    const previous = previousReportEntry.current
    previousReportEntry.current = {
      origin: reportOrigin,
      href: reportHref,
      returnPath: reportReturnPath,
      openerSelector: reportOpenerSelector,
      fromShell: reportOpenedFromShell,
    }
    if (navigationType !== 'POP' || key !== previous.origin) return

    if (previous.fromShell ? showingMainMenu : pathname !== previous.returnPath) return
    const root = previous.fromShell ? shellControls.current : main.current
    const openers = root?.querySelectorAll<HTMLAnchorElement>(previous.openerSelector)
    if (!openers) return
    const opener = Array.from(openers).find((link) => link.getAttribute('href') === previous.href)
    opener?.focus()
  }, [
    key,
    navigationType,
    pathname,
    reportHref,
    reportOpenedFromShell,
    reportOpenerSelector,
    reportOrigin,
    reportReturnPath,
    showingMainMenu,
  ])

  useLayoutEffect(() => {
    const previous = previousScreen.current
    previousScreen.current = { pathname, showingMainMenu, continueOrigin, menuOpenerOrigin }
    if (previous?.showingMainMenu === showingMainMenu) return
    // Moving between these surfaces unmounts the previous Settings dialog.
    if (previous) startInputCapture(null)
    if (showingMainMenu) {
      const returningToContinue =
        navigationType === 'POP' &&
        previous?.pathname === APP_ROUTES.operationsDesk &&
        previous.continueOrigin === key
      const continueButton = returningToContinue
        ? main.current?.querySelector<HTMLButtonElement>(`#${MAIN_MENU_CONTINUE_ID}:enabled`)
        : null
      const target =
        continueButton ??
        main.current?.querySelector<HTMLHeadingElement>(`#${MAIN_MENU_HEADING_ID}`)
      target?.focus()
      return
    }
    if (!previous) return

    const returningToOpener =
      navigationType === 'POP' && canOpenMainMenu && previous.menuOpenerOrigin === key
    const target = returningToOpener ? (mainMenuLink.current ?? main.current) : main.current
    target?.focus()
  }, [
    canOpenMainMenu,
    continueOrigin,
    key,
    menuOpenerOrigin,
    navigationType,
    pathname,
    showingMainMenu,
  ])

  return (
    <>
      <a
        href={showingMainMenu ? `#${MAIN_MENU_HEADING_ID}` : '#main-content'}
        className="skip-link"
        onClick={handleSkipToMain}
      >
        Skip to main content
      </a>

      <div className="p-6 space-y-6">
        <div ref={shellControls} hidden={showingMainMenu} className="space-y-6">
          <ShellStatusBar showUtilities={!showingMainMenu} />

          <header className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-3">
              {meta.backTo && meta.backLabel ? (
                <Link to={meta.backTo} className="btn btn-ghost btn-sm" aria-label={meta.backLabel}>
                  <IconBack className="h-4 w-4" aria-hidden="true" />
                  {meta.backLabel}
                </Link>
              ) : null}

              <div className="flex items-center gap-3">
                <Logo size={30} className="shrink-0" />
                <div>
                  <h1 className="text-2xl font-semibold tracking-tight">{meta.title}</h1>
                  {meta.subtitle ? <p className="text-sm opacity-60">{meta.subtitle}</p> : null}
                </div>
              </div>
            </div>

            {game.gameOver ? (
              <p className="text-sm font-medium text-red-300">
                {`${DASHBOARD_HEADLINE.haltedPrefix} ${game.gameOverReason ?? GAME_OVER_REASONS.breachState}`}
              </p>
            ) : null}

            {canOpenMainMenu && (
              <Link
                ref={mainMenuLink}
                to={APP_ROUTES.mainMenu}
                state={{ intent: MAIN_MENU_OPENER_NAVIGATION, originKey: key }}
                className="btn btn-ghost min-h-11"
              >
                Main Menu
              </Link>
            )}
          </header>

          <NavigationHistoryControls key={gameReplacementRevision} active={!showingMainMenu} />

          <nav aria-label="Primary operations" className="nav-primary flex flex-wrap gap-3">
            {PRIMARY_APP_SYSTEMS.map((route) => {
              const Icon = SYSTEM_ICONS[route.id]

              return (
                <NavLink
                  key={route.to}
                  to={route.to}
                  end={route.to === APP_ROUTES.operationsDesk}
                  className={({ isActive }) => (isActive ? 'btn btn-primary' : 'btn btn-ghost')}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {route.label}
                </NavLink>
              )
            })}
          </nav>

          <div className="nav-section-secondary">
            <div className="space-y-3">
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.24em] opacity-50">
                  {SHELL_UI_TEXT.mvpSystems}
                </p>
                <nav aria-label="MVP systems" className="nav-secondary flex flex-wrap gap-2">
                  {SECONDARY_MVP_APP_SYSTEMS.map((route) => {
                    const Icon = SYSTEM_ICONS[route.id]

                    return (
                      <NavLink
                        key={route.to}
                        to={route.to}
                        end={route.to === APP_ROUTES.operationsDesk}
                        className={({ isActive }) =>
                          isActive ? 'btn btn-sm btn-primary' : 'btn btn-sm btn-ghost'
                        }
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                        {route.label}
                      </NavLink>
                    )
                  })}
                </nav>
              </div>

              <div className="space-y-2">
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] opacity-50">
                    {SHELL_UI_TEXT.futureExpansion}
                  </p>
                  <p className="text-sm opacity-60">{SHELL_UI_TEXT.futureExpansionHint}</p>
                </div>

                <nav
                  aria-label="Future expansion systems"
                  className="nav-secondary flex flex-wrap gap-2"
                >
                  {FUTURE_EXPANSION_APP_SYSTEMS.map((route) => {
                    const Icon = SYSTEM_ICONS[route.id]

                    return (
                      <NavLink
                        key={route.to}
                        to={route.to}
                        end={route.to === APP_ROUTES.operationsDesk}
                        className={({ isActive }) =>
                          isActive ? 'btn btn-sm btn-primary' : 'btn btn-sm btn-ghost'
                        }
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                        {route.label}
                      </NavLink>
                    )
                  })}
                </nav>
              </div>
            </div>
          </div>
        </div>
        <main ref={main} id="main-content" tabIndex={-1} className="space-y-6">
          <Outlet />
        </main>
        {!showingMainMenu && (
          <Suspense fallback={null}>
            <DeveloperOverlay />
          </Suspense>
        )}
      </div>
    </>
  )
}
