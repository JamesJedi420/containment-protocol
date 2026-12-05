import { describe, expect, it } from 'vitest';
import {
  validateMessageReliability,
  projectConfidence,
  type MessageReliabilityRecord,
} from './messageReliability';

describe('messageReliability (SPE-2270 slice 1)', () => {
  const valid: MessageReliabilityRecord = {
    id: 'msg-1',
    truthBand: 'distortion',
    distortionVector: 'partial_omission',
    trustInputs: ['source_a', 'source_b'],
    contaminationRefs: ['event-42'],
    confidence: 0.65,
  };

  it('accepts a valid record', () => {
    const result = validateMessageReliability(valid);
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
    expect(projectConfidence(valid)).toBe(0.65);
  });

  it('rejects missing id', () => {
    const result = validateMessageReliability({ ...valid, id: '' });
    expect(result.ok).toBe(false);
    expect(result.errors).toContain('missing_id');
  });

  it('rejects invalid truth band', () => {
    const result = validateMessageReliability({
      ...valid,
      truthBand: 'unknown' as any,
    });
    expect(result.ok).toBe(false);
    expect(result.errors).toContain('invalid_truth_band');
  });

  it('rejects confidence out of range', () => {
    const result = validateMessageReliability({ ...valid, confidence: 1.5 });
    expect(result.ok).toBe(false);
    expect(result.errors).toContain('confidence_out_of_range');
  });

  it('rejects duplicate trust inputs', () => {
    const result = validateMessageReliability({
      ...valid,
      trustInputs: ['a', 'a'],
    });
    expect(result.ok).toBe(false);
    expect(result.errors).toContain('duplicate_trust_input');
  });

  it('rejects null/undefined', () => {
    expect(validateMessageReliability(null).ok).toBe(false);
    expect(validateMessageReliability(undefined).ok).toBe(false);
  });

  it('is deterministic', () => {
    const a = validateMessageReliability(valid);
    const b = validateMessageReliability(valid);
    expect(a).toEqual(b);
  });
});
