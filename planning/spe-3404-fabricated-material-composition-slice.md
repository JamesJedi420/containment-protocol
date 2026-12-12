# Fabricated equipment material provenance

[SPE-3404](https://linear.app/spectranoir/issue/SPE-3404) builds on the paid-input receipt in [PR #5286](https://github.com/JamesJedi420/containment-protocol/pull/5286), base `35cdb585`.

On Fabrication completion, copy the validated, marked paid rows onto the finished lot. Equipment already verifies the instance's lot, recipe, definition, grade and week. Downstream consumers can call `getEquipmentInstanceBatchInputs(state, instanceId)` for the historical material IDs, labels, forms and whole-batch quantities. An absent result means composition is unproven. The originating lot supplies the same composition for each copy and retains it when an item is returned.

In Equipment, a stored copy shows its batch inputs beside its existing provenance. The Fabrication browser regression buys a compatible pellet, completes Ritual Components, tracks a copy from the finished lot, and reloads Equipment. Domain coverage compares resin and pellet batches of the same definition, changes a catalog lookup, checks hydration and returns a copy to its lot. Material effects, batch quality and per-unit allocation belong to their respective owners.
