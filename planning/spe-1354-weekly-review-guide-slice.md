# SPE-1354 weekly review guide

[SPE-1354](https://linear.app/spectranoir/issue/SPE-1354) owns player-facing weekly review. [Lane A claim CP-LANE-A-AFTER-5122-6B32](https://linear.app/spectranoir/issue/SPE-1354#comment-4d2cd489-30ca-4054-9022-82d0a5b7c64e) reserves the documentation slice on `codex/weekly-review-guide` from named MSI main `6b32f0b89928d04917e00920b63ce0351eb431c3`. SPE-3752 returned ready with a complete empty open and draft PR inventory.

The November 20 acceptance calls for compact weekly framing across staff, risks, relationships, and unresolved cases. The existing first-run guide describes strategic success. Add a short walkthrough of the shipped **Latest Report** with those four questions, next decisions, and the distinction between a quiet record and unavailable history. Keep the guide grounded in the current Front Desk and full report routes.

Use these anchors at the recorded base revision and recheck them on later revisions.

- `FrontDeskPage` renders the summary and navigation, the funding shortcut when funding changes, and the relationship shortcut and comparisons when qualifying records exist. [Summary and navigation](https://github.com/JamesJedi420/containment-protocol/blob/6b32f0b89928d04917e00920b63ce0351eb431c3/src/features/operations/FrontDeskPage.tsx#L1645-L1669) · [Funding](https://github.com/JamesJedi420/containment-protocol/blob/6b32f0b89928d04917e00920b63ce0351eb431c3/src/features/operations/FrontDeskPage.tsx#L1700-L1733) · [Relationships](https://github.com/JamesJedi420/containment-protocol/blob/6b32f0b89928d04917e00920b63ce0351eb431c3/src/features/operations/FrontDeskPage.tsx#L1862-L1908).
- `buildLatestReportView` projects recorded weekly changes and current unresolved cases. [Front Desk projection](https://github.com/JamesJedi420/containment-protocol/blob/6b32f0b89928d04917e00920b63ce0351eb431c3/src/features/operations/frontDeskView.ts#L1726-L1767).
- `ReportDetailPage` loads the selected historical report by week from the route. [Report detail](https://github.com/JamesJedi420/containment-protocol/blob/6b32f0b89928d04917e00920b63ce0351eb431c3/src/features/report/ReportDetailPage.tsx#L35-L49).

Check the guide against the current labels, projection and focused Front Desk tests. SPE-3348 selects repository validators. The reservation covers only this slice record and `docs/first-run-week-loop.md`. SPE-1354 remains In Progress for broader weekly review acceptance.

## Keyboard entry to the completed report

Lane A reservation `CP-LANE-A-AFTER-5137-0CCB336` uses `codex/latest-report-dossier-focus` from clean MSI main `0ccb3360d06cfd4d1ea3c509af875129d3c4b24a`. SPE-3752 returned ready with the sole open PR #5128 held by Agent P. The approved weekly review distinguishes recorded outcomes from current unresolved work. From the Front Desk, the **Week N** link focuses the existing **Weekly report dossier** and provides the selected week as its accessible description. Tab continues to the first report control. Historical navigation, Back, direct entry, and report data keep their existing behavior.

`src/features/report/ReportFeature.test.tsx` covers the directed entry and the previous-week link. `e2e/a11y-keyboard-landmarks.spec.ts` checks the browser focus and selected week after normal week closes and reload, then checks Tab, previous-week navigation and Back. This verifies browser focus and accessible description.

Implementation anchors at `babaff79d9afb267a06d5c2b5305877c76556970` are the [Latest Report link](https://github.com/JamesJedi420/containment-protocol/blob/babaff79d9afb267a06d5c2b5305877c76556970/src/features/operations/FrontDeskPage.tsx#L1675), the [fresh-navigation focus effect](https://github.com/JamesJedi420/containment-protocol/blob/babaff79d9afb267a06d5c2b5305877c76556970/src/features/report/ReportDetailPage.tsx#L55), and the dossier’s [description reference](https://github.com/JamesJedi420/containment-protocol/blob/babaff79d9afb267a06d5c2b5305877c76556970/src/features/report/ReportDetailPage.tsx#L101) and [visible week label](https://github.com/JamesJedi420/containment-protocol/blob/babaff79d9afb267a06d5c2b5305877c76556970/src/features/report/ReportDetailPage.tsx#L169). Recheck those anchors when the linked files change.

## Keyboard entry to the report archive

[Lane A reservation `CP-LANE-A-AFTER-5142-8DA00DB9`](https://linear.app/spectranoir/issue/SPE-1354#comment-07b39108-ad2a-4f61-b438-49d634842ef5) uses `codex/latest-report-archive-focus` from clean synchronized MSI main `8da00db92ea590179af3c247424ba0187e1b4e55`. SPE-3752 returned ready with the independent Agent P hold on #5128. SPE-1354 remains In Progress.

The first-run guide directs players to **Latest Report → All reports** to browse past weeks. On fresh navigation from that link, `ReportPage` focuses the existing **Weekly reports** list. Tab reaches the newest completed week. With no completed weeks, focus goes to the existing guidance on advancing a week. At this slice's revision, browser Back and Forward focused the main landmark. [First-run guide](../docs/first-run-week-loop.md#review-the-completed-week)

`ReportFeature.test.tsx` checks both archive states and direct entry. The Chromium test follows the Front Desk link before and after two normal week closes, opens the newest dossier with the keyboard, and checks history focus and page errors. The archive uses an explicit list role so WebKit can expose the list even when the stylesheet removes its markers. Browser validation used Chromium. [WebKit list heuristics, retrieved November 27, 2026](https://bugs.webkit.org/show_bug.cgi?id=134187)

The source and test anchors describe `d5c31a55a6cdf18b4e659dcafea111c752c8dc33`. Refresh them when these files change. SPE-3348 selects repository validators. [Front Desk shortcut](https://github.com/JamesJedi420/containment-protocol/blob/d5c31a55a6cdf18b4e659dcafea111c752c8dc33/src/features/operations/FrontDeskPage.tsx#L1666-L1676) · [ReportPage focus and empty guidance](https://github.com/JamesJedi420/containment-protocol/blob/d5c31a55a6cdf18b4e659dcafea111c752c8dc33/src/features/report/ReportPage.tsx#L10-L33) · [Archive list semantics](https://github.com/JamesJedi420/containment-protocol/blob/d5c31a55a6cdf18b4e659dcafea111c752c8dc33/src/features/report/ReportPage.tsx#L98-L105) · [Component cases](https://github.com/JamesJedi420/containment-protocol/blob/d5c31a55a6cdf18b4e659dcafea111c752c8dc33/src/features/report/ReportFeature.test.tsx#L76-L112) · [Chromium acceptance](https://github.com/JamesJedi420/containment-protocol/blob/d5c31a55a6cdf18b4e659dcafea111c752c8dc33/e2e/a11y-keyboard-landmarks.spec.ts#L101-L140)

## Restore keyboard focus after reviewing the completed week

[Lane A reservation CP-LANE-A-MSI-AFTER-5179](https://linear.app/spectranoir/issue/SPE-1354#comment-8e118a56-c3cd-4e30-bad5-202f95ffdc66) uses `codex/latest-report-return-focus` from clean named MSI main `c748133c7452ea9a399a28624e3a920864c122d8`. SPE-3752 returned ready with zero open PRs including drafts. SPE-1354 remains In Progress.

On the exact deployed base, Chromium advanced a normal week and pressed Enter on **Week 1** under **Latest report**. The dossier received focus. Browser Back focused the main landmark even though the original report link was available. The Front Desk now passes its existing router entry key with the dossier intent. On a history return, the shell restores the report link when both its originating entry and rendered destination match. The existing main-landmark fallback covers an unmatched entry or a changed or missing opener.

The Chromium landmark regression verifies a normal week close, entry from the report link, navigation to the previous week, browser Back to the exact opener, Forward, and return via the in-app Back button. Enter then reopens the report from restored focus. The report component test covers fresh entry and previous-week navigation. Report data, archive navigation, and historical dossier focus remain outside this boundary.

## Restore keyboard focus after browsing the report archive

[Lane A reservation CP-LANE-A-MSI-AFTER-5180](https://linear.app/spectranoir/issue/SPE-1354#comment-9398ab86-7c31-4ef7-b517-3f4c99e6cf6f) uses `codex/latest-report-archive-return-focus` from clean named MSI main `2a7dacf6fde69f0965debcba28788b5f9a0379ed`. SPE-3752 returned ready with no open or draft PRs. SPE-1354 remains In Progress.

On the deployed base, Enter on **Latest Report → All reports** focuses the empty archive guidance, then browser Back leaves focus on the main landmark. The shortcut now carries the router entry that opened the archive, and the shell focuses that exact shortcut when Back returns to its entry. Other links to the same archive, Forward, and history without a matching opener retain the main-landmark fallback.

The Chromium regression covers empty and populated archives, browser and in-app Back, Forward, and Enter to reopen from restored focus. It also verifies the separate **Recent Reports / Events → All reports** path keeps the usual return behavior. The report component tests cover archive entry and direct navigation. Report data, archive-to-dossier focus, and campaign state are outside this slice.

## Keyboard focus after selecting another report week

[Lane A reservation CP-LANE-A-MSI-AFTER-5182](https://linear.app/spectranoir/issue/SPE-1354#comment-01b262d6-2002-47bf-85e0-e9263bd0cc51) uses `codex/report-dossier-week-link-focus` from clean MSI main `b28cd2ccbd04e7389940e35fb8dbea402ff43cd9`. SPE-3752 returned ready with a complete empty open PR inventory. SPE-1354 remains In Progress.

On that deployed revision, Chromium closed two normal weeks, opened **Latest Report → Week 2**, and pressed Enter on **Previous week (1)** and **Next week (2)**. Each link opened the right report and left focus on the document body. `ReportDetailPage` now marks those two links and focuses the existing dossier region on fresh navigation, where its accessible description identifies the selected week. The component and Chromium regressions verify both directions. The Chromium path also checks that Tab reaches the first dossier control and that browser history still follows the shell's established focus behavior. Report data, destination URLs, and browser-history restoration are outside the slice. SPE-3348 selects repository validators.

## Keyboard arrival from a report archive row

[Lane A reservation CP-LANE-A-MSI-AFTER-5183](https://linear.app/spectranoir/issue/SPE-1354#comment-7c96c717-c52c-4a56-9aea-e603c1af8ee9) uses branch `codex/report-archive-dossier-entry-focus` from clean named MSI main `60788b36a315914264196dd190351e20c4e65b20`. SPE-3752 returned ready with an empty open PR inventory, including drafts. SPE-1354 remains In Progress.

On the deployed base bundle, closing two normal weeks and pressing Enter on either week in All reports opened the correct dossier but left focus on the document body. The dossier now recognizes the archive row's existing navigation intent on fresh arrival. The Chromium scenario checks both accessible week descriptions, focus on the dossier and Tab to its first control. It also checks exact opener restoration through browser and shell Back and the established focus on main during browser Forward. SPE-3094 supplies the predictable-focus contract. SPE-3348 selects validators. The slice covers the report detail, the existing Chromium scenario and this record. History restoration logic, routes, report content, persistence and simulation are outside its boundary. Acceptance mapping and pre-ship review are direct because the evidence is small.

## Keyboard arrival from the week-close announcement

[Lane A reservation CP-LANE-A-MSI-AFTER-5187](https://linear.app/spectranoir/issue/SPE-1354#comment-1c40e3b3-4729-4c3b-8453-600f08c249bc) uses `codex/week-close-report-entry-focus` from clean named MSI main `a94b76214691ba4e378c488e3bd3705432d1746c`. SPE-3752 returned ready with an empty open and draft inventory. SPE-1354 stays In Progress for broader weekly review. [SPE-3094](https://linear.app/spectranoir/issue/SPE-3094) supplies the predictable-focus contract.

On the exact public #5187 bundle, Tab and Enter on **Open week 1 report** opened the correct dossier and left focus on the shell link. The announcement now carries a route-state intent. The existing dossier focus effect accepts it on fresh navigation. The Chromium regression closes two weeks using the existing shell action and checks the focused announcement, Tab and Enter, the selected week description, the next Tab, and browser Back and Forward. Scope covers the announcement link and fresh dossier focus. History restoration, the persistent topbar report link, report contents, save state, and simulation retain their existing owners. SPE-3348 selects validators. The small diff and evidence checks are direct.

## Keyboard arrival from the topbar Weekly report link

[Lane A reservation CP-LANE-A-MSI-AFTER-5188](https://linear.app/spectranoir/issue/SPE-1354#comment-48d15a28-9257-4256-92d6-9c716f57159d) covers `codex/topbar-report-dossier-focus` from clean MSI `main` at `6fa7813375cda9cdcca3aa91bfde3980a5d255ca`. SPE-3752 returned ready with zero open PRs, including drafts. SPE-1354 remains In Progress for broader weekly review.

On the exact public #5188 bundle, after an ordinary week close, pressing Enter on **Weekly report for week 1** opened the correct dossier and left focus in the topbar. The link now shares the announcement's shell navigation intent when a completed dossier is available. Fresh entry focuses the existing dossier, with the week as its accessible description. The next Tab reaches the first dossier control. The Chromium regression also checks entry into the archive before the first close and ordinary browser Back and Forward. The change uses existing report data and navigation, and makes no campaign or persistence changes. SPE-3348 selects validators. The small diff and evidence checks are direct.

## Keyboard arrival in the empty archive from the topbar

[Lane A reservation CP-LANE-A-MSI-AFTER-5189](https://linear.app/spectranoir/issue/SPE-1354#comment-3ba29f14-70eb-47c1-8ef1-df59385bf169) uses `codex/topbar-report-archive-focus` from clean MSI `main` at `a5663968351b7fefb4463aca9d2710df9afbbe1f`. SPE-3752 returned ready with zero open PRs, including drafts. SPE-1354 remains In Progress for broader weekly review. SPE-3094 supplies the predictable-focus contract.

On the exact public #5189 build, Tab and Enter on **Weekly reports** opened the empty archive before the first week close and left focus on the topbar link. `ShellStatusBar` now sends a shell archive intent and `ReportPage` uses its existing archive focus effect on fresh entry. The Chromium regression checks focus on the existing empty guidance, ordinary Back and Forward, and entry to the completed dossier after a normal week close. This slice covers fresh arrival. Report content, history restoration, saves, and simulation are outside the boundary. SPE-3348 selects validators.

The original attempt stopped at the required dependency audit and released its reservation. [SPE-3785](https://linear.app/spectranoir/issue/SPE-3785) restored the full audit on `f207ed978c7b7128a24bb64b2b93f4346c4843d5`. Public Chromium reproduced the same keyboard gap on that exact automatic Pages release. [CP-LANE-A-MSI-AFTER-5191](https://linear.app/spectranoir/issue/SPE-1354#comment-833313fe-81d8-4d97-a727-fc36b59b923f) resumed the preserved patch on the repaired main after SPE-3752 returned ready with zero open or draft PRs.

## Return to the topbar Weekly reports link

[Lane A reservation CP-LANE-A-MSI-AFTER-5198](https://linear.app/spectranoir/issue/SPE-1354#comment-c15afef0-630b-4fe7-96d1-cc8dc851f433) covers `codex/topbar-empty-report-return-focus` from clean named MSI main `750e08bccee0fcaa15a086babac5cc069f532792`. Live SPE-3752 returned ready with zero open and draft PRs. SPE-1354 remains In Progress. SPE-3094 supplies the predictable-focus requirement.

On the exact public base, Enter on **Weekly reports** from Operations Desk and Agents focused the empty archive. Browser Back focused the main landmark. The topbar link now records the originating router key, and the shell's existing report-return handler restores the link when Back reaches that entry and the link still targets the archive. The regression checks browser Back on Operations Desk and in-game Back from Agents, followed by Enter to reopen the archive. The scope is keyboard focus on the empty archive round trip.

## Return keyboard focus from a completed dossier to the persistent topbar link

[Lane A reservation CP-LANE-A-MSI-AFTER-5199](https://linear.app/spectranoir/issue/SPE-1354#comment-df0d4391-2ebc-4786-b0d7-0ac336c01566) covers `codex/topbar-completed-dossier-return-focus` from clean MSI main `07773eb7199adf982f40a0ba73866e9872e3c0cd`. SPE-3752 returned ready with zero open PRs including drafts. SPE-1354 remains In Progress. [SPE-3094](https://linear.app/spectranoir/issue/SPE-3094) requires predictable focus restoration.

On the deployed baseline, Chromium advanced a week and opened **Weekly report for week 1** with Enter. The dossier received focus, then Browser Back focused the main landmark on both Operations Desk and Agents. The persistent link now supplies its router entry key, and the shell restores focus when the report and origin still match. The browser regression covers Browser Back, Forward, in-game Back, Enter to reopen, and main-landmark fallback if a later week changes the topbar destination. The transient week-close announcement and the empty archive retain their existing navigation contracts. The small evidence checks are direct. SPE-3348 selects repository validators.

## Synchronize the weekly report archive test with Operations Desk

[Lane A reservation CP-5200-COVERAGE-RECOVERY](https://linear.app/spectranoir/issue/SPE-1354#comment-e0b08681-0302-4627-a25b-97a5b42eb6a7) covers `codex/weekly-report-coverage-readiness` from clean MSI main `911df3295ea4113b27c808a91b2b820f50e2abb8`. SPE-3752 returned ready with zero open PRs including drafts. SPE-1354 remains In Progress.

[Main Coverage for PR #5200](https://github.com/JamesJedi420/containment-protocol/actions/runs/46861054899/job/143390143679) timed out waiting for the **Latest report** region before opening a report. At that revision, `ReportFeature.test.tsx` began its role lookup while the real application could still be loading the lazy Operations Desk module. The unmodified case passed in isolation under coverage. A controlled local V8 coverage run with a 1.7-second module delay reproduced the lookup failure. With the same delay and an explicit wait for that module inside React `act`, the test passed its existing assertions. The single-test experiment leaves the full-suite coverage thresholds in place and does not establish aggregate coverage.

The archive tests now wait for the Operations Desk module before the first role query. They still exercise real application routes, Enter, archive focus and the exact opener on Back. The existing browser coverage exercises the production route entry and completed report return. The recovery changes only test setup and this record. Full coverage uses `npm run coverage:ci` with the existing thresholds. The diagnostic comparison and audit were direct given the small change.

## Reopen the weekly report archive from the topbar

[Lane A reservation CP-LANE-A-MSI-AFTER-5202](https://linear.app/spectranoir/issue/SPE-1354#comment-35a44564-e306-4ec0-8828-c3c98f09c028) covers `codex/weekly-report-archive-reentry-focus` from clean MSI main `f900e519199cb0dae23cf241e83c91885ec9bf50`. The live SPE-3752 preflight returned ready with zero open or draft PRs. The nine reserved branch diffs are disjoint. SPE-1354 remains In Progress for broader weekly review.

At that public revision, Enter on **Weekly reports** before the first week close focused the empty archive guidance. Pressing Enter on the link again left focus in the topbar and replaced the archive entry's original opener. Browser Back reached the Operations Desk but focused the main landmark. The topbar now focuses the archive's existing target when the link already points to the current destination. Keeping the entry preserves the original opener for Back. The existing Chromium scenario covers both activations, Back to the exact link, and the established Forward behavior. SPE-3094 governs predictable focus and history. SPE-3348 selects repository validators. The change is confined to archive navigation and focus.

[Independent review](https://github.com/JamesJedi420/containment-protocol/pull/5203#discussion_r4770426118) identified a missing Vitest regression. The [test path reservation](https://linear.app/spectranoir/issue/SPE-1354#comment-73a3d764-ecdf-4cdd-9890-70be1e63301c) adds the existing report suite. Its App router test verifies repeat Enter, the original archive entry, and Back to the exact topbar opener.

## Reopen the completed weekly dossier from the topbar

[Lane A reservation CP-LANE-A-MSI-AFTER-5203](https://linear.app/spectranoir/issue/SPE-1354#comment-18cd8332-f405-4089-bb10-0bd7fdd14468) covers `codex/weekly-report-dossier-reentry-focus` from clean named MSI main `920320329b30870b2f922482630fe7a2dfd68c1d`. Live SPE-3752 found zero open or draft PRs, and the checked reservations were disjoint. SPE-1354 remains In Progress for broader weekly review.

After a normal week close on that public build, the persistent topbar link opened the completed dossier and focused it. A second Enter replaced the dossier entry with itself as its origin. Focus stayed on the topbar link, and Back focused the main landmark. The topbar now focuses the existing dossier region when the link points to the exact current destination. The original history entry retains its opener for Back. The report router regression checks the entry identity. The Chromium scenario checks repeat Enter, Tab into the dossier, Back to the original opener, and the established Forward behavior. SPE-3094 supplies the navigation contract and SPE-3348 selects validation. The audit was direct given the small boundary.

## Return focus to the week-close announcement

Lane A uses `codex/week-close-report-return-focus` from `739c9cfcbc06629854651f4ff70dc15a933be6ff`. The PR-first preflight returned ready with draft #5214 on its independent hold.

On the deployed base, Enter on **Open week 1 report** focused the completed dossier. Browser Back restored Operations Desk but focused the main landmark while the announcement link remained available. The announcement now records its own opener and originating history entry. The existing shell report-return handler restores focus to that link when Back reaches the same entry and the link still targets the same report. If a later week close replaced the announcement, Back keeps the ordinary main-landmark focus.

The browser regression checks the existing announcement-to-dossier focus handoff, exact opener focus on browser and in-game Back, and the main landmark on Forward. The report router regression checks that a newer announcement never receives focus when returning from an older dossier.

## Recorded support coverage

[Lane A reservation](https://linear.app/spectranoir/issue/SPE-1354#comment-437cdd67-6778-40f0-9ee8-22f43fa46e31) covers the November 20 risk handoff on `codex/spe-1354-weekly-support-coverage` from MSI main `1f60bc0e40d39435bdd0d8a49686097370d6e53b`. SPE-3752 returned ready on named main and the isolated checkout. The separate weekly replay fixture and held raid files stay untouched.

In **Latest Report**, **Operational support** identifies up to three operations where the completed week’s support ran short. Review priorities on the Cases board before committing more teams. Check the full report for the actual outcome. A shortage alone does not establish why an operation ended a particular way, how much support remains today or whether the case is still open.

The projection matches the recorded shortage inside the report markers to its typed weekly note and case snapshot. The event and note must agree on a finite remainder from zero up to, but excluding, one support unit. A full unit would have covered the operation. Disputed records stay incomplete while independently supported cases remain visible. A quiet report means no recorded shortage. Imported history can only be checked as loaded. The existing support campaign exercises ordinary week close, reload and keyboard arrival at triage from controlled inputs. The maintenance campaign checks the quiet report before and after reload. At `d91e167e`, the Week 1 marker counts 13 notes through status upkeep. Week 2 post-incident follow-on and payout notes bring the report to 15. Reload reconciles the marker to 15. Only verified review notes following the recorded upkeep boundary can explain this difference. Both counts require the follow-on kind to match its token and the payout to use a known reward branch and the producer’s ordered credit kinds. Missing case snapshots or unexplained note counts leave quiet coverage unverified. Support allocation, forecasts, save policy and the broader SPE-1354 acceptance remain with their existing owners.
