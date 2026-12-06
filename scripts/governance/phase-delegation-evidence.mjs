import { readAuthorityContract, validateAuthorityContract } from './authority-contract.mjs'

const text = (value) => typeof value === 'string' && value.trim().length > 0
const hasFields = (record, keys) => keys.every((key) => text(record?.[key]))
const scopeKeys = ['candidateId', 'candidateRevision', 'workstream', 'mutationClass']
const bindingKeys = [...scopeKeys, 'phase', 'artifactId', 'artifactRevision']
const matches = (record, target, keys) => keys.every((key) => record?.[key] === target[key])

function instant(value) {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)
  )
    return NaN
  const parsed = Date.parse(value)
  if (!Number.isFinite(parsed)) return NaN
  const normalized = value.length === 20 ? value.slice(0, -1) + '.000Z' : value
  return new Date(parsed).toISOString() === normalized ? parsed : NaN
}

function blocked(reason, phase = null) {
  return { status: 'unverified', reason, phase }
}

function checkDelegation(record, decision, target, userId, decisionAt, now) {
  if (
    !hasFields(record, ['id', 'sourceRef', 'issuerId', 'delegateId']) ||
    record.id !== decision.delegationId ||
    record.issuerId !== userId ||
    record.delegateId !== decision.actorId
  )
    return 'unverified-delegation'
  if (record.status !== 'current') return 'delegation-not-current'
  if (!matches(record, target, bindingKeys) || record.permittedDecision !== decision.decision) {
    return 'delegation-scope-mismatch'
  }
  const from = instant(record.effectiveFrom)
  const until = instant(record.expiresAt)
  if (!(from <= decisionAt && decisionAt <= now && now < until))
    return 'delegation-outside-effective-period'
  return null
}

/**
 * The trusted reader must retrieve authenticated current source records for the
 * requested candidate and workstream, as of the evaluation instant. It must
 * return null if the source is unavailable, stale, conflicting, or cannot
 * establish attribution/current status. Never use request-body records as the
 * reader or clock. The clock is an infrastructure dependency, not request data.
 */
export function verifyPhaseDelegationEvidence(
  request,
  readCurrentSnapshot,
  readCurrentTime = () => new Date().toISOString()
) {
  let policy
  try {
    policy = readAuthorityContract()
    validateAuthorityContract(policy)
  } catch {
    return blocked('unverifiable-policy')
  }
  let checkedAt
  try {
    checkedAt = readCurrentTime()
  } catch {
    return blocked('unverifiable-time')
  }
  const now = instant(checkedAt)
  if (!Number.isFinite(now) || request?.asOf != null) return blocked('unverifiable-time')
  const phase = policy.phases.find(({ id }) => id === request?.phase)
  if (
    !hasFields(request, [...bindingKeys, 'sourceRevision']) ||
    !phase ||
    request.policyVersion !== policy.policyVersion ||
    request.mutationClass !== 'backlog-shape' ||
    !policy.crossWorkstream.workstreams.includes(request.workstream)
  ) {
    return blocked('invalid-request')
  }

  let snapshot
  try {
    snapshot = readCurrentSnapshot({
      candidateId: request.candidateId,
      workstream: request.workstream,
      asOf: checkedAt,
    })
  } catch {
    return blocked('unverifiable-source')
  }
  if (
    !hasFields(snapshot, ['sourceRef', 'userId']) ||
    snapshot.sourceRevision !== request.sourceRevision ||
    instant(snapshot.checkedAt) !== now ||
    !matches(snapshot, request, scopeKeys) ||
    ![snapshot.assessments, snapshot.decisions, snapshot.delegations].every(Array.isArray)
  ) {
    return blocked('unverifiable-source')
  }

  const verified = []
  let previousAt = -Infinity
  for (const requirement of policy.phases.slice(0, phase.ordinal)) {
    const id = requirement.id
    const assessments = snapshot.assessments.filter((record) => record?.phase === id)
    const decisions = snapshot.decisions.filter((record) => record?.phase === id)
    if (assessments.length !== 1 || decisions.length !== 1)
      return blocked('missing-or-conflicting-evidence', id)
    const [assessment] = assessments
    const [decision] = decisions
    const target = {
      ...request,
      phase: id,
      artifactId: assessment.artifactId,
      artifactRevision: assessment.artifactRevision,
    }
    const preparedAt = instant(assessment.preparedAt)
    const decisionAt = instant(decision.decidedAt)
    if (
      !hasFields(assessment, [...bindingKeys, 'authorId', 'sourceRef']) ||
      !hasFields(decision, ['actorId', 'sourceRef']) ||
      !matches(assessment, target, scopeKeys) ||
      !matches(decision, target, bindingKeys) ||
      (id === phase.id && !matches(target, request, bindingKeys))
    )
      return blocked('evidence-binding-mismatch', id)
    if (
      assessment.status !== 'current' ||
      decision.status !== 'current' ||
      !(previousAt < preparedAt && preparedAt <= decisionAt && decisionAt <= now)
    ) {
      return blocked('noncurrent-or-unordered-evidence', id)
    }
    if (assessment.authorId === decision.actorId) return blocked('self-approval', id)
    if (
      !['approve', 'reject'].includes(decision.decision) ||
      (decision.decision === 'approve' && decision.marker !== requirement.approvalMarker) ||
      (decision.decision === 'reject' && decision.marker != null)
    ) {
      return blocked('invalid-decision', id)
    }
    if (id !== phase.id && decision.decision !== 'approve')
      return blocked('prerequisite-not-approved', id)

    const direct = decision.actorId === snapshot.userId
    let delegation
    if (direct) {
      if (decision.delegationId != null) return blocked('conflicting-provenance', id)
    } else {
      if (decision.role !== 'independent-reviewer' || !text(decision.delegationId)) {
        return blocked('unverified-reviewer', id)
      }
      const delegations = snapshot.delegations.filter(
        (record) => record?.id === decision.delegationId
      )
      if (delegations.length !== 1) return blocked('unverified-delegation', id)
      delegation = delegations[0]
      const reason = checkDelegation(delegation, decision, target, snapshot.userId, decisionAt, now)
      if (reason) return blocked(reason, id)
    }

    verified.push({
      phase: id,
      decision: decision.decision,
      provenance: direct ? 'direct-user' : 'delegated-reviewer',
      assessmentRef: assessment.sourceRef,
      decisionRef: decision.sourceRef,
      ...(delegation ? { delegationRef: delegation.sourceRef } : {}),
    })
    previousAt = decisionAt
  }
  return {
    status: 'verified',
    target: Object.fromEntries(bindingKeys.map((key) => [key, request[key]])),
    policyVersion: policy.policyVersion,
    sourceRevision: snapshot.sourceRevision,
    sourceRef: snapshot.sourceRef,
    checkedAt: snapshot.checkedAt,
    decisions: verified,
  }
}
