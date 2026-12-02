# Weekly report archive return focus

[SPE-1354](https://linear.app/spectranoir/issue/SPE-1354) owns the player-facing weekly review. [SPE-3094](https://linear.app/spectranoir/issue/SPE-3094) supplies the existing predictable-focus contract. The Lane A reservation is [CP-LANE-A-MSI-AFTER-5181](https://linear.app/spectranoir/issue/SPE-1354#comment-8ba136af-3b06-4222-936c-a51b5a54d9b3). Branch `codex/report-archive-dossier-return-focus` starts at `c46a1109a8f50eaf917f03efaa4efdcf40eebbc0`.

On that deployed revision, closing two weeks and opening Week 2 from the archive with Enter moved to the dossier. Browser Back then focused the main landmark while the Week 2 row link was available. The existing archive-to-Front-Desk return shipped in #5181.

Archive row links carry the originating route key. The shell restores a rendered link whose destination matches the dossier when Back returns to that exact archive entry. Missing links retain the existing route-focus fallback. The browser regression closes two real weeks, checks browser Back and Forward for Week 2, uses Tab to reach Week 1, checks the in-game Back control, and verifies the existing Front Desk return.

The slice covers archive row return focus. Dossier-to-dossier links, report contents, simulation and campaign persistence are outside this boundary. SPE-1354 remains In Progress for its broader acceptance.

## Recent Reports archive keyboard round trip

[Lane A reservation CP-LANE-A-MSI-AFTER-5194](https://linear.app/spectranoir/issue/SPE-1354#comment-b8e89691-f166-48fe-8bfa-bb739bdfd561) covers `codex/recent-reports-archive-focus` from clean named MSI main `d22922dcd49cdc906e0595dd7cbaa90e33c35818`. Live SPE-3752 found zero open or draft PRs. SPE-1354 remains In Progress.

On the compiled base, Enter on **All reports** in **Recent Reports / Events** opened the report archive and browser Back focused the main landmark. That link now requests the existing archive focus and supplies its own opener identity. The shell restores the link only at its originating entry. The Chromium regression checks the empty guidance, the populated archive, browser Back and Forward, and keyboard reentry with Tab to the newest report. It also checks the separate **Latest Report** link and return path. Report data, campaign state and week resolution are outside this slice.
