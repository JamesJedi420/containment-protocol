# SPE-1578 — Nonhuman witness reliability model (slice 1)

## Shipped status

**In progress** — pure domain registry + deterministic tests. No GameState, no UI, no dialogue engine.

| Field | Value |
| --- | --- |
| **Linear** | [SPE-1578](https://linear.app/spectranoir/issue/SPE-1578) |
| **Branch** | `grok/spe-1578-nonhuman-witness-reliability-registry` |
| **Boundary** | Bounded witness kinds, communication channels, reliability bounds, interpretation costs, and usability evaluation for clue/map-claim. |

## Acceptance coverage (slice 1)

- At least one nonhuman witness (animal gesture, drone image fragments) provides usable information through a nonstandard channel.
- Reliability bound + interpretation cost can disable usability (low bound with high cost).
- Map-claim usability differs from clue usability for the same record.
- Targeted tests cover parse validation, lookup, malformed/duplicate/max-records rejection, and deterministic evaluation.

## Exclusions

No full testimony simulator, no human-dialogue parity, no hidden-truth leakage, no new event bus. Downstream clue/rumor/map owners consume this registry where applicable.
