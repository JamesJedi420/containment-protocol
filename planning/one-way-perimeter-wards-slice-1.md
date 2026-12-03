# SPE-774 One-way perimeter wards (slice 1)

Pure registry + resolution for fixed-perimeter asymmetric wards.

## Acceptance boundary

- Pure TypeScript registry in `src/domain/oneWayPerimeterWardRegistry.ts`
- Directional blocking (inbound/outbound/both/none)
- Fixed geometry types (circle, room-perimeter, sanctum-border, traced-line, fixed-surface)
- Bypass support via caller-supplied flag
- Deterministic create/validate/resolve
- Targeted unit tests

No GameState, no full barrier simulator, no effect application.

## Files

- `src/domain/oneWayPerimeterWardRegistry.ts`
- `src/domain/oneWayPerimeterWardRegistry.test.ts`
- this planning note
