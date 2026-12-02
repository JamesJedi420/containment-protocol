/**
 * SPE-3778 Recurring compliance audit and verified corrective-action closure (slice 1)
 * Pure registry: deterministic audit scheduling, finding identity, corrective linkage, and closure evidence.
 * Consumes existing time, integrity, recommendation, and verification contracts; does not own them.
 */

export type AuditWindow = {
  readonly id: string;
  readonly campaignWeekStart: number;
  readonly campaignWeekEnd: number;
};

export type FindingStatus =
  | 'open'
  | 'corrective_linked'
  | 'verification_pending'
  | 'verified_closed'
  | 'unresolved';

export type AuditFinding = {
  readonly id: string;
  readonly auditWindowId: string;
  readonly deficiencyRef: string;
  readonly recommendationRef?: string;
  readonly status: FindingStatus;
  readonly verificationEvidenceRef?: string;
};

export type AuditRecord = {
  readonly id: string;
  readonly window: AuditWindow;
  readonly findings: readonly AuditFinding[];
};

const VALID_STATUS: readonly FindingStatus[] = [
  'open',
  'corrective_linked',
  'verification_pending',
  'verified_closed',
  'unresolved',
];

export function validateAuditWindow(window: unknown): window is AuditWindow {
  if (!window || typeof window !== 'object') return false;
  const w = window as Record<string, unknown>;
  return (
    typeof w.id === 'string' &&
    w.id.length > 0 &&
    typeof w.campaignWeekStart === 'number' &&
    Number.isInteger(w.campaignWeekStart) &&
    w.campaignWeekStart >= 0 &&
    typeof w.campaignWeekEnd === 'number' &&
    Number.isInteger(w.campaignWeekEnd) &&
    w.campaignWeekEnd >= w.campaignWeekStart
  );
}

export function validateFinding(finding: unknown): finding is AuditFinding {
  if (!finding || typeof finding !== 'object') return false;
  const f = finding as Record<string, unknown>;
  if (typeof f.id !== 'string' || f.id.length === 0) return false;
  if (typeof f.auditWindowId !== 'string' || f.auditWindowId.length === 0) return false;
  if (typeof f.deficiencyRef !== 'string' || f.deficiencyRef.length === 0) return false;
  if (!VALID_STATUS.includes(f.status as FindingStatus)) return false;
  if (f.recommendationRef !== undefined && typeof f.recommendationRef !== 'string') return false;
  if (f.verificationEvidenceRef !== undefined && typeof f.verificationEvidenceRef !== 'string')
    return false;
  return true;
}

export function validateAuditRecord(record: unknown): record is AuditRecord {
  if (!record || typeof record !== 'object') return false;
  const r = record as Record<string, unknown>;
  if (typeof r.id !== 'string' || r.id.length === 0) return false;
  if (!validateAuditWindow(r.window)) return false;
  if (!Array.isArray(r.findings)) return false;
  return r.findings.every(validateFinding);
}

export function lookupFindingById(
  records: readonly AuditRecord[],
  findingId: string,
): AuditFinding | undefined {
  for (const record of records) {
    const found = record.findings.find((f) => f.id === findingId);
    if (found) return found;
  }
  return undefined;
}

export function isVerifiedClosure(finding: AuditFinding): boolean {
  return finding.status === 'verified_closed' && typeof finding.verificationEvidenceRef === 'string';
}
