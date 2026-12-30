import '../test/setup'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode, useLayoutEffect } from 'react'
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router'
import { createStartingState } from '../data/startingState'
import App from './App'
import type { InputActionId } from './inputActions'
import { dispatchInputAction } from './inputRuntime'
import { APP_ROUTES, MAIN_MENU_CONTINUE_NAVIGATION } from './routes'
import { useGameStore } from './store/gameStore'

const storageKey = useGameStore.persist.getOptions().name!

function notifyStorageChange(
  newValue: string | null,
  key: string | null = storageKey,
  storageArea = localStorage
) {
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key, storageArea, newValue }))
  })
}

function renderApp(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>
  )
}

function findOperationsDesk() {
  return screen.findByRole('region', { name: 'Operations hub overview' }, { timeout: 5000 })
}

function dispatchMenuAction(action: InputActionId) {
  act(() => {
    expect(dispatchInputAction(action)).toBe(true)
  })
}

beforeEach(() => {
  useGameStore.setState({ game: createStartingState(), gameReplacementRevision: 0 })
  useGameStore.persist.clearStorage()
})

describe('local Main Menu', () => {
  it('continues a confirmed active campaign through the canonical landing', async () => {
    useGameStore.getState().setSeed(415)
    useGameStore.getState().advanceWeek()
    const { game, gameReplacementRevision } = useGameStore.getState()
    const user = userEvent.setup()
    renderApp(APP_ROUTES.mainMenu)

    expect(screen.getByRole('heading', { name: 'Main Menu' })).toHaveFocus()
    expect(screen.getByRole('heading', { name: 'Main Menu' })).not.toHaveAccessibleDescription()
    expect(screen.queryByRole('banner', { name: 'Shell status bar' })).not.toBeInTheDocument()
    await user.tab()
    const button = screen.getByRole('button', { name: 'Continue' })
    expect(button).toHaveFocus()
    expect(button).not.toHaveAccessibleDescription()
    await user.keyboard('{Enter}')

    expect(await findOperationsDesk()).toBeVisible()
    expect(screen.getByRole('main')).toHaveFocus()
    expect(useGameStore.getState().game).toMatchObject({ week: game.week, rngSeed: 415 })
    expect(useGameStore.getState().game.reports).toBe(game.reports)
    expect(useGameStore.getState().gameReplacementRevision).toBe(gameReplacementRevision)
  })

  it('moves from the heading and activates Continue through the shared input actions', async () => {
    useGameStore.getState().setSeed(415)
    useGameStore.getState().advanceWeek()
    const { game, gameReplacementRevision } = useGameStore.getState()
    renderApp(APP_ROUTES.mainMenu)

    expect(screen.getByRole('heading', { name: 'Main Menu' })).toHaveFocus()
    dispatchMenuAction('filters.next')
    expect(screen.getByRole('button', { name: 'Continue' })).toHaveFocus()
    dispatchMenuAction('filters.next')
    expect(screen.getByRole('button', { name: 'Settings' })).toHaveFocus()
    dispatchMenuAction('filters.previous')
    expect(screen.getByRole('button', { name: 'Continue' })).toHaveFocus()
    dispatchMenuAction('filters.activate')

    expect(await findOperationsDesk()).toBeVisible()
    expect(useGameStore.getState().game).toMatchObject({ week: game.week, rngSeed: game.rngSeed })
    expect(useGameStore.getState().game.reports).toBe(game.reports)
    expect(useGameStore.getState().gameReplacementRevision).toBe(gameReplacementRevision)
  })

  it('skips a disabled Continue when traversing the menu with shared input actions', () => {
    renderApp(APP_ROUTES.mainMenu)

    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()
    dispatchMenuAction('filters.next')
    expect(screen.getByRole('button', { name: 'Settings' })).toHaveFocus()
  })

  it('explains an unconfirmed save when hydration changed its persisted projection', async () => {
    useGameStore.getState().setSeed(415)
    useGameStore.getState().advanceWeek()
    const raw = localStorage.getItem(storageKey)
    await useGameStore.persist.rehydrate()
    const state = useGameStore.getState()

    renderApp(APP_ROUTES.mainMenu)

    const button = screen.getByRole('button', { name: 'Continue' })
    expect(button).toBeDisabled()
    expect(button).toHaveAccessibleDescription('A saved campaign could not be confirmed.')
    expect(screen.getByRole('status')).toHaveTextContent('A saved campaign could not be confirmed.')
    await userEvent.setup().tab()
    expect(screen.getByRole('button', { name: 'Settings' })).toHaveFocus()
    expect(useGameStore.getState()).toBe(state)
    expect(localStorage.getItem(storageKey)).toBe(raw)
  })

  it.each([
    [null, 'No campaign is ready to continue.'],
    ['malformed save', 'No campaign is ready to continue.'],
    ['{"state":{"game":{}},"version":7}', 'A saved campaign could not be confirmed.'],
  ])('keeps unconfirmed campaign data untouched (%s)', async (raw, description) => {
    if (raw !== null) localStorage.setItem(storageKey, raw)
    await useGameStore.persist.rehydrate()
    const state = useGameStore.getState()
    const user = userEvent.setup()
    renderApp(APP_ROUTES.mainMenu)

    const button = screen.getByRole('button', { name: 'Continue' })
    expect(button).toBeDisabled()
    expect(screen.getByText(description)).toBeVisible()
    expect(button).toHaveAccessibleDescription(description)
    expect(screen.getByRole('heading', { name: 'Main Menu' })).toHaveFocus()
    expect(screen.getByRole('heading', { name: 'Main Menu' })).toHaveAccessibleDescription(
      description
    )
    await user.click(button)
    expect(screen.getByRole('status')).toHaveTextContent(description)
    expect(screen.getByRole('heading', { name: 'Main Menu' })).toBeVisible()
    expect(useGameStore.getState()).toBe(state)
    expect(localStorage.getItem(storageKey)).toBe(raw)
  })

  it.each(['different save', 'removal', 'storage clear'])(
    'refreshes the disabled Continue explanation after %s',
    async (change) => {
      useGameStore.getState().setSeed(415)
      const different = localStorage.getItem(storageKey)!
      useGameStore.getState().setSeed(416)
      const matching = localStorage.getItem(storageKey)!
      const state = useGameStore.getState()
      const missing = 'No campaign is ready to continue.'
      const unconfirmed = 'A saved campaign could not be confirmed.'
      const adding = change === 'different save'
      if (adding) localStorage.removeItem(storageKey)
      else localStorage.setItem(storageKey, different)

      renderApp(APP_ROUTES.mainMenu)
      const button = screen.getByRole('button', { name: 'Continue' })
      const heading = screen.getByRole('heading', { name: 'Main Menu' })
      const settings = screen.getByRole('button', { name: 'Settings' })
      await userEvent.setup().tab()

      function expectReason(reason: string) {
        expect(button).toBeDisabled()
        expect(screen.getByRole('status')).toHaveTextContent(reason)
        expect(button).toHaveAccessibleDescription(reason)
        expect(heading).toHaveAccessibleDescription(reason)
        expect(settings).toHaveFocus()
      }

      const initial = adding ? missing : unconfirmed
      expectReason(initial)
      if (adding) localStorage.setItem(storageKey, different)
      else if (change === 'storage clear') localStorage.clear()
      else localStorage.removeItem(storageKey)

      const stored = adding ? different : null
      notifyStorageChange(stored, 'unrelated')
      notifyStorageChange(stored, storageKey, sessionStorage)
      expectReason(initial)

      notifyStorageChange(stored, change === 'storage clear' ? null : storageKey)
      expectReason(adding ? unconfirmed : missing)
      notifyStorageChange(matching)
      expectReason(adding ? unconfirmed : missing)
      expect(localStorage.getItem(storageKey)).toBe(stored)
      expect(useGameStore.getState()).toBe(state)

      localStorage.setItem(storageKey, matching)
      notifyStorageChange(matching)
      expect(button).toBeEnabled()
      expect(button).not.toHaveAccessibleDescription()
      expect(heading).not.toHaveAccessibleDescription()
      expect(screen.getByRole('status')).toBeEmptyDOMElement()
      expect(settings).toHaveFocus()
      expect(localStorage.getItem(storageKey)).toBe(matching)
      expect(useGameStore.getState()).toBe(state)
    }
  )

  it('refreshes the disabled Continue explanation when a save disappears before subscription', () => {
    useGameStore.getState().setSeed(415)
    const different = localStorage.getItem(storageKey)!
    useGameStore.getState().setSeed(416)
    localStorage.setItem(storageKey, different)

    function RemoveDuringCommit() {
      useLayoutEffect(() => {
        expect(screen.getByRole('button', { name: 'Continue' })).toHaveAccessibleDescription(
          'A saved campaign could not be confirmed.'
        )
        localStorage.removeItem(storageKey)
      }, [])
      return <App />
    }

    render(
      <MemoryRouter initialEntries={[APP_ROUTES.mainMenu]}>
        <RemoveDuringCommit />
      </MemoryRouter>
    )

    const button = screen.getByRole('button', { name: 'Continue' })
    expect(button).toBeDisabled()
    expect(button).toHaveAccessibleDescription('No campaign is ready to continue.')
    expect(localStorage.getItem(storageKey)).toBeNull()
  })

  it('recovers a save restored before the storage listener subscribes', () => {
    useGameStore.getState().setSeed(415)
    const state = useGameStore.getState()
    const saved = localStorage.getItem(storageKey)!
    localStorage.removeItem(storageKey)

    function RestoreDuringCommit() {
      useLayoutEffect(() => {
        // Deliver the only notification after the initial read but before passive effects.
        expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()
        localStorage.setItem(storageKey, saved)
        window.dispatchEvent(
          new StorageEvent('storage', {
            key: storageKey,
            storageArea: localStorage,
            newValue: saved,
          })
        )
      }, [])
      return <App />
    }

    render(
      <MemoryRouter initialEntries={[APP_ROUTES.mainMenu]}>
        <RestoreDuringCommit />
      </MemoryRouter>
    )

    expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled()
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    expect(localStorage.getItem(storageKey)).toBe(saved)
    expect(useGameStore.getState()).toBe(state)
  })

  it('recovers disabled Continue only for a matching stored campaign without moving focus', async () => {
    useGameStore.getState().setSeed(415)
    const state = useGameStore.getState()
    const { game, gameReplacementRevision } = state
    const saved = localStorage.getItem(storageKey)!
    const user = userEvent.setup()
    localStorage.removeItem(storageKey)
    renderApp(APP_ROUTES.mainMenu)

    const button = screen.getByRole('button', { name: 'Continue' })
    const heading = screen.getByRole('heading', { name: 'Main Menu' })
    expect(button).toBeDisabled()
    await user.tab()
    const settings = screen.getByRole('button', { name: 'Settings' })
    expect(settings).toHaveFocus()

    localStorage.setItem(storageKey, saved)
    notifyStorageChange(saved, 'unrelated')
    notifyStorageChange(saved, storageKey, sessionStorage)
    expect(button).toBeDisabled()

    notifyStorageChange(saved)
    expect(button).toBeEnabled()
    expect(settings).toHaveFocus()
    expect(button).not.toHaveAccessibleDescription()
    expect(heading).not.toHaveAccessibleDescription()
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    expect(localStorage.getItem(storageKey)).toBe(saved)
    expect(useGameStore.getState()).toBe(state)
    expect(useGameStore.getState().game).toBe(game)
    expect(useGameStore.getState().gameReplacementRevision).toBe(gameReplacementRevision)
    await user.tab({ shift: true })
    expect(button).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(await findOperationsDesk()).toBeVisible()
  })

  it('rejects stale notifications and recovers an unconfirmed save inside Credits', () => {
    useGameStore.getState().setSeed(415)
    const mismatched = localStorage.getItem(storageKey)!
    useGameStore.getState().setSeed(416)
    const saved = localStorage.getItem(storageKey)!
    const state = useGameStore.getState()
    localStorage.setItem(storageKey, mismatched)
    renderApp(APP_ROUTES.mainMenu)
    const button = screen.getByRole('button', { name: 'Continue' })
    expect(button).toHaveAccessibleDescription('A saved campaign could not be confirmed.')
    const close = screen.getByText('Close credits')
    const dialog = close.closest('dialog')!
    dialog.setAttribute('open', '')
    close.focus()

    const incompatible = JSON.stringify({ ...JSON.parse(saved), version: -1 })
    for (const raw of ['malformed save', incompatible, mismatched]) {
      localStorage.setItem(storageKey, raw)
      notifyStorageChange(raw)
      // A delayed notification must not override the current storage contents.
      notifyStorageChange(saved)
      expect(button).toBeDisabled()
      expect(close).toHaveFocus()
      expect(localStorage.getItem(storageKey)).toBe(raw)
      expect(useGameStore.getState()).toBe(state)
    }

    localStorage.setItem(storageKey, saved)
    notifyStorageChange(saved)
    expect(button).toBeEnabled()
    expect(close).toHaveFocus()
    expect(dialog).toHaveAttribute('open')
    expect(localStorage.getItem(storageKey)).toBe(saved)
    expect(useGameStore.getState()).toBe(state)
  })

  it('rechecks a save that changed after the menu opened', async () => {
    useGameStore.getState().setSeed(415)
    const state = useGameStore.getState()
    const user = userEvent.setup()
    renderApp(APP_ROUTES.mainMenu)

    const button = screen.getByRole('button', { name: 'Continue' })
    expect(button).toBeEnabled()
    expect(screen.queryByText('A saved campaign could not be confirmed.')).not.toBeInTheDocument()
    await user.tab()
    expect(button).toHaveFocus()
    localStorage.setItem(storageKey, 'changed in another tab')
    notifyStorageChange('changed in another tab')
    expect(button).toBeEnabled()
    expect(button).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(button).toBeDisabled()
    expect(screen.getByRole('status')).toHaveTextContent('A saved campaign could not be confirmed.')
    expect(button).toHaveAccessibleDescription('A saved campaign could not be confirmed.')
    expect(screen.getByRole('heading', { name: 'Main Menu' })).toHaveFocus()
    expect(screen.getByRole('heading', { name: 'Main Menu' })).toHaveAccessibleDescription(
      'A saved campaign could not be confirmed.'
    )
    await user.tab()
    expect(screen.getByRole('button', { name: 'Settings' })).toHaveFocus()
    expect(useGameStore.getState()).toBe(state)
    expect(localStorage.getItem(storageKey)).toBe('changed in another tab')
  })

  it('retains the campaign and skips the menu in campaign history on return', async () => {
    const user = userEvent.setup()
    renderApp(APP_ROUTES.operationsDesk)
    await findOperationsDesk()
    const primaryNav = within(screen.getByRole('navigation', { name: 'Primary operations' }))
    await user.click(primaryNav.getByRole('link', { name: 'Cases' }))
    const casesHeading = { name: 'Cases', level: 1 }
    expect(screen.getByRole('heading', casesHeading)).toBeVisible()
    await user.click(primaryNav.getByRole('link', { name: 'Operations Desk' }))
    await findOperationsDesk()
    const campaign = useGameStore.getState().game
    const persisted = localStorage.getItem(storageKey)

    await user.click(screen.getByRole('link', { name: 'Main Menu' }))
    expect(screen.getByRole('heading', { name: 'Main Menu' })).toHaveFocus()
    expect(dispatchInputAction('navigation.back')).toBe(false)
    expect(useGameStore.getState().game).toBe(campaign)
    expect(localStorage.getItem(storageKey)).toBe(persisted)

    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await findOperationsDesk()).toBeVisible()
    expect(screen.getByRole('main')).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Back' })).toBeEnabled()
    expect(useGameStore.getState().game).toBe(campaign)
    expect(localStorage.getItem(storageKey)).toBe(persisted)

    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.queryByRole('heading', { name: 'Main Menu' })).not.toBeInTheDocument()
    expect(await findOperationsDesk()).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByRole('heading', casesHeading)).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Forward' }))
    expect(await findOperationsDesk()).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Forward' }))
    expect(await findOperationsDesk()).toBeVisible()
    expect(screen.getByRole('button', { name: 'Forward' })).toBeDisabled()
  })

  it('restores the opener on history return to its exact Operations Desk entry', async () => {
    useGameStore.getState().advanceWeek()
    const user = userEvent.setup()
    const router = createMemoryRouter([{ path: '*', element: <App /> }], {
      initialEntries: [APP_ROUTES.operationsDesk],
    })
    render(
      <StrictMode>
        <RouterProvider router={router} />
      </StrictMode>
    )
    await findOperationsDesk()

    const opener = () => screen.getByRole('link', { name: 'Main Menu' })
    const main = () => screen.getByRole('main')
    const travel = (delta: number) => act(async () => router.navigate(delta))

    await user.click(opener())
    await travel(-1)
    expect(opener()).toHaveFocus()
    await travel(1)
    expect(screen.getByRole('heading', { name: 'Main Menu' })).toHaveFocus()

    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(main()).toHaveFocus()
    await travel(-1)
    expect(screen.getByRole('button', { name: 'Continue' })).toHaveFocus()
    await travel(1)
    await findOperationsDesk()
    expect(main()).toHaveFocus()

    useGameStore.persist.clearStorage()
    await travel(-1)
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()
    expect(screen.getByRole('heading', { name: 'Main Menu' })).toHaveFocus()
    await travel(-1)
    expect(opener()).toHaveFocus()
  })

  it('keeps heading focus when Continue came from a different menu entry', async () => {
    useGameStore.getState().advanceWeek()
    const router = createMemoryRouter([{ path: '*', element: <App /> }], {
      initialEntries: [
        { pathname: APP_ROUTES.mainMenu, key: 'earlier-menu' },
        {
          pathname: APP_ROUTES.operationsDesk,
          state: { intent: MAIN_MENU_CONTINUE_NAVIGATION, originKey: 'later-menu' },
        },
      ],
    })
    render(<RouterProvider router={router} />)
    await findOperationsDesk()

    await act(async () => router.navigate(-1))

    expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled()
    expect(screen.getByRole('heading', { name: 'Main Menu' })).toHaveFocus()
  })

  it('retains the main-region fallback for a menu entry with no recorded opener', async () => {
    const router = createMemoryRouter([{ path: '*', element: <App /> }], {
      initialEntries: [APP_ROUTES.operationsDesk, APP_ROUTES.mainMenu],
    })
    render(<RouterProvider router={router} />)

    await act(async () => router.navigate(-1))
    expect(await findOperationsDesk()).toBeVisible()
    expect(screen.getByRole('main')).toHaveFocus()
  })

  it('opens the shared Settings dialog from the menu without changing campaign state', async () => {
    const user = userEvent.setup()
    renderApp(APP_ROUTES.mainMenu)
    const settings = screen.getByRole('button', { name: 'Settings' })
    const dialog = screen.getByText('Close settings').closest('dialog')!
    const open = vi.fn(() => dialog.setAttribute('open', ''))
    Object.defineProperty(dialog, 'showModal', { value: open })
    const state = useGameStore.getState()

    await user.tab()
    expect(settings).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(open).toHaveBeenCalledOnce()
    expect(screen.getByRole('dialog', { name: 'Settings' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Close settings' })).toBeVisible()
    expect(useGameStore.getState()).toBe(state)
    expect(localStorage.getItem(storageKey)).toBeNull()
  })

  it('passes the explicit Settings invoker to native dialog focus restoration', () => {
    renderApp(APP_ROUTES.mainMenu)
    const heading = screen.getByRole('heading', { name: 'Main Menu' })
    const settings = screen.getByRole('button', { name: 'Settings' })
    const dialog = screen.getByText('Close settings').closest('dialog')!
    const open = vi.fn(() => document.activeElement)
    Object.defineProperty(dialog, 'showModal', { value: open })

    expect(heading).toHaveFocus()
    act(() => settings.click())
    expect(open).toHaveBeenCalledOnce()
    expect(open).toHaveReturnedWith(settings)
  })

  it('opens Credits and only accepts the dismiss action while its dialog has focus', async () => {
    useGameStore.getState().setSeed(415)
    const state = useGameStore.getState()
    const persisted = localStorage.getItem(storageKey)
    const user = userEvent.setup()
    renderApp(APP_ROUTES.mainMenu)

    const credits = screen.getByRole('button', { name: 'Credits' })
    const closeCredits = screen.getByText('Close credits')
    const dialog = closeCredits.closest('dialog')!
    const open = vi.fn(() => dialog.setAttribute('open', ''))
    const close = vi.fn(() => dialog.removeAttribute('open'))
    Object.defineProperty(dialog, 'showModal', { value: open })
    Object.defineProperty(dialog, 'close', { value: close })

    expect(dispatchInputAction('modal.dismiss')).toBe(false)
    await user.click(credits)
    expect(open).toHaveBeenCalledOnce()
    expect(screen.getByRole('dialog', { name: 'Credits' })).toHaveAccessibleDescription(
      'Copyright © 2026 JamesJedi420. All rights reserved.'
    )
    expect(dispatchInputAction('modal.dismiss')).toBe(false)
    expect(close).not.toHaveBeenCalled()

    closeCredits.focus()
    expect(dispatchInputAction('modal.dismiss')).toBe(true)
    expect(close).toHaveBeenCalledOnce()
    expect(screen.queryByRole('dialog', { name: 'Credits' })).not.toBeInTheDocument()
    expect(useGameStore.getState()).toBe(state)
    expect(localStorage.getItem(storageKey)).toBe(persisted)
  })

  it('opens the browser Exit instructions through the menu without changing the campaign', async () => {
    useGameStore.getState().setSeed(415)
    const state = useGameStore.getState()
    const persisted = localStorage.getItem(storageKey)
    const user = userEvent.setup()
    renderApp(APP_ROUTES.mainMenu)

    const exit = screen.getByRole('button', { name: 'Exit' })
    const close = screen.getByText('Stay in game')
    const dialog = close.closest('dialog')!
    Object.defineProperty(dialog, 'showModal', {
      value: () => {
        dialog.setAttribute('open', '')
        close.focus()
      },
    })
    Object.defineProperty(dialog, 'close', { value: () => dialog.removeAttribute('open') })

    exit.focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('dialog', { name: 'Exit game' })).toHaveAccessibleDescription(
      'To exit the game, close this browser tab.'
    )
    dispatchMenuAction('modal.dismiss')
    expect(screen.queryByRole('dialog', { name: 'Exit game' })).not.toBeInTheDocument()
    expect(useGameStore.getState()).toBe(state)
    expect(localStorage.getItem(storageKey)).toBe(persisted)
  })

  it('keeps the existing recovery screen ahead of the menu', async () => {
    const { game } = useGameStore.getState()
    const [caseId, currentCase] = Object.entries(game.cases)[0]
    const invalid = {
      ...game,
      cases: {
        ...game.cases,
        [caseId]: { ...currentCase, onUnresolved: { ...currentCase.onUnresolved, stageDelta: -1 } },
      },
    }
    useGameStore.setState({ game: invalid })
    const raw = localStorage.getItem(storageKey)
    await act(async () => useGameStore.persist.rehydrate())

    renderApp(APP_ROUTES.mainMenu)
    expect(screen.getByRole('heading', { name: 'Saved campaign unavailable' })).toBeVisible()
    expect(screen.queryByRole('heading', { name: 'Main Menu' })).not.toBeInTheDocument()
    expect(localStorage.getItem(storageKey)).toBe(raw)
  })
})
