import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createStartingState } from '../../data/startingState'
import { applyOperationalPlanStep } from '../../domain/operationalPlanLivePath'
import { OperationalPlanPanel } from './OperationalPlanPanel'
import { projectOperationalPlanGameplayView } from './operationalPlanGameplayView'

describe('operational plan controls', () => {
  it('starts a plan from the Agency panel and reports the ready outcome', async () => {
    const user = userEvent.setup()
    let current = createStartingState()
    const view = () => projectOperationalPlanGameplayView(current)
    const { rerender } = render(
      <OperationalPlanPanel
        view={view()}
        applyStep={(command) => {
          const result = applyOperationalPlanStep(current, command)
          current = result.state ?? current
          return result
        }}
      />
    )
    await user.click(screen.getAllByRole('radio', { name: /qualified, available/ })[0]!)
    await user.click(screen.getByRole('button', { name: 'Start observation sequence' }))
    rerender(
      <OperationalPlanPanel
        view={view()}
        applyStep={(command) => {
          const result = applyOperationalPlanStep(current, command)
          current = result.state ?? current
          return result
        }}
      />
    )
    expect(screen.getByRole('status')).toHaveTextContent('plan ready')
    expect(screen.getByRole('button', { name: 'Execute observe' })).toBeVisible()
  })
})
