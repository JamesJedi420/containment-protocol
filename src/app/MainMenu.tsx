import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import Logo from '../components/Logo'
import { SettingsAccess } from '../components/layout/SettingsAccess'
import { useFocusedControls, useInputConsumer } from './inputRuntime'
import {
  APP_ROUTES,
  MAIN_MENU_CONTINUE_ID,
  MAIN_MENU_CONTINUE_NAVIGATION,
  MAIN_MENU_HEADING_ID,
} from './routes'
import { useGameStore } from './store/gameStore'

function matchesSnapshot(current: unknown, saved: unknown): boolean {
  if (current === saved) return true
  if (Array.isArray(current)) {
    return (
      Array.isArray(saved) &&
      current.length === saved.length &&
      current.every((entry, index) => matchesSnapshot(entry, saved[index]))
    )
  }
  if (
    current === null ||
    saved === null ||
    typeof current !== 'object' ||
    typeof saved !== 'object' ||
    Array.isArray(saved)
  ) {
    return false
  }

  const entries = Object.entries(current)
  const stored = saved as Record<string, unknown>
  return (
    entries.length === Object.keys(stored).length &&
    entries.every(
      ([key, value]) => Object.hasOwn(stored, key) && matchesSnapshot(value, stored[key])
    )
  )
}

function getContinueStatus(): 'unavailable' | 'ready' | 'unconfirmed' {
  const { persist } = useGameStore
  if (!persist.hasHydrated()) return 'unavailable'

  const { name, storage, partialize, version } = persist.getOptions()
  if (!name || !storage || !partialize || version === undefined) return 'unavailable'

  try {
    const saved = storage.getItem(name)
    if (!saved || !('state' in saved) || saved.version !== version) return 'unavailable'
    // Resume the already-loaded campaign only when the existing persistence projection
    // confirms it. Rehydration can also return a fresh fallback and can write migrations.
    return matchesSnapshot(partialize(useGameStore.getState()), saved.state)
      ? 'ready'
      : 'unconfirmed'
  } catch {
    return 'unavailable'
  }
}

export function MainMenu() {
  const navigate = useNavigate()
  const { key } = useLocation()
  const heading = useRef<HTMLHeadingElement>(null)
  const actions = useRef<HTMLDivElement>(null)
  const credits = useRef<HTMLDialogElement>(null)
  const exit = useRef<HTMLDialogElement>(null)
  const creditsTitleId = useId()
  const creditsDescriptionId = useId()
  const exitTitleId = useId()
  const exitDescriptionId = useId()
  const continueStatusId = useId()
  const [continueStatus, setContinueStatus] = useState(getContinueStatus)
  const activationRejected = useRef(false)

  useLayoutEffect(() => {
    if (activationRejected.current) heading.current?.focus()
  }, [continueStatus])

  useEffect(() => {
    if (continueStatus === 'ready') return

    function refreshContinueStatus() {
      // A newer write may have superseded the notification.
      const current = getContinueStatus()
      // Keep the activation failure visible on subscription unless a matching save returned.
      if (!activationRejected.current || current === 'ready') setContinueStatus(current)
    }

    function onStorage(event: StorageEvent) {
      // Clearing localStorage sends one notification with a null key.
      if (
        (event.key === null || event.key === useGameStore.persist.getOptions().name) &&
        event.storageArea === localStorage
      ) {
        refreshContinueStatus()
      }
    }

    window.addEventListener('storage', onStorage)
    // A change between the initial read and subscription won't send another event.
    refreshContinueStatus()
    activationRejected.current = false
    return () => window.removeEventListener('storage', onStorage)
  }, [continueStatus])

  useFocusedControls(() => {
    if (!heading.current || !actions.current) return []
    return [
      heading.current,
      ...actions.current.querySelectorAll<HTMLButtonElement>(':scope > button:enabled'),
    ]
  })

  useInputConsumer({
    id: 'modal.dismiss',
    context: 'modal',
    available: () => !!credits.current?.open && credits.current.contains(document.activeElement),
    execute: () => credits.current?.close(),
  })
  useInputConsumer({
    id: 'modal.dismiss',
    context: 'modal',
    available: () => !!exit.current?.open && exit.current.contains(document.activeElement),
    execute: () => exit.current?.close(),
  })

  function continueCampaign() {
    if (getContinueStatus() !== 'ready') {
      activationRejected.current = true
      setContinueStatus('unconfirmed')
      return
    }

    void navigate(APP_ROUTES.operationsDesk, {
      state: { intent: MAIN_MENU_CONTINUE_NAVIGATION, originKey: key },
    })
  }

  return (
    <section className="panel panel-primary mx-auto mt-12 max-w-xl space-y-6 p-8">
      <header className="flex items-center gap-4">
        <Logo size={48} className="shrink-0" />
        <div>
          <p className="text-sm text-text-soft">Containment Protocol</p>
          <h1
            id={MAIN_MENU_HEADING_ID}
            ref={heading}
            tabIndex={-1}
            aria-describedby={continueStatus === 'ready' ? undefined : continueStatusId}
            className="text-3xl font-semibold"
          >
            Main Menu
          </h1>
        </div>
      </header>

      <div ref={actions} className="flex flex-wrap items-center gap-3">
        <button
          id={MAIN_MENU_CONTINUE_ID}
          type="button"
          className="btn btn-primary btn-control min-h-11"
          disabled={continueStatus !== 'ready'}
          aria-describedby={continueStatus === 'ready' ? undefined : continueStatusId}
          onClick={continueCampaign}
        >
          Continue
        </button>
        <SettingsAccess />
        <button
          type="button"
          className="btn btn-ghost btn-control settings-control"
          aria-haspopup="dialog"
          onClick={(event) => {
            event.currentTarget.focus()
            credits.current?.showModal()
          }}
        >
          Credits
        </button>
        <dialog
          ref={credits}
          aria-labelledby={creditsTitleId}
          aria-describedby={creditsDescriptionId}
          className="main-menu-dialog space-y-4"
        >
          <h2 id={creditsTitleId} className="text-xl font-semibold">
            Credits
          </h2>
          <p>Containment Protocol</p>
          <p id={creditsDescriptionId}>Copyright © 2026 JamesJedi420. All rights reserved.</p>
          <form method="dialog">
            <button type="submit" className="btn btn-control settings-control" autoFocus>
              Close credits
            </button>
          </form>
        </dialog>
        <button
          type="button"
          className="btn btn-ghost settings-control"
          aria-haspopup="dialog"
          onClick={(event) => {
            event.currentTarget.focus()
            exit.current?.showModal()
          }}
        >
          Exit
        </button>
        <dialog
          ref={exit}
          aria-labelledby={exitTitleId}
          aria-describedby={exitDescriptionId}
          className="main-menu-dialog space-y-4"
        >
          <h2 id={exitTitleId} className="text-xl font-semibold">
            Exit game
          </h2>
          <p id={exitDescriptionId}>To exit the game, close this browser tab.</p>
          <form method="dialog">
            <button type="submit" className="btn settings-control" autoFocus>
              Stay in game
            </button>
          </form>
        </dialog>
      </div>

      <p id={continueStatusId} role="status" className="block text-sm text-text-soft empty:m-0">
        {continueStatus === 'unavailable' && 'No campaign is ready to continue.'}
        {continueStatus === 'unconfirmed' && 'A saved campaign could not be confirmed.'}
      </p>
    </section>
  )
}
