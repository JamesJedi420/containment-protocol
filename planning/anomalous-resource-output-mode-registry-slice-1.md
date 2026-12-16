# SPE-2195 — Anomalous resource-output mode registry (slice 1)

Pure domain registry. No GameState, no UI, no resource mutation.

| Field | Value |
| ----- | ----- |
| **Linear** | [SPE-2195](https://linear.app/spectranoir/issue/SPE-2195) |
| **Parent** | [SPE-177](https://linear.app/spectranoir/issue/SPE-177) |
| **Branch** | `grok/spe-2195-anomalous-resource-output-mode-registry-v2` |
| **Status** | **Implemented** — draft PR pending |

## Acceptance covered

- valid generator exposes outputMode, flowRate, commandInterface, hazardBand, canonicalOutputResourceRef, occurrenceIdentity
- validation accepts well-formed mapped declaration; rejects malformed/unmapped
- equivalent inputs produce byte-stable deterministic output
- downstream can consume resource ref and occurrence identity
- targeted tests for legal, malformed, unknown ref, deterministic identity, stable projection

## Boundaries

No inventory, stockpile, currency, pricing, scarcity, allocation, progression, or storage authority. No direct resource mutation.
