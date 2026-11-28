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
