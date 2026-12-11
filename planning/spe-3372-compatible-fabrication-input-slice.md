# Compatible binder for Ritual Components

[SPE-3372](https://linear.app/spectranoir/issue/SPE-3372) owns this follow-up to [the shortfall fix](spe-3372-fabrication-shortfall-slice.md). The Fabrication page and queue command resolve the binder against the same canonical catalog and stock. The recipe keeps its two Occult Reagents, funding cost, duration and output. Other recipes continue to require their authored IDs. The [schema registry](../SCHEMA_REGISTRY.md#resolved-fabrication-inputs-spe-3372) describes selection and persistence.

The browser regression sells the starting resin, confirms the order is blocked, buys one pellet, and queues one Ritual Components order. The player sees the two reagents and one pellet debited, the order lists both inputs after reload, and the depleted stock blocks another order. Domain coverage exercises preferred-stock selection, denied settlement, malformed authoring and a recipe change between enqueue and reload.

Downstream prerequisite production and batch provenance remain with SPE-3373 and SPE-3374.

## Material catalog acceptance

All six authored IDs were unique at the shortfall and compatible-input baseline. A duplicate Warding Resin definition could still make lookup use the first row and starting inventory use the last. The catalog now rejects that conflict before either consumer runs, naming the duplicate ID. Its six definitions also validate physical form, fabrication eligibility, display text and starting quantity against the [authoring contract](../SCHEMA_REGISTRY.md#resolved-fabrication-inputs-spe-3372).

The [catalog and settlement tests](../src/test/compatibleFabricationInputs.test.ts) cover conflicting definitions, the five legacy balances, deterministic replay and the paid receipt across reload and completion. The [Fabrication browser check](../e2e/fabrication-compatible-input.spec.ts) exercises the market purchase, shortage, debit and restored receipt through player controls.
