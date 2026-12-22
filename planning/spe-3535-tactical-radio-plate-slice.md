# SPE-3535 · Tactical Radio field demonstration

[Runtime visual binding](https://linear.app/spectranoir/issue/SPE-3535) under [Visual asset production](https://linear.app/spectranoir/issue/SPE-1449). Based on `b0c8dfa6705ac05f614295bc8605d5324001efab`. James approved this corrected CP artwork for production on 21 December 2026.

## Asset and scope

The approved `cp-tactical-radio-prop-v1` plate is an authored `prop` for equipment definition `tactical_radio`. The field operator illustrates use and conveys no identity, assignment, possession, transmission, or simulated event. Existing tracked stock controls when the card is present. The projection uses `projectVisualBinding` in `equipmentView.ts`. The item name, inventory controls and save schema remain unchanged. This narrow use leaves the broader SPE-3535 scope open.

`public/equipment/tactical_radio.png` is a 960 × 720 RGBA sheet of twelve 240 px cells, arranged four across in row order. Its SHA-256 is `b9973e77d73a85dce7ae1f174f906a6c53ca3796c0c3265b4e15ba3e0b8157b5`. The CP staff study uses motion from [Quaternius Universal Animation Library 2 Standard](https://quaternius.itch.io/universal-animation-library-2) under CC0 1.0. This attribution describes the source motion. No source rig is needed by the game.

## Playback and verification

In Equipment → Tracked equipment copies, the still and caption appear with the Tactical Radio. Play demonstration runs one cycle of about 2.93 seconds and can be stopped. Reduced motion retains the still. If the sheet fails, the figure is omitted and text and inventory actions remain.

Run `e2e/tactical-radio.spec.ts` with the existing Playwright harness. The test imports a campaign with zero then one radio through the normal transfer interface. It checks the packaged bytes, both viewport sizes, all twelve frame positions, manual stop, completion, persistence across reload, reduced motion and an aborted image request. The fixture makes no change to default stock. The view tests cover one and two units plus unrelated gear.
