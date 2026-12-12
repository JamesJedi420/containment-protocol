# Recruitment vocations

[SPE-199](https://linear.app/spectranoir/issue/SPE-199) covers two-step vocation generation. The pre-change baseline was `be8eaed6`. On December 12, 2026, the production Chromium test and seeded regressions verified the recruitment path below at `24f1b93f`.

Open-call agents draw an expertise role and a specialization from that role's table in `src/domain/sim/candidateGenerator.ts`. Faction referrals use the selected contact's authored vocation. A research fellowship generates cognitive and technical attributes for an analyst specializing in forensics. The generator consumes the same weekly random draws when a referral fixes a value.

The candidate board and hiring command both use `src/domain/recruitment/hireOutcome.ts`. Forensics and incident reconstruction lead analysts to Case Investigator. Signal analysis leads to Systems Technician. The hired operative retains the specialization and generated attributes in the existing agent record.

`src/test/recruitment.generator.test.ts` covers the seeded branches and fellowship attributes. `e2e/recruitment-vocations.spec.ts` starts with a save that unlocks the fellowship, advances the week, hires the fellow from the board, replaces the campaign, then restores the hired operative through Export Run and Import Run.

This delivers the recruitment path. Settlement role demand and region-first population generation remain outside this slice. Haven's district schedule supplies encounter conditions and has no occupational demand input. SPE-198 and SPE-202 describe regional origin and population generation. SPE-199 remains open for the settlement and background integration.
