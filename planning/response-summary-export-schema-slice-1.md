# SPE-852 — Response summary export schema (slice 1)

## Boundary

Pure deterministic registry and validation for compact executive response-summary exports.

## Implemented

- `src/domain/responseSummaryExportSchema.ts` — record types, phases, and `validateResponseSummaryExport`.
- `src/domain/responseSummaryExportSchema.test.ts` — targeted validation cases.

## Acceptance covered

- Completed and unfinished actions represented together.
- Partner, authority, and challenge fields in one compact schema.
- In-progress execution phase supported.
- Deterministic validation of the documented contract.

## Out of scope

Live plan state mutation, full reporting suite, narrative generation, or new authority engines.
