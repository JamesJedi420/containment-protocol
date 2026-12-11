import { useMemo, useState } from 'react'
import { useGameStore } from '../../app/store/gameStore'
import { describeCaseWorkshopResult, getCaseWorkshopCommandView } from './caseWorkshopCommandView'

export function CaseWorkshopCommandPanel() {
  const game = useGameStore((state) => state.game)
  const command = useGameStore((state) => state.commandCaseWorkshop)
  const view = useMemo(() => getCaseWorkshopCommandView(game), [game])
  const [feedback, setFeedback] = useState('')
  return (
    <section className="panel panel-support space-y-2" aria-labelledby="case-workshop-title">
      <h3 id="case-workshop-title" className="text-lg font-semibold">
        Case research order
      </h3>
      {view ? (
        <>
          <p>
            {view.title} · {view.caseId}
          </p>
          <p className="text-sm">
            {view.issuerName ? `${view.issuerName} · ` : ''}
            {view.departmentLabel}
            {view.requiredWork !== undefined ? ` · ${view.requiredWork} work units` : ''}
          </p>
          {view.position !== null && <p>Queue position {view.position}</p>}
          <button
            type="button"
            className="btn btn-sm btn-primary"
            aria-disabled={Boolean(view.blocker)}
            aria-describedby={view.blocker ? 'case-workshop-blocker' : undefined}
            onClick={() => {
              if (view.blocker) return
              setFeedback(describeCaseWorkshopResult(command(view.caseId, view.action)))
            }}
          >
            {view.action === 'submit' ? 'Submit research order' : 'Move research order to front'}
          </button>
          {view.blocker && (
            <p id="case-workshop-blocker" className="text-sm">
              {view.blocker}
            </p>
          )}
        </>
      ) : (
        <p>No case research mandate is on file.</p>
      )}
      <p role="status" className="text-sm">
        {feedback}
      </p>
    </section>
  )
}
