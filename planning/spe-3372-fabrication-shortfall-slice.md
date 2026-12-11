# Fabrication material shortfalls

[SPE-3372](https://linear.app/spectranoir/issue/SPE-3372) owns the processed-material contract under [SPE-1056](https://linear.app/spectranoir/issue/SPE-1056). This slice corrects the quantity shown when the player holds part of a recipe input.

On base `a9fec9a1`, `getMissingRecipeMaterials` in `src/data/production.ts` identified each insufficient input but returned its full cost. Fabrication now subtracts stock from that cost for the Missing line. The Materials line and queue settlement use the full input quantity.

To reproduce in a fresh campaign, open Fabrication and queue one Ward Seal Batch and two Warding Kits. One Warding Resin remains. Warding Kits requires two resin, shows one missing, and its queue button is disabled. Reloading preserves all three orders and the same blocker.

The remaining SPE-3372 work includes authored material forms, deterministic compatible inputs, and recording resolved inputs in queue and event snapshots. This display correction establishes only the shortfall for exact-ID recipes.
