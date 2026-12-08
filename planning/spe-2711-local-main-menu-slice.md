# SPE-2711 local Main Menu slice

[SPE-2711](https://linear.app/spectranoir/issue/SPE-2711/main-menu-and-campaign-entry-navigation) owns campaign entry. The user assigned `CP-LANE-A-SPE-2711-LOCAL-MENU` to Codex on the original MSI checkout, branch `codex/local-main-menu`, base `0fef84ce281560149897c977f8bb6ec2ed033376`. The November 24, 2026 preflight verified clean live `main`, zero open PRs including drafts, no competing claim in the checked sources, and [SPE-2709](https://linear.app/spectranoir/issue/SPE-2709/persistent-game-settings-access) Done.

## Implementation and acceptance

- `src/app/routes.ts`, `src/app/App.tsx` and `src/app/appShellRoutePaths.ts` register `/main-menu`. The index route continues to load the Operations Desk, and `App` checks the existing campaign recovery condition before routing.
- `src/app/AppShell.tsx`, `src/app/NavigationHistoryControls.tsx` and `src/components/layout/ShellStatusBar.tsx` provide entry from the Operations Desk, keep campaign chrome and history mounted, and suspend their hidden commands on the menu. Campaign Back and Forward skip the menu while preserving router offsets. The menu heading receives focus on entry, and returning to the campaign normally focuses the main region. Browser Back to the originating Operations Desk entry restores the Main Menu link.
- `src/app/MainMenu.tsx` uses the existing `SettingsAccess` and Zustand persistence read APIs. Continue navigates to the Operations Desk when the current persisted snapshot confirms the active campaign. It checks again on activation. The menu leaves unconfirmed data untouched and distinguishes initial unavailability from a failed recheck.
- `src/app/MainMenu.test.tsx` exercises keyboard navigation, shared settings, valid and unconfirmed campaigns, a save changed after menu entry, the Operations Desk round trip, and the existing recovery route. The existing SPE-3427 test-file inventory records this suite. The repository validator selection is owned by SPE-3348.

## Deferred acceptance

The current persistence API can normalize or substitute fields during hydration. Hydration alone does not prove that an on-disk snapshot identifies the live campaign. A cold menu entry stays unavailable when the already-hydrated projection differs from storage. [SPE-3403](https://linear.app/spectranoir/issue/SPE-3403/contradiction-check-cp-core-save-version-compatibility-and-load-policy) owns authoritative corruption, compatibility and storage outcomes.

The existing [parent hold](https://linear.app/spectranoir/issue/SPE-2711/main-menu-and-campaign-entry-navigation#comment-3f97d77a-1c93-41d8-ba06-dea8e0e962e7) remains active. [SPE-3064](https://linear.app/spectranoir/issue/SPE-3064/main-menu-transition-through-deferred-report-and-notice-state) owns the report and notice transition. The rest of SPE-2711 remains open, including broader campaign actions, shared sessions, release information and destructive replacement. The coordinator owns merge release after independent review and CI on the exact PR head.

## Failed Continue focus recovery

Lane A claim `CP-LANE-A-AFTER-5118-27E2` covers predictable focus after a failed Continue recheck on `codex/main-menu-continue-focus`, based on clean named MSI `main` at `27e2b6ed243b39bcfd3d014400d505d4dc33de5c`. SPE-3752 returned ready with zero open or draft PRs. SPE-2711 remains In Progress.

`src/app/MainMenu.tsx` returns focus to the Main Menu heading when a save no longer matches on activation. The existing status message explains the rejection, and the next Tab reaches Settings. `src/app/MainMenu.test.tsx` verifies the keyboard sequence and save preservation. The Chromium smoke in `e2e/cp-smoke.spec.ts` enters from Operations Desk, advances the campaign in a second tab, and checks keyboard focus, the unchanged route, and preservation of the newer save.

## Credits action

[Lane A reservation `CP-LANE-A-AFTER-5146-601489D6`](https://linear.app/spectranoir/issue/SPE-2711#comment-771a2f96-9bc8-40fe-9b90-ffed83d3d428) covers `codex/main-menu-credits` from clean MSI main `601489d6183b0be7ce2200f5076dba0bdf125388`. SPE-3752 returned ready with the separate Agent P hold on #5128.

SPE-2711 requires a working Credits action and predictable focus and return behavior. The compiled baseline opened Main Menu from Operations Desk and focused its heading, but Chromium found no Credits button. `MainMenu` adds a named native dialog with the project attribution in `LICENSE` and the existing modal-dismiss action. The Chromium smoke opens it by keyboard and pointer, verifies dismissal and focus return, checks that the same URL and campaign bytes are preserved, and continues to Operations Desk. SPE-2711 remains In Progress for its other acceptance criteria.

## Main Menu controller navigation

[Lane A reservation `CP-LANE-A-AFTER-5147-1CC81517`](https://linear.app/spectranoir/issue/SPE-2711#comment-82aae536-e55f-4f53-b8b9-1c0a92de0e8e) covers `codex/main-menu-controller-navigation` from clean MSI main `1cc81517021fedaf158e6f7e9853160ec482979e`. SPE-3752 returned ready with the independent Agent P hold on #5128. SPE-2711 remains In Progress.

SPE-2711 requires controller navigation. On the compiled baseline, Chromium entered Main Menu from Operations Desk and confirmed Continue was enabled. The standard controller's next-option button left the heading focused. `MainMenu` now uses the existing focused-control actions to traverse enabled menu buttons from the heading. The browser test in `e2e/input-controls.spec.ts` exercises emulated standard controller polling through the live menu, Settings, Credits and return to Operations Desk. It verifies modal focus stays inside each dialog, dismissal returns focus, Continue preserves the campaign, and traversal skips a disabled Continue. The focused tests in `src/app/MainMenu.test.tsx` exercise traversal and activation through the shared dispatcher.

[Merge and browser trace evidence](https://linear.app/spectranoir/issue/SPE-2711#comment-49fe6aa9-3ad1-48eb-ae6c-4ab2b6c18ff0) for #5148 records one retry. Both attempts reached Operations Desk, whose existing mount effect can append a route-selection log before the test reads storage. The follow-up on `codex/main-menu-controller-save-evidence` from `ae36d45406d902fe6c7dfd6c9f49ac397aad2eab` keeps byte identity for actions inside the menu. The post-resume comparison covers the entire save except the existing UI log entries and their sequence counter.

## Accessible explanation for unavailable Continue

[Lane A reservation `CP-LANE-A-AFTER-5150-E1107D2`](https://linear.app/spectranoir/issue/SPE-2711#comment-b29f51bd-8d93-4af5-9657-10ba837e8fd6) covers `codex/main-menu-continue-description` from clean MSI main `e1107d2ca78c878428f9237239e34df25ada591e`. SPE-3752 returned ready with Agent P’s independent hold on #5128. SPE-2711 remains In Progress.

SPE-2711 requires clear messaging when a save is unavailable. On the live base, Chromium exposed the disabled Continue button without a description even though the menu showed the reason. `MainMenu` now uses the existing status as the button’s accessible description while Continue is unavailable. The same status announces a failed recheck when another tab has changed the campaign. Component and Chromium tests verify the two descriptions, an enabled button without the unavailable description, and keyboard Tab reaching Settings when Continue is disabled.

## Main Menu browser return focus

[Lane A reservation `CP-LANE-A-AFTER-5155-670E7D7E`](https://linear.app/spectranoir/issue/SPE-2711#comment-cdbcc64b-ad7f-460e-9266-620301bbfd69) uses `codex/main-menu-back-focus` from clean MSI main `670e7d7e073c1e6912b853a575c82e3e42c88262`. SPE-3752 returned ready with Agent P’s independent hold on #5128. SPE-2711 remains In Progress.

SPE-2711 requires predictable focus and return behavior. Chromium on the public base opened the Main Menu from Operations Desk with Enter. Browser Back focused `main#main-content`, and Forward focused the menu heading. The shell remembers the originating Operations Desk entry for recent menu visits in memory, bounded by the existing navigation history limit. Browser Back to a remembered opener focuses the Main Menu link. Forward into the menu focuses its heading. Returning with no remembered opener or moving Forward to a separate Operations Desk entry uses the main-region fallback.

The Chromium smoke repeats Back and Forward from the player entry and reopens the menu with Enter. The Main Menu component tests cover exact-entry matching, direct entry, and the regular Operations Desk focus fallback. SPE-3348 selects hosted validators for this slice.

## Explain an unconfirmed save on entry

[Lane A reservation `CP-LANE-A-JAMES-PC-20261129-0648`](https://linear.app/spectranoir/issue/SPE-2711#comment-7da5e72a-7c37-4638-af11-8b371fd5d11c) covers `codex/main-menu-unconfirmed-save-message` from clean synchronized James-PC `main` at `afe6c257edfcc565663a78d4330911a0b585494a`. SPE-3752 returned ready with Agent P's independent hold on #5128. SPE-2711 remains In Progress.

On the public build at that commit, entering Main Menu by keyboard exposed an enabled Continue action. Reloading the menu disabled Continue and described it as “No campaign is ready to continue” even though a save existed. `getContinueStatus` now distinguishes a current-version save that differs from the loaded projection and gives it the existing unconfirmed-save explanation. The visible status also describes the disabled button. The existing comparison still determines eligibility.

The component tests cover a missing save, malformed data, an unconfirmed save and a changed save at activation. The Chromium regression advances a campaign, enters the Main Menu, and reloads. It checks the explanation, Tab to Settings, and identical save bytes before and after reload. Persistence and navigation remain governed by their existing contracts.

## Expose the Credits attribution on dialog entry

[Lane A reservation `CP-LANE-A-MSI-20261129-RESUME2`](https://linear.app/spectranoir/issue/SPE-2711#comment-7133443f-730a-4510-9f68-fa142c32a357) uses `codex/main-menu-credits-description` from clean named MSI main `d3a89f6fd6ea245df0682956151e59641fbeb6db`. SPE-3752 returned ready with Agent P’s independent #5128 hold. SPE-2711 remains In Progress.

SPE-2711 calls for accessible Credits and representative keyboard navigation. The component regression on the baseline found the named Credits dialog had an empty accessible description. `MainMenu` associates the visible copyright attribution with the dialog using `aria-describedby`, matching the approach used by Exit. The existing Chromium smoke checks the description after Enter, initial focus on Close credits, and return focus after dismissal. The release hold applies to this draft.

The smoke captures the campaign after Main Menu opens and compares the full saved bytes after all Credits interactions. This excludes a Front Desk route log that could be appended between the previous snapshot and menu entry while preserving the byte-for-byte check across the modal actions.

### Save status at keyboard focus

[Lane A reservation](https://linear.app/spectranoir/issue/SPE-2711#comment-3f81e2d0-6144-4751-8253-25dc31b5f8c7) covers `codex/main-menu-save-status-focus` from clean MSI main `8ced8390b4741f4242194fe00144e6e624bc0ccd`. SPE-3752 returned ready with Agent P’s independent #5128 hold. SPE-2711 remains In Progress.

Main Menu focus exposes the existing save explanation through the heading’s accessible description when Continue is unavailable or unconfirmed. If Continue rejects a changed save, the heading receives focus after the description updates. Tab advances to Settings when Continue is disabled. A confirmed save keeps the heading free of a save description. Component and Chromium tests exercise these states and check save preservation.

### Main Menu skip-link focus

[Lane A reservation](https://linear.app/spectranoir/issue/SPE-2711#comment-4bc27190-af9f-45e6-ad04-b9b6a7123cb4) uses `codex/main-menu-skip-focus` from clean named MSI main `e8974f8664ab5c714d24b1f69cf5a49333eb6f6e`. SPE-3752 returned ready with Agent P’s independent #5128 hold.

On the deployed base, activating **Skip to main content** from the Main Menu focused the outer landmark, and the next Tab reached Settings without the unavailable-save description. The menu’s skip link now focuses its heading, which already describes the visible save status. The Chromium regression checks Shift+Tab, Enter, the heading and its description, the unchanged URL, and Tab to Settings. Operational routes retain the main landmark as their skip target. SPE-2711 remains In Progress.

### Continue focus after browser Back

[Lane A reservation](https://linear.app/spectranoir/issue/SPE-2711#comment-43c6b53b-0a5e-4636-b93c-dbb6abd66571) covers `codex/main-menu-continue-back-focus` from clean MSI main `b53f2495ebfd3c08777512499942886878021d4b`. Live SPE-3752 returned ready with zero open PRs, including drafts.

On the exact deployed base, a keyboard player resumed an active campaign and used browser Back. The menu focused its heading while Continue remained available. Continue now carries its originating menu entry key to the Operations Desk. On history traversal back to that exact menu entry, the shell restores focus to the enabled Continue button. The heading remains the fallback if Continue is unavailable or there is no matching resume entry. The Chromium regression exercises keyboard entry, resume, Back, Forward, and another resume directly from restored focus. SPE-2711 remains In Progress.

The adjacent Exit smoke takes its save snapshot after Main Menu receives focus. A local trace showed that the previous snapshot could precede an existing Front Desk route log and its sequence increment. The test still compares the entire saved value across the Exit interaction.

The first hosted Chromium run found that the development StrictMode remount focused the heading after the shell had restored Continue. The shell now owns both entry focus destinations. The menu itself focuses the heading after a rejected Continue recheck. The router-based Vitest cases assert exact-entry restoration under StrictMode, the heading fallback after the save becomes unavailable, and heading focus when a resume came from a different menu entry.

### Main Menu link focus after reload

[Lane A reservation `CP-LANE-A-MSI-AFTER-5178`](https://linear.app/spectranoir/issue/SPE-2711#comment-098f0427-32d6-4ceb-bd78-8d1ad3c05931) uses `codex/main-menu-reload-back-focus` from clean synchronized MSI `main` at `1e5b3e8c25cc6d275b94c8ebf94a9b4114b0feb5`. Live SPE-3752 returned ready with zero open PRs, including drafts. SPE-2711 remains In Progress.

On deployed #5178, entering Main Menu with Enter, reloading, and going Back left focus on the main landmark. The Operations Desk link now records its origin key on the browser’s Main Menu entry so `AppShell` can restore the invoking link on return to that exact entry, including after reloading the menu. Direct entries retain the main landmark fallback. The Chromium smoke covers the normal Back and Forward path, reload, Back to the link, and Enter to reopen the menu. The existing router suite covers Continue and the fallback.
