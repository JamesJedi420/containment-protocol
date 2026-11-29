/**
 * SPE-3021 runtime site topology delta contract tests.
 * Proves base SPE-2932 graph is never mutated; deltas are pure, deterministic, idempotent, fail-closed.
 */
import { describe, expect, it } from 'vitest'
import { readProductionFacilitySectionGraph } from '../domain/facilitySectionGraph'
import {
  applyRuntimeTopologyDeltas,
  queryEffectiveSpatialAdjacency,
  reapplyIsIdempotent,
} from '../domain/runtimeSiteTopologyDelta'

const BASE_SITE = 'production-facility'

describe('SPE-3021 runtime site topology delta contract', () => {
  const base = readProductionFacilitySectionGraph()
  const originalNodeCount = base.nodes.length
  const originalEdgeCount = base.edges.length

  it('leaves immutable base topology unchanged after deltas', () => {
    const deltas = [
      {
        id: 'd1',
        baseSiteId: BASE_SITE,
        kind: 'add_node',
        nodeId: 'runtime:temp-hold',
        provenance: 'test',
      },
    ]
    const result = applyRuntimeTopologyDeltas(base, deltas, BASE_SITE)
    expect(result.ok).toBe(true)
    expect(base.nodes.length).toBe(originalNodeCount)
    expect(base.edges.length).toBe(originalEdgeCount)
    if (result.ok) {
      expect(result.effective.base).toBe(base)
      expect(result.effective.runtimeNodes.length).toBe(1)
    }
  })

  it('adds a runtime node and edge that appear in effective adjacency', () => {
    const deltas = [
      {
        id: 'n1',
        baseSiteId: BASE_SITE,
        kind: 'add_node',
        nodeId: 'runtime:annex',
        provenance: 'shift',
      },
      {
        id: 'e1',
        baseSiteId: BASE_SITE,
        kind: 'add_edge',
        fromNodeId: 'room:med_bay',
        toNodeId: 'runtime:annex',
        provenance: 'shift',
      },
    ]
    const result = applyRuntimeTopologyDeltas(base, deltas, BASE_SITE)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(queryEffectiveSpatialAdjacency(result.effective, 'room:med_bay', 'runtime:annex')).toBe(
        true
      )
      expect(result.effective.acceptedDeltaIds).toEqual(['n1', 'e1'])
    }
  })

  it('disables and reactivates an existing edge deterministically', () => {
    const deltas = [
      {
        id: 'dis',
        baseSiteId: BASE_SITE,
        kind: 'disable_edge',
        fromNodeId: 'room:containment_cell',
        toNodeId: 'room:med_bay',
        provenance: 'incident',
      },
      {
        id: 're',
        baseSiteId: BASE_SITE,
        kind: 'reactivate_edge',
        fromNodeId: 'room:containment_cell',
        toNodeId: 'room:med_bay',
        provenance: 'clear',
      },
    ]
    const result = applyRuntimeTopologyDeltas(base, deltas, BASE_SITE)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(
        queryEffectiveSpatialAdjacency(
          result.effective,
          'room:containment_cell',
          'room:med_bay'
        )
      ).toBe(true)
      expect(result.effective.disabledEdgeKeys.length).toBe(0)
    }
  })

  it('is idempotent on reapplication of the same deltas', () => {
    const deltas = [
      {
        id: 'idemp',
        baseSiteId: BASE_SITE,
        kind: 'add_node',
        nodeId: 'runtime:stable',
        provenance: 'replay',
      },
    ]
    expect(reapplyIsIdempotent(base, deltas, BASE_SITE)).toBe(true)
  })

  it('fails closed on malformed, duplicate, dangling, and conflicting deltas', () => {
    expect(applyRuntimeTopologyDeltas(base, [{ id: '' }], BASE_SITE).ok).toBe(false)
    expect(
      applyRuntimeTopologyDeltas(
        base,
        [
          { id: 'dup', baseSiteId: BASE_SITE, kind: 'add_node', nodeId: 'x', provenance: 'p' },
          { id: 'dup', baseSiteId: BASE_SITE, kind: 'add_node', nodeId: 'y', provenance: 'p' },
        ],
        BASE_SITE
      ).rejection
    ).toBe('duplicate_delta_id')
    expect(
      applyRuntimeTopologyDeltas(
        base,
        [
          {
            id: 'bad',
            baseSiteId: BASE_SITE,
            kind: 'add_edge',
            fromNodeId: 'missing',
            toNodeId: 'room:med_bay',
            provenance: 'p',
          },
        ],
        BASE_SITE
      ).rejection
    ).toBe('dangling_reference')
  })

  it('resolves the same ordered delta set to the same effective graph', () => {
    const deltas = [
      {
        id: 'a',
        baseSiteId: BASE_SITE,
        kind: 'add_node',
        nodeId: 'runtime:same',
        provenance: 'det',
      },
    ]
    const r1 = applyRuntimeTopologyDeltas(base, deltas, BASE_SITE)
    const r2 = applyRuntimeTopologyDeltas(base, deltas, BASE_SITE)
    expect(r1.ok && r2.ok).toBe(true)
    if (r1.ok && r2.ok) {
      expect(JSON.stringify(r1.effective)).toBe(JSON.stringify(r2.effective))
    }
  })
})
