import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createStartingState } from '../../data/startingState'
import type { GameState } from '../../domain/models'
import {
  applyOperationalPlanStep,
  type OperationalPlanStepCommand,
} from '../../domain/operationalPlanLivePath'
import { OperationalPlanPanel } from './OperationalPlanPanel'
import { projectOperationalPlanGameplayView } from './operationalPlanGameplayView'

function renderPanel(initial: GameState) {
  let current = initial
  const commands: OperationalPlanStepCommand[] = []
  const panel = () => (
    <OperationalPlanPanel
      view={projectOperationalPlanGameplayView(current)}
      applyStep={(command) => {
        commands.push(command)
        const result = applyOperationalPlanStep(current, command)
        current = result.state ?? current
        return result
      }}
    />
  )
  const user = userEvent.setup()
  const { rerender } = render(panel())
  return {
    commands,
    plan: () => Object.values(current.facilityOperationalPlanExecutions ?? {})[0],
    click: async (name: string) => {
      await user.click(screen.getByRole('button', { name }))
      rerender(panel())
    },
    chooseOperator: () =>
      user.click(screen.getAllByRole('radio', { name: /— qualified, available/ })[0]!),
  }
}

const START = 'Brief operator and start observation sequence'

describe('operational plan controls', () => {
  it('starts a plan from the Agency panel and reports the ready outcome', async () => {
    const panel = renderPanel(createStartingState())
    await panel.chooseOperator()
    await panel.click(START)
    expect(screen.getByRole('status')).toHaveTextContent('plan ready')
    expect(screen.getByRole('button', { name: 'Execute observe' })).toBeVisible()
  })

  it('explains an absent station and offers no start form', () => {
    renderPanel({ ...createStartingState(), facilityProtectedRemoteWorkStation: undefined })
    expect(screen.getByText(/station is unavailable in this save/)).toBeVisible()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
  })

  it.each([
    ['Interrupt plan', 'interrupt', 'interrupted'],
    ['Refuse remaining steps', 'refuse', 'aborted'],
  ])('%s keeps observe history and removes plan actions', async (name, kind, stage) => {
    const panel = renderPanel(createStartingState())
    await panel.chooseOperator()
    await panel.click(START)
    await panel.click('Execute observe')
    await panel.click(name)
    expect(panel.commands.at(-1)?.kind).toBe(kind)
    expect(panel.plan()).toMatchObject({ stage, completedSteps: [{ stepId: 'observe' }] })
    expect(screen.getByText(/Completed steps: observe\. Next step: none\./)).toBeVisible()
    expect(
      screen.queryByRole('button', { name: /Execute|Hold attestation|Interrupt|Refuse/ })
    ).not.toBeInTheDocument()
  })

  it('explains the current blocker and clears it after the station reconnects', async () => {
    const panel = renderPanel(createStartingState())
    await panel.chooseOperator()
    await panel.click(START)
    await panel.click('Disconnect observation station')
    expect(screen.getByRole('status')).toHaveTextContent('Observation station disconnected.')
    await panel.click('Execute observe')
    expect(screen.getByRole('status')).toHaveTextContent('Plan blocked: station disconnected.')
    expect(screen.getByText('Current blockers: station disconnected')).toBeVisible()
    await panel.click('Reconnect observation station')
    expect(screen.getByRole('status')).toHaveTextContent('Observation station reconnected.')
    expect(screen.getByRole('status')).toHaveFocus()
    expect(screen.queryByText(/Current blockers/)).not.toBeInTheDocument()
    await panel.click('Execute observe')
    expect(screen.getByRole('status')).toHaveTextContent('observe completed')
  })
})
