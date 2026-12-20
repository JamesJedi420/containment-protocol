# SPE-299 Unstable Salvage Decay and Stabilization — slice 1

Pure deterministic registry for post-recovery decay clocks on unstable salvage.

## Boundary

- One salvage resource with a defined post-recovery timer.
- Handling paths (stabilize / process / discard / none) that preserve or collapse value.
- Stable recovered material does not decay under the same flow.
- No universal spoilage, no GameState, no chemistry/market models, no persistence.

## Files

- `src/domain/unstableSalvageDecayRegistry.ts` — record, validation, projection, advance.
- `src/domain/unstableSalvageDecayRegistry.test.ts` — targeted coverage of validation, decay collapse, handling preservation, stable distinction.

## Acceptance mapping

- At least one salvage resource loses value on a defined post-recovery timer: `advanceUnstableSalvageDecay` + projection `isDecayed` / value 0.
- At least one handling path preserves value: `handlingPath: 'stabilize'` keeps currentValue.
- Unstable vs stable resolve differently: stable ignores elapsed ticks.
- Decay timing and value outcome surfaced via projection.
- Targeted tests cover deterministic decay, handling choice, and final value.

## Non-goals

- Integration with extraction, transport, or processing systems.
- Inventory or GameState mutation.
- Petrification fields, improvised gear, or other fold-ins beyond the core clock.
