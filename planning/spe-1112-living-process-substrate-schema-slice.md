# SPE-1112 Living-process substrate schema (slice 1)

Pure registry + validation for compact living-process packets.

## Boundary

- `src/domain/livingProcessSubstrateRegistry.ts`
- Targeted unit tests only
- No GameState, no persistence, no life-simulator engine, no biological default
- Identity stability across transfer is a boolean flag on the packet; actual transfer mechanics remain with existing owners

## Acceptance covered

- Two substrate classes (digital, biochemical) share the schema while differing in containment consequence (air-gap legal for digital, illegal for biochemical)
- Identity stability flag present
- Maturity state and care burden represented
- Deterministic create / validate / resolve

## Out of scope

- Full actor taxonomy integration
- Knowledge-state surfaces
- Actual containment tooling or logistics routing
- Save/load of runtime instances

Branch: grok/spe-1112-living-process-substrate-schema
