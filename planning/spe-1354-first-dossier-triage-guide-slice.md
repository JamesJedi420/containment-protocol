# SPE-1354 First-dossier triage guide

[SPE-1354](https://linear.app/spectranoir/issue/SPE-1354) owns player-facing week-loop framing and remains In Progress. [Lane A reservation CP-LANE-A-AFTER-5123-450D2](https://linear.app/spectranoir/issue/SPE-1354#comment-9c53aad8-4ce0-4aee-9838-b8387ccecde9) covers this record and `docs/first-run-week-loop.md` on `codex/first-dossier-triage-guide`. SPE-3752 returned ready from clean named MSI main `450d2c5b928cdfbcfe1354e2d98ee45f1f3ae7f9` with zero open or draft PRs. The SPE-100 reservoir and SPE-3067 triage resolver reservations have separate paths and no dependency on this documentation.

The November 20 acceptance calls for ordinary access to visible anomalous evidence and a permitted triage decision before unrelated setup. When deployment is ineligible, the player must be able to understand the blocker and the permitted alternative. A quiet start keeps ordinary planning available.

At the base revision, `FrontDeskPage.tsx:451` exposes **Review dossier and triage** and `FrontDeskPage.tsx:456` renders the quiet-start message. `CasesPage.tsx:772` exposes **Open intel dossier** and `NavigationHistoryControls.tsx:63` provides **Back**. `CasesPage.tsx:819` renders the **Recommended action** explanation and its assignment controls at line 1050 use the required roles and tags. `MissionTriageDispositionActions` presents **Defer** when supported and exposes its stated consequence.

The existing eligible and quiet-start scenarios in `e2e/cp-smoke.spec.ts` verify direct triage and honest quiet planning. Separately exercise the intel link, its return path and the unavailable assignment recommendation in a controlled browser fixture. Run the SPE-3348-selected validators for the two Markdown files.

The slice covers documentation of the existing Week 1 route. Gameplay rules, dossier eligibility, onboarding orchestration, weekly report guidance and deployment configuration are outside its boundary.

## 2026-11-29 first-dossier keyboard focus

[Lane A reservation CP-LANE-A-SPE-1354-FIRST-DOSSIER-20261129-0803](https://linear.app/spectranoir/issue/SPE-1354#comment-cd5ac030-6e4c-4557-8670-6e2b07ec8d1b) covers the Front Desk to Cases focus handoff from named main `080e5d8002b2a93c8182c17d3888e39eb49e9bbe`. On that revision, Chromium Enter opened the selected case while focus stayed on the page body. Tab reached Skip to case filters.

The Front Desk link passes a route intent and keeps its existing case URL. On fresh navigation, Cases uses its existing focus target for the selected case. Back, Forward and direct entry retain their ordinary focus behavior. The Chromium smoke checks native Enter and Tab, Back and Forward, direct entry, unchanged saved state during navigation, the existing Defer, Clear disposition and assignment actions, and the quiet-start fallback.

## 2026-11-29 Intel dossier keyboard focus

[Lane A reservation CP-LANE-A-MSI-20261129-0913](https://linear.app/spectranoir/issue/SPE-1354#comment-69c10b3d-37b0-46bd-88f8-7bcda7697db0) covers `codex/first-dossier-intel-focus` over clean MSI main `a41c800b6368dac999f0cca5c4b1db59af026d8d`. Live SPE-3752 returned ready with Agent P's independent hold on #5128.

On that base, Enter on **Open intel dossier** loaded the matching first anomaly's dossier but left focus on the page body. The link now passes an intent from that first-dossier entry, so the existing Intel heading receives focus on a fresh navigation. The browser smoke checks Enter, Tab to the next dossier link, history traversal, direct entry and continued use of the existing triage actions.

The existing Cases link still uses the selected case's Intel URL and the same template lookup. Missing templates use the existing not-found page. The intent affects focus only. The player-path smoke checks saved state and the quiet-start path, and the existing Cases and Intel component tests cover nearby consumers. The first-run guide's steps still apply. The change adds no persistence fields or required configuration.

## 2026-11-29 Return focus from Intel to triage

[Lane A reservation CP-LANE-A-MSI-20261129-1033](https://linear.app/spectranoir/issue/SPE-1354#comment-3bdc8327-cf42-472d-9bfd-c4ca51a20513) covers `codex/first-dossier-triage-return-focus` over clean named MSI `main` at `45fb85a921b1e50da4d884aff92e15d4c00a6491`. SPE-3752 returned ready with Agent P's package-only hold as the sole open PR. SPE-1354 remains In Progress.

On the deployed base, Chromium used Enter to open the first dossier's Intel, then browser Back to return to the same case. Focus landed on the main region and Tab reached the case filters. The existing dossier route intent now carries the opening Cases entry key. When history returns from that Intel entry to the exact opener, the shell focuses **Open intel dossier** if the link still exists. The existing main-region fallback applies when the opener is absent or the entry differs.

The Chromium regression exercises browser Back and the history Back button, Tab within the triage detail, Forward and direct entry, campaign save preservation, and the existing Defer, Clear disposition, and Assign actions. The focus change uses existing routes and adds no campaign state.

## 2026-11-29 Return focus from triage to the Front Desk

[Lane A reservation CP-LANE-A-MSI-AFTER-5163](https://linear.app/spectranoir/issue/SPE-1354#comment-9d9e0c90-ad9f-43a2-92b2-de9ee89a8142) uses `codex/first-dossier-front-desk-return-focus` from clean named MSI main `7934de00fd801d3ae8f9464e2ec24e053e75557c`. SPE-3752 returned ready with Agent P’s independent #5128 hold as the sole open PR. SPE-1354 remains In Progress.

Chromium on the deployed base opened the eligible dossier with Enter. Back to the Front Desk focused the main region, and Tab reached a contracts link. The existing route intent now identifies the opening desk entry. On history return to that entry, the shell focuses **Review dossier and triage** when the link still points to the same case. If triage made a different dossier eligible, focus stays on the main region.

Cases preserves the original opener when replacing filters or the selected case within the same history entry. The existing Chromium scenario checks both Back controls, keyboard traversal, fresh entry, Forward, a filtered Cases view, a changed dossier after assignment, direct entry and save preservation during navigation. Dossier eligibility and triage commands remain with their existing owners.

## 2026-11-29 filtered Cases history

[Lane A reservation CP-LANE-A-MSI-AFTER-5164](https://linear.app/spectranoir/issue/SPE-1354#comment-d3a4cc43-8609-4328-9cd7-8400bba37954) covers `codex/first-dossier-filtered-history` from clean named MSI main `25fced61174ee9011d3f0c401f442dd167ce651a`. SPE-3752 returned ready with Agent P’s independent #5128 hold as the sole open PR. SPE-1354 remains In Progress. [SPE-3094](https://linear.app/spectranoir/issue/SPE-3094) supplies the authored requirements for correct control states, predictable navigation, and filter restoration.

The main Chromium trace and a local repeat reached the filtered Cases view after browser Back and Forward, then found both in-app history buttons disabled. The browser applies the filter URL replacement immediately. When the declarative router defers that update, a browser Back can supersede it before the shell observes the replacement key. Forward to that unseen key then resets the tracked history. `AppRouter` keeps route updates urgent for the existing browser and Pages hash routers so the history observer sees each entry in the reported sequence.

The existing first-dossier Chromium smoke repeats the filtered path three times. It checks both controls’ availability at the relevant step, the exact Front Desk opener on return, the restored filter and main landmark on Forward, and a fresh keyboard reopen. It compares the serialized campaign before and after navigation, then exercises the existing triage actions. Route destinations, focus rules, filter serialization and saved campaign state retain their existing owners. Evidence was reviewed directly for this narrow change.
