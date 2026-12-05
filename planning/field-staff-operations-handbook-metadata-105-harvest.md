# Harvest — `field-staff-operations-handbook-metadata-105`

**Source:** Readable field-operations handbook PDF (320 pp; mission structure, beliefs/goals/instincts, identity-resource, conditions, conflicts, seasons, territories, advancement). Pattern-only — no imported setting names, oath prose, species politics, maps, art, or copyrighted sheet text.

**Dedup:** Supplements `tabletop-mechanics-transcript-metadata-87`, `home-bases-transcript-metadata-48`, `mission-hub-guide-patterns-metadata-44`, `stonetop-settlement-playbook-metadata-110` (downtime/season slices). Actor **belief tracks** on cases (SPE-677) differ from staff **ethical stance / goal / instinct** fields (SPE-158).

**Repo at triage:** `missionIntakeRouting.ts`, `teamComposition.ts`, `beliefTracks.ts`, `campaignCalendar.ts`, `advanceWeek.ts`, `responderDutyEvaluation.ts`, `responderEnergyBudget.ts`, `pressure.ts`, `partial` and `success` in `shared/outcomes.ts`, SPE-1610 conflict substrate.

## Adjudication summary

**Candidates:** 105 (80 + 10 + 15 = 105).

| Verdict | Count |
| ------- | ----: |
| fold-in | 80 |
| no-op | 10 |
| contradiction check | 15 |
| new child | 0 |

## Primary owner map

| Owner | Candidates |
| ----- | ---------- |
| SPE-2110 | Intake |
| SPE-1085, SPE-151, SPE-1044 | C91–C105 |
| SPE-16, SPE-626, SPE-1120 | C1–C3, C41–C42, C61–C64, C90 |
| SPE-158, SPE-2095, SPE-161 | C11–C22, C27–C28, C40, C70–C71, C86 |
| SPE-677 | C12 supplement (case belief pressure vs actor stance) |
| SPE-1025, SPE-17 | C25–C26 |
| SPE-1052, SPE-1562, SPE-612 | C7–C9 |
| SPE-98, SPE-1074, SPE-145 | C8, C57–C58, C69 |
| SPE-788, SPE-373, SPE-2180 | C4–C6, C21, C39 |
| SPE-1334, SPE-927 | C5 |
| SPE-35, SPE-1160 | C10, C43–C44 partial, C60 |
| SPE-562, SPE-704, SPE-1734 | C35–C38, C87 |
| SPE-1610, SPE-62, SPE-164 | C50–C56, C55 |
| SPE-529, SPE-371, SPE-605 | C43–C44, C76–C78 |
| SPE-1071, SPE-1485, SPE-1701 | C45–C49 |
| SPE-1101, SPE-196, SPE-1059 | C24, C72–C74, C23 |
| SPE-130, SPE-1653, SPE-614, SPE-793 | C31–C34 |
| SPE-42, SPE-1024, SPE-1063 | C17, C22, C65 |
| SPE-83 | C27–C28 |
| SPE-854, SPE-1034 | C59, C68 |
| SPE-1555, SPE-468 | C6 |
| SPE-1443 | C67 |

## Per-candidate outcomes (abbrev.)

| ID | Verdict | Owner(s) | Note |
| -- | ------- | -------- | ---- |
| C1–C3 | fold_in | SPE-16, SPE-626 | Contract packet, duty taxonomy, itinerary/overdue alerts |
| C4–C6 | fold_in | SPE-788, SPE-1555 | Jurisdiction, entry compliance, gift/grant economy |
| C7–C9 | fold_in | SPE-1052, SPE-98 | Base residents, stockpile, passive deterrent assets |
| C10 | fold_in | SPE-35, SPE-151 | Staff oath/doctrine constraints |
| C11–C18 | fold_in | SPE-158, SPE-161, SPE-677 | Belief/goal/instinct actor modeling |
| C19–C22 | fold_in | SPE-158, SPE-788 | Relationship web, friend/enemy/mentor contacts |
| C23–C26 | fold_in | SPE-1059, SPE-196, SPE-1025 | Rank, promotion review, team role coverage |
| C27–C30 | fold_in | SPE-83, SPE-158, SPE-1101 | Identity-resource, resolve/persona, luck-after-evidence |
| C31–C34 | fold_in | SPE-130, SPE-1653, SPE-614 | Operational conditions, partial success, failure twists |
| C35–C38 | fold_in | SPE-562, SPE-16, SPE-1734 | Pressure/recovery phases, check currency, debrief recap |
| C39 | fold_in | SPE-626, SPE-158 | Offscreen staff catch-up |
| C40 | fold_in | SPE-158, SPE-788 | Relationship-threat hooks |
| C41–C42 | fold_in | SPE-16, SPE-788 | Four-axis hazards, known vs reserve twists |
| C43–C44 | fold_in | SPE-529, SPE-371 | Weather system + failure-driven weather twists |
| C45–C49 | fold_in | SPE-1071, SPE-1734, SPE-1701 | Seasonal pressure, event-driven phases, downtime reflection |
| C50–C54 | fold_in | SPE-1610, SPE-62 | Unified conflict, declared goals, disposition, compromise |
| C55–C56 | fold_in / contradiction | SPE-1610, SPE-1085 | Severe-stakes + surrender (C55 guardrail overlap) |
| C57–C60 | fold_in | SPE-98, SPE-145, SPE-854, SPE-35 | Context gear, PPE tradeoffs, evidence in negotiation, promises |
| C61–C90 | fold_in / no-op | various | Contract sheet, obstacles, teamwork, wises, resources, advancement, traits |
| C91–C105 | contradiction_check | SPE-1085, SPE-151 | IP, violence, death stakes, consent, ethics, medical, civil liberties, hardship, calendar, weather fiction, dignity, rank agency, gear abstraction, source expression |

## No-op notes (10)

| ID | Reason |
| -- | ------ |
| C50 (partial) | Unified conflict substrate noted in `tabletop-mechanics-transcript-metadata-87` |
| C5–C7 (partial) | Base/stockpile overlap `home-bases-transcript-metadata-48` |
| C26 (partial) | `teamComposition` missing-coverage already in `mission-hub-guide-patterns-metadata-44` |
| C62–C63 (partial) | Obstacle/task-shopping covered by SPE-793 / intake patterns |
| C73 (partial) | Untrained attempt pattern in advancement substrates |
| C89 (partial) | Background actor discretion in sim advance paths |
