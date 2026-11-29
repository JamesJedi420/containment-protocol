/**
 * SPE-3021 — runtime site topology delta contract (slice 1).
 *
 * Pure deterministic layer: effective topology = immutable base (SPE-2932) + valid runtime deltas.
 * Does not mutate base, persist, reveal map knowledge, or implement pathfinding/routing.
 * Fail-closed on malformed, duplicate, dangling, or conflicting deltas.
 */

import type { FacilitySectionGraph, FacilitySpatialNode, FacilitySpatialAdjacencyEdge } from './facilitySectionGraph'
import { SPATIAL_ADJACENCY_EDGE_CLASS } from './facilitySectionGraph'

export const RUNTIME_TOPOLOGY_DELTA_KINDS = [
  'add_node',
  'add_edge',
  'disable_edge',
  'reactivate_edge',
] as const
export type RuntimeTopologyDeltaKind = (typeof RUNTIME_TOPOLOGY_DELTA_KINDS)[number]

export const RUNTIME_TOPOLOGY_DELTA_REJECTIONS = [
  'malformed',
  'duplicate_delta_id',
  'unknown_base',
  'dangling_reference',
  'conflicting_delta',
  'illegal_transition',
] as const
export type RuntimeTopologyDeltaRejection = (typeof RUNTIME_TOPOLOGY_DELTA_REJECTIONS)[number]

export interface RuntimeTopologyDelta {
  readonly id: string
  readonly baseSiteId: string
  readonly kind: RuntimeTopologyDeltaKind
  readonly nodeId?: string
  readonly fromNodeId?: string
  readonly toNodeId?: string
  readonly provenance: string
}

export interface EffectiveTopology {
  readonly base: FacilitySectionGraph
  readonly runtimeNodes: readonly FacilitySpatialNode[]
  readonly runtimeEdges: readonly FacilitySpatialAdjacencyEdge[]
  readonly disabledEdgeKeys: readonly string[]
  readonly acceptedDeltaIds: readonly string[]
}

export type ApplyRuntimeTopologyDeltasResult =
  | { readonly ok: true; readonly effective: EffectiveTopology }
  | { readonly ok: false; readonly rejection: RuntimeTopologyDeltaRejection }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function edgeKey(from: string, to: string): string {
  const [a, b] = from < to ? [from, to] : [to, from]
  return `${a}|${b}`
}

function parseDelta(value: unknown): RuntimeTopologyDelta | 'malformed' {
  if (!isRecord(value)) return 'malformed'
  if (typeof value.id !== 'string' || value.id.length === 0) return 'malformed'
  if (typeof value.baseSiteId !== 'string' || value.baseSiteId.length === 0) return 'malformed'
  if (typeof value.kind !== 'string' || !RUNTIME_TOPOLOGY_DELTA_KINDS.includes(value.kind as any))
    return 'malformed'
  if (typeof value.provenance !== 'string' || value.provenance.length === 0) return 'malformed'
  return {
    id: value.id,
    baseSiteId: value.baseSiteId,
    kind: value.kind as RuntimeTopologyDeltaKind,
    nodeId: typeof value.nodeId === 'string' ? value.nodeId : undefined,
    fromNodeId: typeof value.fromNodeId === 'string' ? value.fromNodeId : undefined,
    toNodeId: typeof value.toNodeId === 'string' ? value.toNodeId : undefined,
    provenance: value.provenance,
  }
}

/**
 * Apply ordered deltas to an immutable base graph.
 * Same base + same ordered accepted deltas always produce the same effective topology.
 * Reapplying the same set is idempotent. Base graph is never mutated.
 */
