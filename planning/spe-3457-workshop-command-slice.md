# Case-associated workshop commands

Codex owns the [SPE-3457 command surface](https://linear.app/spectranoir/issue/SPE-3457) on `codex/spe-3457-workshop-commands`, based on `6cbf2449`. The Operations Desk workshop page now offers the current case action, its rejection reason and the queued order’s position. SPE-1096 owns the mandate. SPE-1028 owns the effort and processing rules.

The case-001 submission path uses Mina’s mandate, live routing and the canonical queue write. Move-to-front requires the same case, a priority grant, a matching queued order, coordinated departments and an eligible queue ahead of it. Both actions recheck current state on dispatch. Existing active and paused orders and week-close receipts retain their normal lifecycle.

The routing tests start a new campaign and commission the required departments through completed construction. The Chromium test exercises activation, submission, queue movement, reload and denied keyboard input on the existing workshop pages. It imports one pre-existing competing order to exercise a queue position beyond first. The original SPE-1028 parent remains open.
