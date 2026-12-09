# SPE-3424 Protective-condition-constrained civilian extraction (slice 1)

Pure deterministic projection module for extraction milestones under a maintained protective prerequisite.

**Status:** implemented as pure projection/validation only; no new registry, warning engine, route engine, dispatch, or settlement authority.

Consumes existing owners by reference. Repeated evaluation is deterministic and idempotent for the same inputs. Successful extraction does not imply incident or threat settlement.

Tests: `src/domain/protectiveConditionConstrainedExtraction.test.ts`
