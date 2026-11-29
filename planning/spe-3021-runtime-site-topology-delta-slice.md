# SPE-3021 — Runtime site topology delta contract (slice 1)

| Field | Value |
|-------|-------|
| Linear | [SPE-3021](https://linear.app/spectranoir/issue/SPE-3021/runtime-site-topology-delta-contract) |
| Status | In Progress (Grok draft) |
| Scope | Pure deterministic runtime delta layer over immutable SPE-2932 base topology. Add node/edge, disable/reactivate edges, fail-closed, idempotent, effective read seam. No persistence (SPE-3022), no map reveal, no pathfinding. |
| Files | `src/domain/runtimeSiteTopologyDelta.ts`, `src/test/runtimeSiteTopologyDelta.test.ts` |
| Acceptance | Base immutable; deltas pure/deterministic/idempotent; targeted tests cover add/disable/reactivate/fail-closed. |
| Notes | Consumes SPE-2932 production graph. Downstream consumers read effective topology without hidden knowledge. |
