import { describe, expect, it } from 'vitest';
import {
  isVerifiedClosure,
  lookupFindingById,
  validateAuditRecord,
  validateAuditWindow,
  validateFinding,
  type AuditRecord,
} from './recurringComplianceAuditRegistry';

describe('recurringComplianceAuditRegistry', () => {
  const validWindow = {
    id: 'audit-w1',
    campaignWeekStart: 10,
    campaignWeekEnd: 12,
  };

  const validFinding = {
    id: 'f1',
    auditWindowId: 'audit-w1',
    deficiencyRef: 'def-blast-door-seal',
    status: 'open' as const,
  };

  it('validates a well-formed audit window', () => {
    expect(validateAuditWindow(validWindow)).toBe(true);
  });

  it('rejects malformed windows', () => {
    expect(validateAuditWindow(null)).toBe(false);
    expect(validateAuditWindow({ id: '', campaignWeekStart: 1, campaignWeekEnd: 2 })).toBe(false);
    expect(validateAuditWindow({ id: 'w', campaignWeekStart: 5, campaignWeekEnd: 4 })).toBe(false);
  });

  it('validates findings and rejects bad status', () => {
    expect(validateFinding(validFinding)).toBe(true);
    expect(validateFinding({ ...validFinding, status: 'bogus' })).toBe(false);
  });

  it('validates a full audit record with findings', () => {
    const record: AuditRecord = {
      id: 'audit-1',
      window: validWindow,
      findings: [validFinding, { ...validFinding, id: 'f2', status: 'verified_closed', verificationEvidenceRef: 'ev-1' }],
    };
    expect(validateAuditRecord(record)).toBe(true);
  });

  it('looks up findings by id across records', () => {
    const records: AuditRecord[] = [
      {
        id: 'a1',
        window: validWindow,
        findings: [validFinding],
      },
    ];
    expect(lookupFindingById(records, 'f1')?.id).toBe('f1');
    expect(lookupFindingById(records, 'missing')).toBeUndefined();
  });

  it('recognizes verified closure only with evidence', () => {
    expect(isVerifiedClosure({ ...validFinding, status: 'verified_closed', verificationEvidenceRef: 'ev-1' })).toBe(true);
    expect(isVerifiedClosure({ ...validFinding, status: 'verified_closed' })).toBe(false);
    expect(isVerifiedClosure(validFinding)).toBe(false);
  });
});
