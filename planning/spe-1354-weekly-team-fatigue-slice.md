# SPE-1354 Week-close team fatigue

[SPE-1354](https://linear.app/spectranoir/issue/SPE-1354) owns the weekly review. James Dye owns the Linear issue. Claim `CP-SHIP-1125-POST5114-1354` assigns Codex the week-close staffing cue on `codex/spe-1354-weekly-team-fatigue` over named MSI main `9221941dc0952a77d94083289ab5dada72fcab2c`. SPE-3752 returned ready at 21:48 UTC on November 25, 2026, with zero open or draft PRs. SPE-1354 remains In Progress.

At that base, `buildReports` in `src/domain/sim/advanceWeek.ts` captures team fatigue in `WeeklyReport.teamStatus`. Latest Report shows up to three teams recorded as strained or critical, ordered by reported average fatigue. Starter squads have IDs that the player-created squad allocator cannot reuse. Where consecutive closed reports include the same starter squad, the cue shows both averages and links to its roster if the squad still exists. Player-created squad IDs can be recycled after deletion, so the cue shows their recorded average and links to the Teams overview for current staffing. The figures describe the roster at each snapshot. A change can reflect roster composition as well as changing fatigue. Individual recovery, causes, and deployment eligibility remain with their existing owners.

Verify the ordering and cutoff, missing or steady history, current-week imports, and squad deletion and recreation in `src/features/operations/FrontDeskPage.test.tsx`. In `e2e/weekly-team-fatigue.spec.ts`, import a fatigued roster into a quiet campaign, close two weeks, follow the roster link, send an agent to reserve, and reload. The game produces both reports and the roster change through player controls. SPE-3348 selects validation. Simulation, medical procedures, combat, event/save schemas, dependencies, Trigger.dev and SPE-3768 Needs Attention are outside the slice.

## Keyboard arrival at the current roster

Lane A reservation `CP-LANE-A-AFTER-5135-C181ED4` uses branch `codex/latest-report-team-roster-focus` from clean MSI main `c181ed4aa70633aa3b8782e5e7a63f1cf61387e0`. SPE-3752 returned ready with the sole open PR #5128 held by Agent P. The November 20 SPE-1354 acceptance calls for actionable fatigue consequences and a valid next decision. The existing **Check current roster** link focuses **Squad roster** on fresh navigation, and the next Tab reaches a roster member. If the current roster is empty and the player can restaff it, focus goes to the existing transfer selector. The Teams overview fallback and ordinary history navigation keep their existing behavior.

`src/features/teams/TeamDetailPage.test.tsx` checks direct entry, keyboard arrival for both roster states, and actual Back and Forward. `e2e/weekly-team-fatigue.spec.ts` checks Enter and Tab after real week closures, the existing **Send to reserve** action and the roster after reload, then uses the same historical report to restaff the emptied squad by keyboard. The report snapshot, current squad identity and mutation rules stay with their existing owners.

## Return to steady at week close

[Lane A reservation](https://linear.app/spectranoir/issue/SPE-1354#comment-a4ea9440-3494-47b8-8a39-3a5f7e97c206) `CP-LANE-A-SPE1354-20261226-1138-RECOVERY-CUE` uses `codex/spe-1354-weekly-fatigue-return` from MSI main `331f1fdff8fcfb98416d6acd52e1528582283fb2`. SPE-3752 returned ready with zero open or draft PRs. At this base, `buildWeeklyTeamFatigue` in `src/features/operations/frontDeskView.ts` hides a change from 27 strained to 19 steady just like an unchanged 19.

For SPE-1354’s staffing comparison, show **returned to steady** with both recorded averages only when the same starter squad was strained or critical in the immediately preceding completed report. Keep current pressure first, the three-row cap and the report link for overflow. Link directly only to an existing starter squad. The comparison describes team averages across two rosters and makes no claim about individual recovery or deployment eligibility.

Check quiet, incomplete, inconsistent, nonconsecutive and recycled records in `FrontDeskPage.test.tsx`. In `e2e/weekly-team-fatigue.spec.ts`, seed Green Tape at 23 alongside critical Night Watch. Use two ordinary week closes to produce 21 strained then 19 steady, reload and follow the current roster link by keyboard. SPE-3352 retains integrated acceptance.

### Reload evidence for a zero average

[Review finding on `2f7363ef`](https://github.com/JamesJedi420/containment-protocol/pull/5359#discussion_r5062089282) identified a limit in the stored comparison. At the base above, `sanitizeTeamStatus` in `src/app/store/runTransfer.ts` can load missing or invalid historical fatigue as zero and recompute the band. A genuine zero has the same representation. The overall roster average cannot verify a particular squad’s average.

When a previously pressured starter squad has a zero in the next completed report, show **Fatigue comparison unavailable** and keep the original report row. Only a positive steady average supports **returned to steady**. Check missing, null, nonnumeric, negative and genuine zero inputs through `hydrateGame`, including preservation of team identity, assignment and deployed recovery details. After the ordinary browser path, remove only Green Tape’s saved average in the isolated test campaign, reload, check the uncertainty message and open the report to verify the squad remains. No transfer or persistence change belongs to this slice.

## Combat Stim recovery at week close

[SPE-1354 reservation](https://linear.app/spectranoir/issue/SPE-1354#comment-8337e1ea-050d-4f86-90a0-1cb924f50fe3) covers a separate responder consequence alongside team fatigue. At [the base revision](https://github.com/JamesJedi420/containment-protocol/blob/79faaaaab3bf924d615006dcf8f36b2b311b6ab7/src/domain/combatStimWeekClose.ts#L40-L72), expiry ends overdrive after mission resolution. SPE-2829 owns the dose and expiry events. SPE-130 owns the later fatigue effects and overdrive lockout.

Latest Report pairs a unique activation with its later expiry inside the completed week. The recorded responder, case, instance, dose ordinal and expired overdrive source must agree. The cue shows up to three names and the debt recorded at close. A missing or disputed pair gives no cue for that responder. Absence makes no claim about a quiet week. Use the readiness link to check the current Operational snapshot before assigning work. No eligibility or current debt is inferred from the historical record.

Compare using a dose with deferring it on the same controlled assignment. Check raw and hydrated records, contradictory or duplicate evidence, and keyboard focus. The ordinary campaign in `e2e/combat-stim-recovery.spec.ts` checks the Week 8 report through reload before the two later recovery ticks. Browser execution requires separate clearance. No fatigue, equipment, injury, simulation or persistence rules change.
