# SPE-1328 — Object-actor hybrid schema (slice 1)

One-page implementation plan. Linear: [SPE-1328](https://linear.app/spectranoir/issue/SPE-1328).

| Field      | Value                                                                                                      |
| ---------- | ---------------------------------------------------------------------------------------------------------- |
| **Linear** | [SPE-1328 — Object-actor hybrid schema](https://linear.app/spectranoir/issue/SPE-1328) |
| **Branch** | `grok/spe-1328-object-actor-hybrid-schema` |
| **Status** | **In Progress** (draft PR pending) |

## Goal

Pure deterministic registry so an entity can be both an artifact and an actor, with custody, activation, routines, and behavior coexisting in one record.

## Scope (this slice)

| In | Out |
| --- | --- |
| `ObjectActorHybridRecord` + immutable registry in `src/domain/objectActorHybridRegistry.ts` | GameState persistence |
| kinds: service_automaton, self_routing_furniture, autonomous_container, punitive_scheduled, transport_active_relic, generic_hybrid | Full movement/AI simulation |
| custodyState, activationState, behaviors, routineRefs, return/interaction tokens | Command system integration |
| `lookupObjectActorHybrid` with optional held/active gates | Parent case catalog |
| Focused tests in `src/domain/objectActorHybridRegistry.test.ts` | Live animation |

## Acceptance boundary

- Entity can be both artifact and actor (artifactRef + actorRef).
- Object-actors can move/act/serve under recorded behaviors.
- Custody, activation, and actor behavior coexist in one record.
- Issue can parent automata, animated furniture, and transport-active relic cases.

## Validation

Targeted `node --test src/domain/objectActorHybridRegistry.test.ts`.

No new dependencies. Deterministic only.
