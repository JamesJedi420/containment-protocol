import { useEffect, useId, useRef, useState } from 'react'
import type { OperationalPlanResult } from '../../domain/operationalPlanExecution'
import type { OperationalPlanStepCommand } from '../../domain/operationalPlanLivePath'
import type { OperationalPlanGameplayView } from './operationalPlanGameplayView'

export function OperationalPlanPanel({
  view,
  applyStep,
}: {
  readonly view: OperationalPlanGameplayView
  readonly applyStep: (command: OperationalPlanStepCommand) => OperationalPlanResult
}) {
  const headingId = useId()
  const [operatorRef, setOperatorRef] = useState('')
  const [message, setMessage] = useState<{ readonly text: string } | null>(null)
  const statusRef = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (message) statusRef.current?.focus()
  }, [message])

  const apply = (command: OperationalPlanStepCommand) => {
    const result = applyStep(command)
    if (result.ok) {
      setMessage({
        text:
          command.kind === 'station_connected'
            ? `Observation station ${command.connected ? 'reconnected' : 'disconnected'}.`
            : (result.execution?.lastOutcome?.replaceAll('_', ' ') ?? 'Plan updated.'),
      })
      return
    }
    setMessage({
      text: `Plan blocked: ${result.reasonCodes.map((code) => code.replaceAll('_', ' ')).join(', ')}.`,
    })
  }

  return (
    <article className="panel space-y-3 break-words" aria-labelledby={headingId}>
      <h3 id={headingId} className="text-base font-semibold">
        Observation sequence plan
      </h3>
      <p className="text-sm opacity-80">
        One authored plan: observe the sealed reference sample, then attest the observation. A later
        step is rechecked against current station conditions. Completed steps stay completed if the
        plan is interrupted or refused. Holding attestation ends the plan; a new plan must observe
        again.
      </p>
      <p ref={statusRef} role="status" tabIndex={-1}>
        {message?.text ?? ''}
      </p>
      {view.stationAvailable ? (
        <p>
          Observation station is {view.stationConnected ? 'connected' : 'disconnected'}. No extra
          resource cost is charged by this plan; existing station and operator facts decide whether
          a step can proceed.
        </p>
      ) : (
        <p>Observation station is unavailable in this save, so the plan cannot start.</p>
      )}
      {view.canStart && view.stationAvailable && (
        <form
          method="post"
          onSubmit={(event) => {
            event.preventDefault()
            apply({
              kind: 'start',
              operatorRef,
              operationKey: view.startOperationKey,
            })
          }}
        >
          <fieldset className="space-y-2">
            <legend>Choose a plan operator</legend>
            {view.operators.map((operator) => (
              <label
                key={operator.id}
                htmlFor={`${headingId}-operator-${operator.id}`}
                className="flex min-h-12 items-center gap-2"
              >
                <input
                  id={`${headingId}-operator-${operator.id}`}
                  type="radio"
                  name="plan-operator"
                  value={operator.id}
                  required
                  checked={operatorRef === operator.id}
                  onChange={() => setOperatorRef(operator.id)}
                />
                {operator.name} — {operator.qualified ? 'qualified' : 'unqualified'},{' '}
                {operator.available ? 'available' : 'unavailable'}
              </label>
            ))}
          </fieldset>
          <button
            type="submit"
            className="btn btn-sm btn-primary min-h-12 max-w-full whitespace-normal"
          >
            Brief operator and start observation sequence
          </button>
        </form>
      )}
      {view.stationAvailable && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-sm min-h-12"
            onClick={() =>
              apply({
                kind: 'station_connected',
                connected: !view.stationConnected,
                operationKey: `agency-plan-station:${view.stationConnected ? 'disconnect' : 'reconnect'}`,
              })
            }
          >
            {view.stationConnected
              ? 'Disconnect observation station'
              : 'Reconnect observation station'}
          </button>
        </div>
      )}
      {view.rows.length === 0 ? (
        <p>No observation sequence is recorded. Starting a plan does not complete any step.</p>
      ) : (
        <ul className="space-y-2">
          {view.rows.map((row) => (
            <li key={row.executionId} className="rounded border border-white/10 px-3 py-2">
              <p className="font-medium">
                {row.executionId} — last result: {row.acknowledgement.replaceAll('_', ' ')}
              </p>
              <p>
                Operator:{' '}
                {view.operators.find((operator) => operator.id === row.operatorRef)?.name ??
                  row.operatorRef}
                . Completed steps:{' '}
                {row.completedStepIds.length > 0 ? row.completedStepIds.join(', ') : 'none'}. Next
                step: {row.nextStepId ?? 'none'}.
              </p>
              {row.currentBlockers.length > 0 && (
                <p>
                  Current blockers:{' '}
                  {row.currentBlockers.map((code) => code.replaceAll('_', ' ')).join(', ')}
                </p>
              )}
              {row.nextStepId === null && row.reasonCodes.length > 0 && (
                <p>
                  Recorded reasons:{' '}
                  {row.reasonCodes.map((code) => code.replaceAll('_', ' ')).join(', ')}
                </p>
              )}
              <div className="mt-2 flex flex-wrap gap-2">
                {row.canExecuteNext && row.nextStepId && (
                  <button
                    type="button"
                    className="btn btn-sm btn-primary min-h-12"
                    onClick={() =>
                      apply({
                        kind: 'execute_step',
                        executionId: row.executionId,
                        stepId: row.nextStepId!,
                        operationKey: `agency-plan:${row.executionId}:${row.nextStepId}:${row.completedStepIds.length}`,
                      })
                    }
                  >
                    Execute {row.nextStepId}
                  </button>
                )}
                {row.canFallback && (
                  <button
                    type="button"
                    className="btn btn-sm min-h-12"
                    onClick={() =>
                      apply({
                        kind: 'fallback',
                        executionId: row.executionId,
                        operationKey: `agency-plan-fallback:${row.executionId}`,
                      })
                    }
                  >
                    Hold attestation and end plan
                  </button>
                )}
                {row.canInterrupt && (
                  <button
                    type="button"
                    className="btn btn-sm min-h-12"
                    onClick={() =>
                      apply({
                        kind: 'interrupt',
                        executionId: row.executionId,
                        operationKey: `agency-plan-interrupt:${row.executionId}:${row.stage}`,
                      })
                    }
                  >
                    Interrupt plan
                  </button>
                )}
                {row.canRefuse && (
                  <button
                    type="button"
                    className="btn btn-sm min-h-12"
                    onClick={() =>
                      apply({
                        kind: 'refuse',
                        executionId: row.executionId,
                        operationKey: `agency-plan-refuse:${row.executionId}:${row.stage}`,
                      })
                    }
                  >
                    Refuse remaining steps
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </article>
  )
}
