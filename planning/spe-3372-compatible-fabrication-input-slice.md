# Compatible binder for Ritual Components

[SPE-3372](https://linear.app/spectranoir/issue/SPE-3372) owns this follow-up to [the shortfall fix](spe-3372-fabrication-shortfall-slice.md). The Fabrication page and queue command resolve the binder against the same canonical catalog and stock. The recipe keeps its two Occult Reagents, funding cost, duration and output. Other recipes continue to require their authored IDs. The [schema registry](../SCHEMA_REGISTRY.md#resolved-fabrication-inputs-spe-3372) describes selection and persistence.

The browser regression sells the starting resin, confirms the order is blocked, buys one pellet, and queues one Ritual Components order. The player sees the two reagents and one pellet debited, the order lists both inputs after reload, and the depleted stock blocks another order. Domain coverage exercises preferred-stock selection, denied settlement, malformed authoring and a recipe change between enqueue and reload.

Downstream prerequisite production and batch provenance remain with SPE-3373 and SPE-3374.
