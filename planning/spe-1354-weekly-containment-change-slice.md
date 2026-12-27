# SPE-1354 Weekly containment rating review

[SPE-1354](https://linear.app/spectranoir/issue/SPE-1354) owns the player-facing weekly review. James Dye is the Linear owner. Claim `CP-LANE-A-20261125-0443-RISK` reserves the containment-rating cue for native Codex session `01a2124e-4564-7911-8a90-92d356cfbb70` on `codex/spe-1354-weekly-containment-change` from MSI main `a52eca1e727a2ef178b5db070103ef8d89269a4b`. SPE-3752 returned ready with zero open PRs or drafts at 10:45:34 UTC on November 25.

At that base, `buildLatestReportView` omits containment movement. The existing `updateAgencyMetrics` in `src/domain/sim/advanceWeek.ts` emits `agency.containment_updated` before the report marker with the realized before and after ratings. Its raw delta precedes clamping. Funding or clearance can also trigger the same event.

Latest Report uses the existing report marker interval and the recorded week. Save hydration can restore the unclamped ending value, so the projection applies the same rating bounds as week close before comparing. It distinguishes incomplete history from a complete interval with no realized change. A material row names the net week-close result, explains the rating's relevance to future candidate pools and links to the existing Recruitment surface.

Reserved writes cover the existing Front Desk projection, page, test, CP smoke and this note. Acceptance covers real movement, capped and funding-only quiet, missing markers, exclusion outside the interval, and normal week close followed by cold reload. SPE-3348 selects validation. Other risk signals and broader weekly acceptance remain with their existing owners. SPE-1163 systemic risk, SPE-3181 containment deficiencies, SPE-1414 aftermath, SPE-1749, simulation, persistence, and the shipped digests are outside this slice. Release is separately serialized.

## Keyboard arrival at the candidate board

The [Lane A reservation](https://linear.app/spectranoir/issue/SPE-1354#comment-7e5af6c3-b495-44c1-a463-486a546ca57c) covers the containment-rating link and its Recruitment destination on `codex/latest-report-recruitment-focus`, based on clean named MSI main `2589d22a1c4a94354e3cc0e70fe68347d62570e4`. SPE-3752 returned ready with the independent Agent P hold on #5128.

The November 20 acceptance requires a valid next decision for material risk changes. Enter on **Review recruitment options** focuses the existing **Candidate board** heading on fresh navigation. Saved filters still apply, and browser Back and Forward retain their ordinary focus behavior. The component regression verifies focus after saved filters are restored. The Chromium scenario verifies arrival after two week closes and a reload, navigation history, and page errors. SPE-1354 remains In Progress for the broader weekly review.

## Recorded clearance at week close

The [Lane A clearance reservation](https://linear.app/spectranoir/issue/SPE-1354#comment-13af49cb-ad60-4a0c-a06d-f316cce4cc87) starts from `fe91ebf9db01c2f743b83db2eafd203d8f10baac`. At that revision, `updateAgencyMetrics` in `src/domain/sim/advanceWeek.ts` (4645–4653, 4810–4831) records clearance alongside funding and containment. The agency note in `src/domain/reportNotes.ts` (694–704) retains the closing level. Restricted procurement in `src/domain/market.ts` (384–393, 685–687) can depend on clearance.

Latest Report compares consecutive completed closes. Each level needs one agency update in its report window and a matching typed note. The current opening level must agree with the previous closing level because hydration can default a missing opening level to 1. Week 1 gives a baseline. Matching levels stay concise. Missing or disputed records leave the comparison unavailable. The link opens current supplier requirements without promising access, affordability or stock.

The controlled Chromium scenario uses two instances of the authored `ops-001` contract and ordinary Night Watch assignments. It prepares three closes, retains an open dossier for continued play, then uses the visible week control for the fourth close. Check the recorded 1 → 2 against the resolved contract and agency event, reload, and press Enter to focus Procurement overview. Component checks cover inaction and disputed evidence across hydration. This scope leaves scoring, clearance rules, saves, and the other weekly cues unchanged.
