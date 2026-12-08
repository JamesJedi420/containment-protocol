# SPE-3057 recruitment notice contextual routing

- Issue [SPE-3057](https://linear.app/spectranoir/issue/SPE-3057/recruitment-notice-contextual-routing), under [SPE-107](https://linear.app/spectranoir/issue/SPE-107/recruitment-markets-contract-quality-and-impressment-fallout)
- Executor Codex on MSI, branch `codex/recruitment-notice-routing`, based on `28a8d83822fe74a0363fc2f53b0b2e1c9e195608`

An initiated, refined, or confirmed scouting notice uses the candidate ID already carried by the event. Its Recruitment URL applies a candidate filter to the live board. The ID must match a candidate in the current board results who is still available and within their expiry week. The notice can open a confirmed candidate for inspection. The existing scouting and hiring controls continue to enforce their own eligibility.

Changing a board filter retains the target while the candidate still matches. Clearing the candidate filter retains the other board filters. A missing, expired, unavailable, or excluded candidate falls back to the ordinary board with any valid URL filters. Removing the stale target replaces the current URL so Back still returns to the prior view. Departure notices retain their general Recruitment link.

The route uses the existing player-visible notice, board projection, and candidate controls. The URL carries only the candidate ID. Scouting and campaign persistence continue through their existing owners. [SPE-3130](https://linear.app/spectranoir/issue/SPE-3130/recruitment-board-query-state-persistence) owns future preference restore and explicit-route precedence.

## Scouting notice smoke repair

Lane A claim `CP-SHIP-1125-POST5115` assigns Codex the smoke repair on `codex/scouting-notice-smoke-row` from named MSI main `2d2b1d5204fa14ad1394050dcc8763600b1fde04`. The SPE-3752 preflight returned ready with zero open or draft PRs. [SPE-2248](https://linear.app/spectranoir/issue/SPE-2248) is Done, and [PR #5076](https://github.com/JamesJedi420/containment-protocol/pull/5076) established the existing route.

[PR #5116](https://github.com/JamesJedi420/containment-protocol/pull/5116) opened later and covers a Cases test under SPE-1245. Its [release coordinator hold](https://linear.app/spectranoir/issue/SPE-1245#comment-396c3a68-add6-4429-b265-9e2f48193521) was verified against live GitHub. The refreshed SPE-3752 preflight returned ready for this independent repair with the hold in place.

In [main Playwright](https://github.com/JamesJedi420/containment-protocol/actions/runs/45711637041/job/139547256450), the test waited for Rowan Bennett’s notice, while the failure snapshot recorded a successful scout and a candidate link for Avery Hale. The Playwright retry passed in 5.4 seconds within the same workflow attempt. `e2e/cp-smoke.spec.ts` now reads the candidate name from the rendered Scout button’s row and clicks that same button, even if sorting moves it or another row has the same name. The smoke still sorts the live board, scouts on a narrow viewport, activates the matching notice with Enter, checks focus and the single matching candidate, and verifies Back restores the original sorted board. SPE-3348 selects validation. The repair is limited to the smoke and this evidence note.

## Focus after hiring from a notice

[Lane A reservation](https://linear.app/spectranoir/issue/SPE-3057#comment-c070a2af-c595-418b-b1bb-01765db28bab) covers the Recruitment page, its component test, the existing browser scenario and this record on `codex/recruitment-notice-hire-focus`, based on clean MSI main `f9fc1f7922cf38b120c74cc18f2aa27e750d4c97`. SPE-3752 returned ready with the independent #5128 owner hold.

Hiring from the notice removes the candidate and its focused Hire button. The page returns focus to the Candidate board heading when that action consumes the live target. Existing URL normalization restores the board, and Back retains the previous filters. The focus handoff requires a successful hire from the notice. The regression uses the existing scouting and hiring actions and checks the resulting board, focus and history by keyboard. The component test reproduced focus returning to the document body on the base. SPE-3057 remains In Progress and the parent SPE-107 retains its existing scope. Acceptance mapping and documentation review are direct because the evidence is small.

## Focus when reopening an unavailable scouting candidate

[Lane A reservation `CP-LANE-A-AFTER-5145-688196E5`](https://linear.app/spectranoir/issue/SPE-3057#comment-70570907-53fb-42ef-a5ac-c08b6ba6d4ef) covers `RecruitmentPage.tsx`, `e2e/cp-smoke.spec.ts` and this record on `codex/scouting-notice-fallback-focus` from clean MSI main `688196e5eefcdbd5ce9beb309cb5c9b4b1864b93`. SPE-3752 returned ready with the independent Agent P hold on #5128.

Activating a historical scouting notice for a candidate who is no longer available focuses the existing Candidate board heading. The existing fallback removes the stale candidate from the URL and restores the ordinary board. The Chromium smoke scouts and hires through the player UI, returns to the sorted board, reopens the same notice with Enter, and checks the fallback heading, candidate list and Back destination. On the compiled base it reached the ordinary board and failed at the heading-focus assertion. This slice covers explicit notice navigation and keeps the existing candidate resolution and filter behavior.

## Return focus after following a scouting notice

[Lane A reservation CP-LANE-A-AFTER-5152-FAC16FD](https://linear.app/spectranoir/issue/SPE-3057#comment-7ba0c27e-4b0a-4224-b0c0-e661b4d71d4b) uses `codex/scouting-notice-back-focus` from named MSI main `fac16fd1c104a85bd3abda15d45ed334e19c1076`. SPE-3752 returned ready with Agent P's independent #5128 hold as the sole open PR. SPE-3057 remains In Progress.

On the compiled base, activating a scouting notice by keyboard focused the relevant Candidate board. Browser Back restored the original sort and rows but left the notice unfocused. Recruitment now carries the source notice and board entry on the destination history entry, including when the existing router replaces the URL for a hired or unavailable candidate. Back returns focus to the original link when it is still present. The Chromium scenario checks Back, Forward, hiring, and repeated return from the historical notice fallback using normal player actions.

## Restore board focus on Forward to an unavailable scouting candidate

[Lane A reservation `CP-LANE-A-MSI-AFTER-5171`](https://linear.app/spectranoir/issue/SPE-3057#comment-ca17aff1-c6cc-43fe-90f1-3eb159c72c39) covers `codex/scouting-notice-forward-focus` from clean MSI main `9661bce0a7a25155153e4fc59068893e5d20cadf`. Live SPE-3752 returned ready with zero open PRs, including drafts. SPE-3057 remains In Progress.

On the compiled base, Forward from the original scouting notice returned to the ordinary board for the unavailable candidate but left the Candidate board heading unfocused. The focus effect now recognizes history traversal from the recorded source board entry to the notice destination, including after the existing stale-target URL replacement. Normal scouting, hiring, and repeat visits exercise the fallback in Chromium. The browser regression checks board focus and surviving rows on Forward and notice focus on Back.

## Keep the original Back destination after reopening an unavailable notice

[Lane A reservation CP-LANE-A-MSI-AFTER-5201](https://linear.app/spectranoir/issue/SPE-3057#comment-dc22637e-5e8e-4e71-b84e-0589d19183a8) covers `codex/repeated-scouting-notice-back` from clean named MSI main `bf554603f4a5d1e204ecd6aadd7d2841719df1c3`. SPE-3752 returned ready with zero open PRs, including drafts. SPE-3057 remains In Progress.

On the exact deployed base, Chromium followed a scouting notice after its candidate was hired. Pressing Enter on the same notice from its fallback added a second ordinary board entry. One Back remained on the ordinary board. Recruitment now replaces the fallback entry when the same notice is reopened and carries the original board key and notice link. The router and Chromium regressions verify one Back to the original sorted board and exact notice focus. Chromium also verifies Forward to the ordinary board and its heading. The existing notice resolver still determines the destination, and explicit filter edits and new notice destinations keep their existing behavior. SPE-3348 selects validators. Acceptance and documentation checks are direct because the diff is small.

## Return to an unavailable notice from Agency

[Lane A reservation](https://linear.app/spectranoir/issue/SPE-3057#comment-a855f2c9-5e91-4da6-bc45-ad6fb6acaea4) covers a local-only correction on `codex/scouting-notice-cross-route-focus`. On compiled main `85a4eb8356f56757bee035d015d1c67e77b05049`, keyboard scouting, hiring, and reopening the historical notice reached the expected fallback board. After **Open agency**, browser Back restored the surviving rows but focused the shell's main landmark. Recruitment now uses the recorded fallback notice on the history entry to focus **Candidate board**, even when the board has no useful previous location. The next Back still returns to the prior sorted board and focuses the exact notice link. The existing Chromium scenario and RecruitmentPage Vitest suite exercise this return. The change is limited to destination focus.

## Explain the unavailable notice at keyboard focus

Lane A uses `codex/scouting-notice-fallback-description` from clean main `739c9cfcbc06629854651f4ff70dc15a933be6ff`. The PR-first evaluator returned ready while the independent holds and reservations for #5214, #5220, and #5221 remained in effect.

On the verified public build, scouting, hiring, and reopening the same notice with Enter focused **Candidate board** with an empty accessible description. The fallback now explains that the notice no longer opens a candidate and associates that visible explanation with the focused heading. The explanation is generic and derives from the existing notice entry and fallback, so it reveals no candidate details. Direct invalid URLs, live notice targets, and the original board retain their existing presentation.

The existing Chromium scenario covers normal scouting and hiring, keyboard re-entry, the visible and accessible explanation, and Back to the exact notice. The RecruitmentPage regressions also check the explanation after Back from Agency and its absence for direct invalid URLs.

The [first-focus review finding](https://github.com/JamesJedi420/containment-protocol/pull/5222#discussion_r4797355067) reproduced on compiled PR head `d40d88d116b26a3d5b8df3113499a8251421c93e`. After keyboard Hire, the heading first received focus with no description target. Recruitment now waits for the fallback to render in the same history entry before restoring focus. The existing Chromium scenario captures the visible description target synchronously at the first focus event, then checks the settled accessible description and verifies Back to the original notice. The browser test verifies focus and accessibility semantics.
