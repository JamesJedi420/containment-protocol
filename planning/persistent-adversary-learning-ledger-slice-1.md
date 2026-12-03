# SPE-2161 — Persistent adversary-learning ledger (slice 1)

One-page implementation plan.

| Field | Value |
| ----- | ----- |
| **Linear** | [SPE-2161](https://linear.app/spectranoir/issue/SPE-2161) |
| **Parent** | [SPE-1050](https://linear.app/spectranoir/issue/SPE-1050) |
| **Branch** | `grok/spe-2161-persistent-adversary-learning-ledger` |
| **Status** | **In Progress** |

## Goal

Bounded pure deterministic registry for adversary knowledge retained across incidents/world turns from valid observation/disclosure paths only.

## Scope

Pure `src/domain/adversaryLearningRegistry.ts` with validation, normalize, reinforce, supersede, and SPE-1050 bias projection. No GameState persistence, no SPE-1050 scheduling, no player-facing leak.

## Acceptance (this slice)

- Qualifying entry with observation path validates.
- Omniscient/missing path rejected.
- Reinforcement and supersession preserve history.
- Projection yields different bias with/without active entries.
- Targeted tests green.

## Out of scope

Full persistence/hydration into GameState, SPE-1050 action choice integration, SPE-626 reimplementation.
