# SPE-3369 — Operational staff post management

- Issue and owner. [SPE-3369](https://linear.app/spectranoir/issue/SPE-3369), Codex implementation boundary under [SPE-3134](https://linear.app/spectranoir/issue/SPE-3134).
- Branch `codex/operational-staff-post-management` from main `9e2df9e9c54a02c2fbd284eaa46808bdb8239098`.

Agency Command’s Operational staffing section links to the operational post assignments heading when the roster includes operational staff. `OperationalStaffingPanel` submits the rendered current post as the expected assignment. `AgencyPage` calls the corresponding SPE-3147 store command and renders fresh SPE-3135 capacity from the store. The command’s reason drives result announcements. Canonical assignments remain in the existing save state.

`projectOperationalStaffingView` accepts the optional validity result shipped in [SPE-3387 / #4304](https://github.com/JamesJedi420/containment-protocol/pull/4304). When supplied, the staffing panel shows the retained post, effective capacity and canonical facility reason through loss and recovery. Agency Command currently has no live authoritative facility-dependency packet. Its default path still shows occupancy capacity. The facility loss and recovery presentation test uses a constructed packet through the canonical resolver.

The current command contract exposes specialty qualification and assignment/occupancy validation. Staffing availability and authorization remain governed by their existing owners. The panel presents only reasons the canonical staffing commands and projections return.

Acceptance evidence comes from `src/features/agency/operationalStaffingView.test.tsx` and `e2e/operational-staffing.spec.ts`. Use the keyboard link or the remappable Manage operational posts action (Alt+Shift+M or standard controller button 7 by default) to reach the heading. Verify touch assignment, controller navigation and activation, reload, and keyboard unassignment. Compare effective capacity to the canonical result and confirm blocked commands announce the attempted post and leave the roster unchanged.

## Keep post management reachable after assignment

[Lane A reservation `CP-LANE-A-AFTER-5149-63F70FA`](https://linear.app/spectranoir/issue/SPE-3369#comment-5a26dd05-0add-4d54-84bf-abcbc409c89b) covers `codex/staffing-management-link` from clean MSI main `63f70fa3cd08949f7aa7ac5ab4d75602c685d422`. SPE-3752 returned ready with the independent Agent P hold on #5128. SPE-3369 remains In Progress.

After assigning the last unassigned staff member, the summary link disappeared while reassignment was still available. `OperationalStaffingPanel` now uses the same roster check for the visible **Manage operational posts** link and the remappable action. The empty roster omits the shortcut. The browser regression follows the regular recruitment and assignment path, then uses Shift+Tab and Enter to return to the heading and Tab to resume at the first post. Existing commands and capacity derivation continue to own assignment outcomes.

## Name the staff member on post controls

[Lane A reservation `CP-LANE-A-AFTER-5153-02C1700`](https://linear.app/spectranoir/issue/SPE-3369#comment-da1edeb7-add3-4055-8b1f-a908baf8cf54) uses `codex/staffing-action-accessible-names` from clean MSI main `02c17009650181619087c96940fc2c748f2a6e00`. SPE-3752 returned ready with the independent Agent P hold on #5128. SPE-3369 remains In Progress.

Chromium hired staff and opened Agency → Manage operational posts on the base revision. The focused assignment button's accessible name announced the post, and the staff name appeared only on the enclosing group. Each button's accessible name now starts with its visible label and includes the staff name, including occupied and current post states. The browser regression checks names and focus as the player assigns, moves, and unassigns a staff member. The component tests also distinguish unassignment buttons across multiple staff groups and exercise an occupied destination.

## Restore focus to the staffing shortcut on return

[Lane A reservation `CP-LANE-A-AFTER-5154-ACD276AA`](https://linear.app/spectranoir/issue/SPE-3369#comment-4ad335e5-c72b-4479-b7a4-9276445d3fb8) covers `codex/staffing-return-focus` from clean named MSI main `acd276aaefd61395f4ccf13ef2167435d00dc947`. SPE-3752 returned ready with Agent P's independent #5128 hold as the only open PR. SPE-3369 remains In Progress.

On the compiled base, activating **Manage operational posts** by keyboard focused the assignment heading. Browser Back focused the page's main region. The staffing panel now returns focus to the shortcut when browser history leaves the assignments fragment for the same Agency page without a fragment. Forward lands on the assignment heading, and Tab reaches the first post action. The browser regression follows Recruitment → Hire → Agency and verifies the full keyboard focus sequence without issuing a post command.

The staffing component tests also cover history returning to the same Agency view and traversing to a different path or query. The different destinations preserve their existing focus handling.

## Explain unavailable Unassign at keyboard focus

[Lane A reservation `CP-LANE-A-MSI-AFTER-5165`](https://linear.app/spectranoir/issue/SPE-3369#comment-6ded1f96-bae4-43e1-89c7-ba3f5ed18567) uses `codex/staffing-unassign-description` from clean MSI `main` at `686f4229fd8a7317fe8102ad9ac6a8ed466b6a57`. Live SPE-3752 returned ready with Agent P’s #5128 as the only open PR and on an independent hold. SPE-3369 remains In Progress.

SPE-3369 requires keyboard operation and screen-reader labels and status. In Chromium on the deployed base, hiring staff and opening **Manage operational posts** let Tab reach the disabled **Unassign post** control. Its accessible description was empty. The button now references its own row’s visible **Current post: Unassigned** status while disabled. The component tests verify the association in a roster with several staff members. The browser regression checks the keyboard stop, the available action after assignment, and retained focus and the description after Enter unassigns the post. The assignment command and capacity updates continue through their existing owners.

## Describe capacity at the assignments heading

[Lane A reservation `CP-LANE-A-MSI-AFTER-5169`](https://linear.app/spectranoir/issue/SPE-3369#comment-5ffce6e1-c8e6-4be6-a9ec-55e23ab23a8d) covers `codex/staffing-capacity-focus` from clean MSI main `a67d3973d487bb09427fb51deec3691ebb717dca`. Live SPE-3752 returned ready with zero open PRs, including drafts. SPE-3369 remains In Progress.

In Chromium, hiring staff and pressing Enter on **Manage operational posts** focused **Operational post assignments** with an empty accessible description. The heading now references the existing explanation of which staff count toward capacity and headcount. The browser regression verifies the description on entry and after Forward, return focus to the shortcut on Back, and Tab to the first assignment action. The staffing projection and commands continue to own capacity and assignments.

## Preserve Back after repeating the staffing shortcut

[Lane A reservation `CP-LANE-A-MSI-AFTER-5170`](https://linear.app/spectranoir/issue/SPE-3369#comment-ca225850-8670-407f-bf56-6d5b8e273e10) covers `codex/staffing-shortcut-history` from clean MSI `main` at `fffcf6ca66af159cace192a80cce0ff229f79fe8`. SPE-3752 returned ready with zero open PRs, including drafts. SPE-3369 remains In Progress.

On the base, Chromium reproduced a duplicate history entry after using the remappable shortcut from a post button. Browser Back stayed on the assignments fragment. When Agency is already at that fragment, the shared keyboard and controller action now focuses the assignments heading directly. The Chromium regression repeats the keyboard shortcut after Tab reaches a post button, then verifies that one Back restores the Agency shortcut and Forward returns to the described heading. The existing staffing assignment and persistence paths continue to own their state.

## Describe the current post on assignment actions

[Lane A reservation `CP-LANE-A-MSI-AFTER-5174`](https://linear.app/spectranoir/issue/SPE-3369#comment-3e1891d4-b9fd-40ad-aa0f-69712d012aa9) uses `codex/staffing-post-action-context` from named MSI `main` at `3c061189cb68d400780973395ae05f7884ca7b1b`. SPE-3752 returned ready with zero open PRs, including drafts. SPE-3369 remains In Progress.

On the deployed base, Chromium followed Recruitment → Hire → Agency → **Manage operational posts**. Tab focused **Assign to Logistics post 1**, whose accessible description was empty. Assign and Move now reference the same staff member’s visible current-post status. Chromium checks the unassigned description on keyboard focus and the updated post after assignment, then moves the staff member and verifies the assignment survives reload. The current-post control announces its status through its name.

## Describe the post before unassignment

[Lane A reservation `CP-LANE-A-MSI-AFTER-5175`](https://linear.app/spectranoir/issue/SPE-3369#comment-35affe2a-238c-469f-aee3-2c040fc2d260) uses `codex/staffing-unassign-post-context` from named MSI `main` at `85843cec9b934ba7379ab721f9e39443226c4257`. SPE-3752 returned ready with zero open PRs, including drafts. SPE-3369 remains In Progress.

On the deployed base, Chromium followed Recruitment → Hire → Agency and moved an assigned staff member to their second post. After reload, keyboard navigation reached **Unassign post** with an empty accessible description. The button now references the same staff member’s visible current-post status while enabled. The Chromium regression tabs to the button after reload, verifies which post Enter will remove, then checks retained focus, the updated **Unassigned** description, and the resulting capacity.

## Expose current capacity counts at the assignments heading

[Lane A reservation `CP-LANE-A-MSI-AFTER-5176`](https://linear.app/spectranoir/issue/SPE-3369#comment-7a60c7c8-5c53-4563-951d-7b95a3876aed) uses `codex/staffing-heading-capacity-values` from clean named MSI `main` at `ac579efb739b5df484a6104e09691d857086f8ef`. SPE-3752 returned ready with zero open PRs, including drafts. SPE-3369 remains In Progress.

On the deployed base, hiring one staff member and pressing Enter on **Manage operational posts** focused the assignments heading with the capacity definition alone. The headcount, assigned count, and effective capacity were all above the shortcut. The heading now references those same rendered counts when available. Chromium checks the description on keyboard entry and after Forward, then checks the updated values after assigning and unassigning through the live controls.

## Verify keyboard rejection of an occupied post

Lane A local reservation `CP-LANE-A-SPE3369-OCCUPIED-POST-LOCAL` covers this note and `e2e/operational-staffing.spec.ts` on `codex/spe-3369-occupied-post-keyboard-coverage` from `c660875ce18992024779f345e22af0c4f9f74924`.

The compiled Chromium case imports two eligible analysis staff records through the existing Operations Desk campaign import. Agency's live staffing controls place them in separate posts. Shift+Tab reaches the second staff member's occupied destination, which describes that person's current post. Enter shows the canonical rejection in the status region and preserves focus and effective capacity. A campaign export confirms both post assignments are unchanged. The import supplies the roster only. The assignment and rejection use the production commands.

## Verify controller rejection of an occupied post

Lane A reservation `CP-LANE-A-3369-START` covers this note and `e2e/operational-staffing.spec.ts` on `codex/staffing-occupied-post-controller-coverage` from clean main `0cc9c53229de2004c6b3bea51813c1ca3e29079f`. The PR-first evaluator returned ready with Lane B owning its separate SPE-753 work.

The controller scenario uses the same imported roster and live assignment setup as the keyboard case. In compiled Chromium, standard gamepad navigation focused the second eligible staff member's enabled move to the occupied post and exposed the current-post description. Controller activation displayed the canonical occupied-post rejection while focus and effective capacity stayed unchanged. A campaign export verified that both staff members still held their original posts. All four cases in the staffing spec passed.

## Verify controller unassignment

Lane A reservation `CP-LANE-A-5222-QUOTA-CHECKPOINT` covers this note and `e2e/operational-staffing.spec.ts` on `codex/staffing-controller-unassign-coverage` from clean main `b75082f8486942fb01400393dca3f282108aece9`. The PR-first evaluator returned ready after Lane B's separate #5225 merge.

The Chromium case uses the existing standard gamepad fixture. From Agency, the player opens the staffing controls, assigns an eligible hire to a post and uses controller navigation to reach the enabled **Unassign post** action. Compiled Chromium verified the current-post description, canonical unassignment feedback, retained focus with the updated disabled description, and the capacity reduction. Reload verified the unassigned staff member and zero effective capacity. All five cases in the staffing spec passed.

## Verify touch unassignment and assignment after reload

[Lane A reservation](https://linear.app/spectranoir/issue/SPE-3369#comment-99dfec82-8609-480e-a7b4-6256f6cfb468) covers this note and the existing staffing Chromium spec on `codex/staffing-touch-unassign-coverage` from clean main `bc5a7cbef840f33e2c7bf37dcdbff981f721b2e6`.

From the ordinary Recruitment and Agency flow, the test taps **Manage operational posts**, assigns the hire, and taps **Unassign post**. The status shows **Post unassigned.**, the disabled action describes the unassigned state, and effective capacity falls from one to zero. After reload the assignment is still empty and capacity is still zero. Tapping the second post then restores capacity to one. All six staffing cases passed in compiled Chromium with touch input emulated for the new case.

## Verify touch rejection of an occupied post

[Lane A reservation](https://linear.app/spectranoir/issue/SPE-3369#comment-09168079-b7dd-4da9-9d1f-913fe0a400fc) covers this note and the existing staffing Chromium spec on `codex/staffing-touch-occupied-post-coverage` from clean main `783cb1680075b40975532c69deba13334ab32c8e`.

The compiled Chromium case imports the same two eligible analysis staff records as the keyboard and controller cases. At a 320-pixel viewport, emulated touch opens staffing management, assigns both staff members, and attempts to move the second staff member to the first person's occupied post. The action describes that staff member's current post, the status shows the canonical rejection, and the panel fits without horizontal overflow. Capacity stays at two and campaign export confirms both assignments are unchanged. All seven staffing cases passed.

## Verify controller Back and Forward from staffing management

[Lane A reservation](https://linear.app/spectranoir/issue/SPE-3369#comment-057eeefc-22b2-4fc0-a1dd-40059d8352d2) covers this note and the existing staffing Chromium spec on `codex/staffing-controller-history-coverage` from clean main `73980d16c5050ddc796abbbd301eac517da9df1f`.

The Chromium case hires an eligible staff member and waits for the Agency staffing shortcut to appear. Standard gamepad snapshots open the assignment heading, move to the first post, and reopen the heading. One controller Back returns to the shortcut. Forward restores the heading with its capacity description, and the D-pad reaches the described first post. All eight compiled staffing cases passed. The case uses emulated controller input for the staffing navigation after ordinary campaign setup.

## Verify the controller staffing shortcut after remapping and reload

[Lane A reservation](https://linear.app/spectranoir/issue/SPE-3369#comment-e07941ff-001d-450c-8f5e-f86d320d42ea) covers this note and the existing staffing Chromium spec on `codex/staffing-remapped-controller-shortcut` from clean main `0bda632e4b2b36b2fa6013c147ece237f7d37338`.

The compiled Chromium case hires an eligible staff member and changes the controller binding for **Manage operational posts in Agency Command** through Settings. After reloading Agency, the former default leaves the player on Agency without focusing the assignments heading. The replacement opens that heading with its current capacity description. All nine compiled staffing cases passed. The case uses emulated controller input for binding capture and activation after ordinary campaign setup.

## Verify the remapped staffing key and preserved controller shortcut

[Lane A reservation](https://linear.app/spectranoir/issue/SPE-3369#comment-1013d2ff-16fd-4947-afd1-37ce7fcd9c99) covers this note and the existing staffing Chromium spec on `codex/staffing-remapped-keyboard-shortcut` from clean main `f7a1ac062d7cad1e650a4af418c17df5599b11d0`.

The Chromium case hires an eligible staff member, changes **Manage operational posts in Agency Command** from Alt+Shift+M to Alt+Shift+P through Settings, and reloads Agency. Alt+Shift+M leaves focus on the shortcut. Alt+Shift+P opens the assignments heading and exposes the capacity description. Emulated controller Back returns focus to the shortcut, and the original controller staffing button still opens the same described heading. All ten compiled staffing cases passed.

## Verify keyboard unassignment and assignment after reload

[Lane A reservation](https://linear.app/spectranoir/issue/SPE-3369#comment-d566644c-af42-479f-967b-f3c86c5238a6) covers this note and the existing staffing Chromium spec on `codex/staffing-keyboard-unassign-reload` from clean main `ad458cec479dc84e8d7893d25e41bc95bb0b4395`.

After ordinary campaign and Recruitment setup, the browser case uses Enter and Tab for the staffing controls. It checks the current-post description, the unassignment status, retained focus, and the updated disabled description. Reload preserves the unassigned state and zero capacity. Enter opens the described heading again, and Tab reaches the second post. Assigning it updates the focused control, reports success, and restores effective capacity to one.

## Verify direct keyboard reassignment and capacity after reload

[Lane A reservation](https://linear.app/spectranoir/issue/SPE-3369#comment-9fedf56a-a76f-4041-83a4-223d6f005a76) covers this note and the existing staffing Chromium spec.

After ordinary campaign and Recruitment setup, keyboard input assigns the hire to the first post and moves them directly to the second. Before activation the focused move control describes the first post. After activation the status reports the reassignment, the focused control reads as the new current post, and the old post is available. The heading continues to describe one assigned staff member and one effective capacity. After reload, keyboard entry reaches the former post's move action with the new assignment in its description.
