# Haven district windows at week close

The dock night-shift follow-up starts from `632c3c0f`. At that revision, the unloading overlay added 150 people in every Harbor Docks time band. Newly authored schedules restrict that increase to night. The case dossier and incident tags use the same applied-overlay record. The browser regressions select week-two dock incidents with campaign seeds 3 (afternoon) and 15 (night) and exercise native import, reload and week close.

[SPE-109](https://linear.app/spectranoir/issue/SPE-109) owns district time-cadence scheduling. At base `8d61c1f8`, new campaigns had no district schedule, and production week close never called the existing ambient case generator.

New games receive the six authored Haven districts and five time bands. After follow-ups and raids, eligible world activity can fill one remaining case slot. Separate scoped decisions select the district and time band for the upcoming week. District identity and traffic feed the existing template weights. The case dossier identifies the district, time band, witness conditions and applicable overlays. Old saves preserve their prior weekly intake.

The recorded Chromium test uses native import to lower containment to 30 and raise the active-case cap to 12. It advances the week, opens the generated case from the All tab, checks the encounter profile and replays from the pre-close save. Targeted simulation tests compare alternate districts and encounter families. Hydration tests cover old campaigns, signed modifiers and authored event windows. This slice covers weekly incident generation. Player-selected day-part actions and time-locked activities remain open on SPE-109.
