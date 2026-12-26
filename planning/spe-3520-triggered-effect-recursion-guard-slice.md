# SPE-3520 — Triggered-effect recursion guard (slice 1)

[SPE-3520](https://linear.app/spectranoir/issue/SPE-3520/triggered-effect-recursion-guard-and-execution-chain-budget) owns trigger-chain lineage, recursion protection, bounded termination and the reason contract under [SPE-1033](https://linear.app/spectranoir/issue/SPE-1033/anomaly-interaction-and-effect-system). Base main `db0575cb`.

## Boundary

`src/domain/triggeredEffectRecursionGuard.ts` is a pure decision contract. It reworks the unmerged draft at commit `210211cf` on the Grok SPE-3520 branch, which matched a real re-trigger as an already-consumed step and so allowed loops. The contract is described in the SPE-3520 section of `SCHEMA_REGISTRY.md`.

This slice adds no effect executor, event-bus change, `GameState` field, save field, stacking or duration rule, or UI. SPE-2206 stays canceled.

## Decisions

- **Unique deliveries.** A redelivery and a genuine re-trigger differ only by delivery ID, so the triggering runtime must supply one. The guard cannot infer it.
- **Refused calls do not halt a chain.** Malformed, mismatched or parentless steps return `rejected`. Treating them as termination would let a stray step from one chain stop another.
- **One root per chain.** Only the first step may have a null parent. A later step without a parent is refused, because dropping lineage would hide a cycle. An event that triggers several effects is modeled as the root step, with those effects as its children. A new chain is only for an event that no chain step caused; otherwise a loop would get a fresh budget each time.
- **A cycle halts the whole chain.** Valid siblings survive only if they were proposed before the looping step, so callers must propose steps in a deterministic, authored order.
- **Required budget.** There is no default, so no universal cap can silently shorten authored content.
- **Authored repeats.** Every repeating member of a cycle must carry its own limit. Who may author one stays with SPE-1033 and SPE-742.

## Evidence

`src/domain/triggeredEffectRecursionGuard.test.ts` covers the issue's required cases that a pure contract can prove. Its replay cases use a synthetic queue, which does not establish gameplay use.

## Deferred

SPE-3520 stays open. Its completion rule needs canonical anomaly/effect execution, and main has no such executor. The SPE-1033 integration must:

- mint delivery IDs deterministically and pass stable effect, source and target references;
- keep every caused step in its causing chain, and propose steps in a deterministic, authored order;
- commit an effect and its returned chain state together, so a crash between them cannot apply it twice;
- prove that later termination leaves committed effects in place, and that lineage stays out of player-facing views;
- persist chain state only if a chain can outlive one resolution, with hydration and `SCHEMA_REGISTRY.md` updates in that slice;
- keep authored budgets in the hundreds or validate stored state once per resolution, because every decision re-reads the whole chain.

Two scope items of the issue also remain open:

- connect `findStaticTriggerCycle` to a real authoring validator (SPE-742), which must also handle several cycles in one graph, because the function returns only one;
- expose lineage and termination reasons through existing debug or telemetry surfaces.
