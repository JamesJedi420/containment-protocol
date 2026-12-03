import { useId, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigationType } from 'react-router'
import { dispatchInputAction, useInputConsumer } from '../../app/inputRuntime'
import { ReferenceLibrary } from './ReferenceLibrary'

export function ReferenceAccess() {
  const dialog = useRef<HTMLDialogElement>(null)
  const contextualPath = useRef<string | null>(null)
  const { pathname } = useLocation()
  const navigationType = useNavigationType()
  const titleId = useId()
  const [active, setActive] = useState(false)
  const [request, setRequest] = useState({
    entryId: undefined as string | undefined,
    serial: 0,
    opened: false,
  })

  useLayoutEffect(() => {
    const openDialog = dialog.current
    if (
      navigationType !== 'POP' ||
      !openDialog?.open ||
      contextualPath.current === null ||
      contextualPath.current === pathname
    ) {
      return
    }

    // The invoking screen is gone. Close the modal before restoring destination focus.
    openDialog.close()
    const document = openDialog.ownerDocument
    const main = document.getElementById('main-content')
    if (!main?.contains(document.activeElement)) main?.focus()
  }, [navigationType, pathname])

  useInputConsumer({
    id: 'reference.open',
    context: 'global',
    available: () => !!dialog.current && !dialog.current.open,
    execute: (entryId) => {
      contextualPath.current = entryId === undefined ? null : pathname
      setRequest((current) =>
        entryId === undefined
          ? { ...current, opened: true }
          : { entryId, serial: current.serial + 1, opened: true }
      )
      dialog.current?.showModal()
      setActive(true)
    },
  })
  useInputConsumer({
    id: 'modal.dismiss',
    context: 'modal',
    available: () => !!dialog.current?.open && dialog.current.contains(document.activeElement),
    execute: () => dialog.current?.close(),
  })
  return (
    <>
      <button
        type="button"
        className="btn btn-ghost settings-control"
        aria-label="Help"
        aria-haspopup="dialog"
        data-topbar-action="help"
        onClick={(event) => {
          event.currentTarget.focus()
          dispatchInputAction('reference.open')
        }}
      >
        Help
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        className="settings-dialog reference-dialog"
        onClose={() => setActive(false)}
      >
        <h2 id={titleId}>Reference library</h2>
        <form method="dialog">
          <button type="submit" className="btn settings-control" autoFocus>
            Close reference
          </button>
        </form>
        {request.opened && (
          <ReferenceLibrary
            key={request.serial}
            initialEntryId={request.entryId}
            modal
            active={active}
          />
        )}
      </dialog>
    </>
  )
}
