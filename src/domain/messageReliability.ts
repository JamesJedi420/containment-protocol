/**
 * SPE-2270 Message reliability and confidence model (slice 1)
 * Pure domain registry: inspectable reliability projection for messages.
 * No GameState, no persistence, no side effects.
 */

export type TruthBand = 'truthful' | 'omission' | 'distortion' | 'lie' | 'contaminated';

export interface MessageReliabilityRecord {
  readonly id: string;
  readonly truthBand: TruthBand;
  readonly distortionVector?: string;
  readonly trustInputs: readonly string[];
  readonly contaminationRefs: readonly string[];
  readonly confidence: number; // 0..1
}

export type ReliabilityErrorCode =
  | 'missing_id'
  | 'invalid_truth_band'
  | 'confidence_out_of_range'
  | 'duplicate_trust_input'
  | 'duplicate_contamination_ref';

export interface ReliabilityValidationResult {
  ok: boolean;
  errors: ReliabilityErrorCode[];
}

const VALID_BANDS: ReadonlySet<TruthBand> = new Set([
  'truthful',
  'omission',
  'distortion',
  'lie',
  'contaminated',
]);

export function validateMessageReliability(
  record: Partial<MessageReliabilityRecord> | null | undefined,
): ReliabilityValidationResult {
  const errors: ReliabilityErrorCode[] = [];
  if (!record || typeof record.id !== 'string' || record.id.trim() === '') {
    errors.push('missing_id');
  }
  if (!record || !VALID_BANDS.has(record.truthBand as TruthBand)) {
    errors.push('invalid_truth_band');
  }
  if (
    !record ||
    typeof record.confidence !== 'number' ||
    record.confidence < 0 ||
    record.confidence > 1 ||
    Number.isNaN(record.confidence)
  ) {
    errors.push('confidence_out_of_range');
  }
  if (record && Array.isArray(record.trustInputs)) {
    const seen = new Set<string>();
    for (const input of record.trustInputs) {
      if (typeof input === 'string' && seen.has(input)) {
        errors.push('duplicate_trust_input');
        break;
      }
      if (typeof input === 'string') seen.add(input);
    }
  }
  if (record && Array.isArray(record.contaminationRefs)) {
    const seen = new Set<string>();
    for (const ref of record.contaminationRefs) {
      if (typeof ref === 'string' && seen.has(ref)) {
        errors.push('duplicate_contamination_ref');
        break;
      }
      if (typeof ref === 'string') seen.add(ref);
    }
  }
  return { ok: errors.length === 0, errors };
}

export function projectConfidence(record: MessageReliabilityRecord): number {
  // Pure projection; slice 1 does not alter band.
  return record.confidence;
}
