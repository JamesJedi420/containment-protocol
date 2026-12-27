# SPE-1354 Weekly field-agent hiring

[SPE-1354](https://linear.app/spectranoir/issue/SPE-1354) owns the weekly review. James Dye is the Linear owner. Claim `CP-LANE-A-20261125-0603-HIRE` assigns this slice to native session `01a21297-ccac-7122-a5ac-69ad6912388a` on `codex/spe-1354-weekly-field-agent-hire`. SPE-3752 returned ready on November 25 at 12:06 UTC with clean named MSI main `d8584d9e84de930ec8f4125ad74e7dc6746d3123` and an empty open and draft PR inventory.

Latest Report uses the existing report-marker interval, the typed hire record and the linked field-agent Roster history. A verified hire supplies the recorded source and a link to review the new agent before assigning duties. The existing quiet-period browser fixture compares ordinary Week 2 Recruitment against inaction and checks the exact report and Roster identity after reload while preserving the same open case and quiet case outcomes. Focused tests cover missing markers, outside-window events, staff and instructor categories, and sparse legacy hire records. SPE-3348 selects validators.

The five reserved paths are this note, `src/features/operations/frontDeskView.ts`, `src/features/operations/FrontDeskPage.tsx`, `src/features/operations/FrontDeskPage.test.tsx`, and `e2e/quiet-period.spec.ts`. Recruiting, simulation, persistence, Event Feed and other review outcomes retain their existing owners and scope. SPE-1354 remains In Progress. Release is separately serialized.

## Keyboard arrival at current readiness

[Lane A reservation CP-LANE-A-AFTER-5140-F2073AE0](https://linear.app/spectranoir/issue/SPE-1354#comment-449fc4eb-c452-4fdc-b870-21ec9a62dfa3) uses `codex/latest-report-hire-readiness-focus` from clean named MSI main `f2073ae010a27f06754f5d34928cd108876bc363`. SPE-3752 returned ready with the independent [Agent P hold on #5128](https://github.com/JamesJedi420/containment-protocol/pull/5128#issuecomment-7222546756).

The November 20 staff acceptance calls for a valid next decision after a material staff change. Enter on **Review [agent] in Roster** focuses the existing **Operational snapshot** in the hired agent’s dossier. Direct entry uses ordinary route focus. The existing quiet-campaign comparison checks the specific hire after reload, keyboard arrival, focus on the main landmark after browser Back and Forward, and the no-hire path. The dossier component test checks focus and tab history alongside injury and training links. This slice covers the report link and dossier focus through existing router state.

## Completed-week support staff hiring

[Lane A reservation](https://linear.app/spectranoir/issue/SPE-1354#comment-f5c98e4d-a31d-4f6d-829d-0df7557c0d8f) covers the November 20 staff change and next decision criteria on `codex/spe-1354-weekly-support-intake` from `f48be3ed63cf2977a9cd7b1ee0605d2eaaedd50b`. Latest Report previously separated field agents and instructors but omitted operational support hires.

[Recruitment](https://github.com/JamesJedi420/containment-protocol/blob/f48be3ed63cf2977a9cd7b1ee0605d2eaaedd50b/src/domain/sim/hire.ts#L418-L447) records the name, matching candidate and staff IDs, category and week. Hiring clears inherited post occupancy. [Agency](https://github.com/JamesJedi420/containment-protocol/blob/f48be3ed63cf2977a9cd7b1ee0605d2eaaedd50b/src/features/agency/operationalStaffingView.ts#L84-L102) reads that same event for the name. Its capacity roster can corroborate membership only. [Imported support records](https://github.com/JamesJedi420/containment-protocol/blob/f48be3ed63cf2977a9cd7b1ee0605d2eaaedd50b/src/app/store/runTransfer.ts#L3784-L3815) lack an independent name and may receive a default specialty. Label the name as recorded. Never infer historical specialty, current availability, assignment, vacancies or capacity.

Require a unique hire within the completed report markers. Retained conflicts can invalidate a hire across weeks. Show the three newest supported entries and a total on overflow, keep independent entries when evidence is incomplete and omit the action on a quiet week. Review operational posts uses Agency's existing focus target. Missing or discarded data cannot be reconstructed.

The Front Desk projection, page and component tests share this boundary with this note and `e2e/weekly-coaching.spec.ts`. Compare the same ordinary Week 2 with and without hiring, close the week, reload and follow the keyboard link. SPE-3366 retains hire identity, SPE-3135 and SPE-3136 retain capacity, and SPE-3369 retains post management. No simulation, persistence or other intake changes.
