# Transport burden for material stores

[SPE-1074](https://linear.app/spectranoir/issue/SPE-1074) continues from `28a064bf`. In Fabrication, Material stores projects the load for the current stock of materials with an authored ID/form match. Bulk Electronic Parts have a light profile at 0.6 abstract mass units per unit. Total mass scales with inventory. The existing handling threshold applies to each unit. An empty load has zero mass, labor, and equipment requirements.

The market-to-Fabrication browser check sells all eight Electronic Parts, reloads empty stores, buys one bundle, and reloads the 0.6-unit load. The readout is a transport estimate. Moving cargo, charging labor, and assigning responder duties belong to their existing workflows. Finished Ritual Components retain their unknown weight.
