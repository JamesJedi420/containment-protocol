# SPE-1551 Rumor lifecycle state machine (slice 1)

## Boundary
Pure deterministic registry only.
- Explicit lifecycle states and allowed transitions
- Rumor packet shape with source, credibility, location, faction, urgency, truth state, promotion path, and transition reason
- Promotion helper that preserves provenance
- No GameState, no persistence, no UI, no full lead/contract workflow

## Acceptance covered
- Multi-state progression before resolution
- Expiry / contradiction transitions (world-change flagged)
- Promotion into another surface without losing provenance
- Transition reasons recorded
- Targeted unit tests for the above

## Out of scope (deferred)
- Runtime rumor spread or intake engine
- Automatic expiry driven by campaign time
- Integration with map claims, contracts, or case systems
- Persistence / save-load of rumor state
