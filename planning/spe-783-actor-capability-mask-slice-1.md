# SPE-783 Actor capability mask and exception rules — slice 1

**Status:** pure registry scaffold implemented on `grok/spe-783-actor-capability-mask-registry`.

## Boundary

- Pure domain declarations for capability masks and explicit exceptions.
- Seeded examples covering movement block with awareness exception, concealment with non-visual detection, summoned non-casting hard gate, and created-actor disbelief block.
- No GameState, persistence, status-effect runtime, anatomy model, or UI.

## Files

- `src/domain/actorCapabilityMaskRegistry.ts`
- `src/domain/actorCapabilityMaskRegistry.test.ts`

## Acceptance notes (slice only)

- Masks are defined once and reusable.
- Exceptions are explicit and separate from default blocked state.
- Hard gates remain blocked regardless of exception flag.
- Deterministic lookup only.

Further runtime integration, status-effect binding, and anatomy dependency validation remain out of this slice.
