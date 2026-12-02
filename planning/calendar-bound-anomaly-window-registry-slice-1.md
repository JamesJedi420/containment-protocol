# SPE-646 — Calendar-bound anomaly window registry (slice 1)

Bounded schema only. No live calendar, holiday simulator, GameState field, or scheduling runtime.

- `src/domain/calendarBoundAnomalyWindowRegistry.ts`: window kind, effect bundles, date tokens, optional settlement policy shift, validation, normalization, and deterministic lookup.
- `src/test/calendarBoundAnomalyWindowRegistry.test.ts`: fixtures for activity spike and inverse protection, missing effects, unknown kind, invalid dates, duplicates, and lookup statuses.

Named windows with explicit effect bundles and date tokens are required. Parent SPE-646 remains the calendar-hazard umbrella. Distinguishes from general seasonality (SPE-1071).

This slice claims no gameplay use, persistence, or downstream civic application beyond the pure registry surface.
