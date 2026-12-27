# SPE-1354 Weekly coaching assignments

[SPE-1354](https://linear.app/spectranoir/issue/SPE-1354) owns weekly review, with James Dye as the Linear owner. `CP-SHIP-1125-POST5113-1354` assigns Codex session `01a21474-ce64-7763-8d67-0a7d17102506` the coaching-capacity cue on `codex/spe-1354-weekly-coaching-assignments`. SPE-3752 returned ready at 20:47:57 UTC on November 25, 2026, on named MSI main `64eb9d53c08ce6d5e6c6a13a092373fcfa819dc8` with an empty open and draft PR inventory.

At that base, the `assignInstructor` action in `src/app/store/gameStore.ts` records `agent.instructor_assigned` after a successful assignment. In Latest Report, the existing completed-report interval bounds the historical assignments. The report shows up to three instructors, each with their latest assignment and its record reference. Training Division owns live coverage and opens to Instructor Assignments through its existing advanced view. The report acknowledges a quiet week or missing close history.

The five paths are `src/features/operations/frontDeskView.ts`, `src/features/operations/FrontDeskPage.tsx`, `src/features/operations/FrontDeskPage.test.tsx`, `e2e/weekly-coaching.spec.ts`, and this note. Verify close-marker boundaries, the detail cap, quiet and incomplete history, and the actual queue, assign, week-close, reload, and unassign workflow. The browser fixture supplies an eligible instructor through the existing import path. Player actions create the assignment events. SPE-3348 selects validation. Simulation, schema, persistence, Needs Attention, dependency management, and Trigger.dev retain their existing owners. Other weekly review acceptance remains under SPE-1354, which stays In Progress. Release is separately serialized.

## Keyboard arrival at Instructor Assignments

[Lane A reservation](https://linear.app/spectranoir/issue/SPE-1354#comment-fd466911-48eb-4d08-a426-bba0318eb740) covers the report's coaching link, its Training Division destination, and focused tests on `codex/latest-report-coaching-focus` from clean MSI main `24a4d69451c20c7ebb4906cadb940a390abe94fc`. SPE-3752 returned ready with the independent #5128 owner hold.

New same-tab navigation from the report focuses **Instructor Assignments**. The next Tab reaches the existing instructor controls. The advanced Training Division URL still opens its existing panels, with ordinary focus for direct entry and history traversal. The browser scenario verifies the actual queue, assignment and week close, uses Enter to follow the report link, and tabs into the live Unassign action. It follows the report link again after reload and checks the historical assignment is still recorded. Source and acceptance review are direct because the evidence is small. SPE-1354 remains In Progress.

## Recorded instructor hires

The [SPE-1354 intake reservation](https://linear.app/spectranoir/issue/SPE-1354#comment-434fd6dc-0134-4762-9c57-31d0b70e7372) covers the same five paths from `60660a5a916161160efa0ec3d8d63b06666ae1d8`. Recruitment writes an instructor to staff and emits `agent.hired` in `src/domain/sim/hire.ts`. Latest Report shows up to three of the most recent corroborated hires from the completed week, with record IDs and a count for overflow.

The event must identify an instructor and match the staff key, role and name. Conflicting records, missing close markers and recognizable import substitutes leave history incomplete. A quiet week has no recorded instructor hires. The report cannot recover evidence already discarded during import. A hire alone establishes neither present coaching duties nor a free training slot. Use **Review instructor assignments** to inspect current coverage in Training Division. Field-agent hiring, support staff and coaching assignments retain their existing boundaries.

The controlled browser case in `e2e/weekly-coaching.spec.ts` supplies an eligible candidate. Hire through Recruitment, advance the week, compare the report with the saved event and staff record, reload, then use Enter to reach Instructor Assignments. Check the next quiet week separately. This case does not establish natural candidate frequency.
