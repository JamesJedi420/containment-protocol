import { useId, useRef } from 'react'
import { activeBindings, bindingLabel, INPUT_ACTIONS } from '../../app/inputActions'
import type { InputActionId, InputBinding } from '../../app/inputActions'
import {
  clearInputBinding,
  saveInputPreferences,
  startInputCapture,
  useInputPreferences,
} from '../../app/inputRuntime'

function restoreFocusIfActive(control: HTMLButtonElement | null, changeId: string) {
  if (control && control.ownerDocument.activeElement === control) {
    control.ownerDocument.getElementById(changeId)?.focus()
  }
}

export function ControlsSettings() {
  const editorId = useId()
  const cancelButton = useRef<HTMLButtonElement>(null)
  const { preferences, capture, message } = useInputPreferences()
  const changeButtonId = (id: InputActionId, device: InputBinding['device']) =>
    `${editorId}-${id}-${device}`
  return (
    <section aria-label="Controls" className="controls-settings space-y-4 my-4">
      <h3 className="text-lg font-semibold">Controls</h3>
      <div className="controls-feedback">
        <p role="status">{message}</p>
        {capture && (
          <button
            ref={cancelButton}
            type="button"
            className="btn"
            onClick={({ currentTarget }) => {
              restoreFocusIfActive(currentTarget, changeButtonId(capture.id, capture.device))
              startInputCapture(null)
            }}
          >
            Cancel capture
          </button>
        )}
      </div>
      <p>
        Keyboard shortcuts use Alt + Shift and physical US key positions, regardless of the printed
        letters. Standard controllers use button numbers 0–16. Native buttons work with mouse, touch
        and assistive activation. Tab, Enter, Space and Escape retain their usual behavior.
      </p>
      <p>
        Shortcuts pause while typing and background actions pause while a dialog is open. Connect a
        standard controller and press a button to enable it. Unsupported controllers fall back to
        the native buttons.
      </p>
      {INPUT_ACTIONS.map((action) => (
        <fieldset key={action.id} className="space-y-2">
          <legend className="font-semibold">{action.label}</legend>
          {(['keyboard', 'controller'] as const).map((device) => {
            const changeId = changeButtonId(action.id, device)
            const bindings = activeBindings(preferences, action.id).filter(
              (binding) => binding.device === device
            )
            return (
              <div key={device} className="space-y-2">
                <p>
                  {device === 'keyboard' ? 'Keyboard' : 'Controller'}:{' '}
                  {bindings.length
                    ? bindings.map(bindingLabel).join(' or ')
                    : 'Unassigned; native button remains available.'}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    id={changeId}
                    type="button"
                    className="btn"
                    aria-pressed={capture?.id === action.id && capture.device === device}
                    onClick={() =>
                      startInputCapture({
                        id: action.id,
                        device,
                        onAccepted: () => restoreFocusIfActive(cancelButton.current, changeId),
                      })
                    }
                  >
                    Change {action.label.toLowerCase()} {device}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    disabled={!bindings.length}
                    onClick={({ currentTarget }) => {
                      restoreFocusIfActive(currentTarget, changeId)
                      clearInputBinding(action.id, device)
                    }}
                  >
                    Clear {action.label.toLowerCase()} {device}
                  </button>
                </div>
              </div>
            )
          })}
        </fieldset>
      ))}
      <button
        type="button"
        className="btn"
        onClick={() => saveInputPreferences({ version: 1, overrides: {} })}
      >
        Reset all controls to defaults
      </button>
    </section>
  )
}