export function applyRuntimeTopologyDeltas(
  base: FacilitySectionGraph | undefined,
  deltas: readonly unknown[],
  expectedBaseSiteId: string
): ApplyRuntimeTopologyDeltasResult {
  if (!base || !Array.isArray(deltas)) return { ok: false, rejection: 'malformed' }

  const seenIds = new Set<string>()
  const accepted: RuntimeTopologyDelta[] = []
  const runtimeNodes = new Map<string, FacilitySpatialNode>()
  const runtimeEdges = new Map<string, FacilitySpatialAdjacencyEdge>()
  const disabled = new Set<string>()
  const baseNodeIds = new Set(base.nodes.map((n) => n.id))
  const baseEdgeKeys = new Set(base.edges.map((e) => edgeKey(e.fromNodeId, e.toNodeId)))

  for (const raw of deltas) {
    const delta = parseDelta(raw)
    if (delta === 'malformed') return { ok: false, rejection: 'malformed' }
    if (delta.baseSiteId !== expectedBaseSiteId) return { ok: false, rejection: 'unknown_base' }
    if (seenIds.has(delta.id)) return { ok: false, rejection: 'duplicate_delta_id' }
    seenIds.add(delta.id)

    if (delta.kind === 'add_node') {
      if (!delta.nodeId || delta.nodeId.length === 0) return { ok: false, rejection: 'malformed' }
      if (baseNodeIds.has(delta.nodeId) || runtimeNodes.has(delta.nodeId))
        return { ok: false, rejection: 'conflicting_delta' }
      runtimeNodes.set(
        delta.nodeId,
        Object.freeze({
          id: delta.nodeId,
          classification: 'room' as const,
          catalogId: delta.nodeId as any,
        })
      )
    } else if (delta.kind === 'add_edge') {
      if (!delta.fromNodeId || !delta.toNodeId) return { ok: false, rejection: 'malformed' }
      const fromExists = baseNodeIds.has(delta.fromNodeId) || runtimeNodes.has(delta.fromNodeId)
      const toExists = baseNodeIds.has(delta.toNodeId) || runtimeNodes.has(delta.toNodeId)
      if (!fromExists || !toExists) return { ok: false, rejection: 'dangling_reference' }
      const key = edgeKey(delta.fromNodeId, delta.toNodeId)
      if (baseEdgeKeys.has(key) || runtimeEdges.has(key))
        return { ok: false, rejection: 'conflicting_delta' }
      runtimeEdges.set(
        key,
        Object.freeze({
          edgeClass: SPATIAL_ADJACENCY_EDGE_CLASS,
          fromNodeId: delta.fromNodeId < delta.toNodeId ? delta.fromNodeId : delta.toNodeId,
          toNodeId: delta.fromNodeId < delta.toNodeId ? delta.toNodeId : delta.fromNodeId,
        })
      )
    } else if (delta.kind === 'disable_edge') {
      if (!delta.fromNodeId || !delta.toNodeId) return { ok: false, rejection: 'malformed' }
      const key = edgeKey(delta.fromNodeId, delta.toNodeId)
      if (!baseEdgeKeys.has(key) && !runtimeEdges.has(key))
        return { ok: false, rejection: 'dangling_reference' }
      if (disabled.has(key)) return { ok: false, rejection: 'illegal_transition' }
      disabled.add(key)
    } else if (delta.kind === 'reactivate_edge') {
      if (!delta.fromNodeId || !delta.toNodeId) return { ok: false, rejection: 'malformed' }
      const key = edgeKey(delta.fromNodeId, delta.toNodeId)
      if (!disabled.has(key)) return { ok: false, rejection: 'illegal_transition' }
      disabled.delete(key)
    }
    accepted.push(delta)
  }

  const effective: EffectiveTopology = Object.freeze({
    base,
    runtimeNodes: Object.freeze([...runtimeNodes.values()]),
    runtimeEdges: Object.freeze([...runtimeEdges.values()]),
    disabledEdgeKeys: Object.freeze([...disabled]),
    acceptedDeltaIds: Object.freeze(accepted.map((d) => d.id)),
  })
  return { ok: true, effective }
}

/** Canonical effective adjacency query. Does not expose player map knowledge. */
export function queryEffectiveSpatialAdjacency(
  effective: EffectiveTopology | undefined,
  leftNodeId: unknown,
  rightNodeId: unknown
): boolean {
  if (!effective || typeof leftNodeId !== 'string' || typeof rightNodeId !== 'string') return false
  if (leftNodeId === rightNodeId) return false
  const key = edgeKey(leftNodeId, rightNodeId)
  if (effective.disabledEdgeKeys.includes(key)) return false
  const inBase = effective.base.edges.some(
    (e) => edgeKey(e.fromNodeId, e.toNodeId) === key
  )
  const inRuntime = effective.runtimeEdges.some(
    (e) => edgeKey(e.fromNodeId, e.toNodeId) === key
  )
  return inBase || inRuntime
}

/** Idempotent reapplication of the same accepted deltas yields the same effective topology. */
export function reapplyIsIdempotent(
  base: FacilitySectionGraph,
  deltas: readonly unknown[],
  expectedBaseSiteId: string
): boolean {
  const first = applyRuntimeTopologyDeltas(base, deltas, expectedBaseSiteId)
  if (!first.ok) return false
  const second = applyRuntimeTopologyDeltas(base, deltas, expectedBaseSiteId)
  if (!second.ok) return false
  return (
    JSON.stringify(first.effective.runtimeNodes) === JSON.stringify(second.effective.runtimeNodes) &&
    JSON.stringify(first.effective.runtimeEdges) === JSON.stringify(second.effective.runtimeEdges) &&
    JSON.stringify(first.effective.disabledEdgeKeys) ===
      JSON.stringify(second.effective.disabledEdgeKeys)
  )
}
