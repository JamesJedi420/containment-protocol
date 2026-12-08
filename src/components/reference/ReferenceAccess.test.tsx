import '../../test/setup'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router'
import { expect, it } from 'vitest'
import { dispatchInputAction } from '../../app/inputRuntime'
import { ReferenceAccess } from './ReferenceAccess'

const referenceOpeners = ['Help', 'Specialization reference']

it.each(referenceOpeners)('restores main focus from %s on browser Back', async (opener) => {
  const router = createMemoryRouter(
    [
      {
        element: (
          <>
            <ReferenceAccess />
            <main id="main-content" tabIndex={-1}>
              <Outlet />
            </main>
          </>
        ),
        children: [
          { path: '/', element: <h1>Operations Desk</h1> },
          {
            path: '/agents',
            element: (
              <button
                type="button"
                onClick={() => dispatchInputAction('reference.open', 'reference.specializations')}
              >
                Specialization reference
              </button>
            ),
          },
        ],
      },
    ],
    { initialEntries: ['/', '/agents'], initialIndex: 1 }
  )
  render(<RouterProvider router={router} />)

  const dialog = screen.getByRole<HTMLDialogElement>('dialog', { hidden: true })
  // jsdom lacks native dialog behavior. Keep focus handling in the real component.
  Object.defineProperties(dialog, {
    showModal: { value: () => dialog.setAttribute('open', '') },
    close: { value: () => dialog.removeAttribute('open') },
  })

  fireEvent.click(screen.getByRole('button', { name: opener }))
  expect(dialog).toHaveAttribute('open')
  if (opener === 'Specialization reference') {
    expect(screen.getByRole('heading', { name: 'Agent specializations' })).toHaveFocus()
  }

  await act(() => router.navigate(-1))

  expect(screen.getByRole('heading', { name: 'Operations Desk' })).toBeVisible()
  expect(dialog).not.toHaveAttribute('open')
  expect(screen.getByRole('main')).toHaveFocus()
})
