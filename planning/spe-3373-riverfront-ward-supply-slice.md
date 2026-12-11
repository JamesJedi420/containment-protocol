# Riverfront incident supply request

[SPE-3373 decision](https://linear.app/spectranoir/issue/SPE-3373#comment-2efdebde-1f5c-4e9a-b76a-fcca91f9fe1c) · Base `a91ee4af`

The player can request one Ward Seal Batch from Fabrication for the live Eclipse Ritual at the Riverfront (`case-003`, `mixed_eclipse_ritual`). Ward Seals support ritual missions. The supply request is fulfilled when Fabrication accepts its order. The field team, deadlines and mission outcome continue under the existing mission rules.

When resin is short, Procurement and Logistics can reserve one Pressed Sealant Pellet and process one Warding Resin. The existing batch consumes the resin and one Occult Reagent. The commissioned workshop, current stock and existing finalization records govern submission. Stocked recipes continue to use the ordinary Queue action. Earlier saved finalization cases retain their original closure behavior.

## Verification

- In a fresh campaign, use operations and the market to reach the shortfall. From Fabrication, activate the workshop, submit the request and reload. Check the held pellet and the visible workshop order.
- Advance the week. Check the batch receipt, one production start, its matching case queue ID, the reagent debit and the open incident after reload.
- Import the existing saved-case fixture. Check the legacy finalization case closes on enqueue and reload preserves its single order.
- Check denial preserves the original state and that resolving the mission with a pellet still reserved releases it through the existing cancellation path.
