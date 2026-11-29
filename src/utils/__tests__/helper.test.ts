import { describe, it, expect } from 'vitest'
import {
  unescapeString,
  generateRandomString,
  getReferencedVariables,
  buildAdjList,
  buildReverseAdjList,
  getPredecessorsByNodeId,
} from '../helper'

describe('unescapeString', () => {
  it('restores escaped newline and tab', () => {
    expect(unescapeString('a\\nb\\tc')).toBe('a\nb\tc')
  })

  it('restores escaped quotes and backslash', () => {
    expect(unescapeString("\\'\\\"\\\\")).toBe("'\"\\")
  })
})

describe('generateRandomString', () => {
  it('returns a string of the requested length', () => {
    expect(generateRandomString(10)).toHaveLength(10)
  })
})

describe('getReferencedVariables', () => {
  it('groups upstream start inputs with isGroup flag and nodeId/varName values', () => {
    const nodes = [
      {
        id: 'start-1',
        type: 'start',
        data: { title: 'Start', inputs: [{ name: 'query' }, { name: 'location' }] },
      },
      { id: 'end-1', type: 'end', data: { title: 'End', outputs: [] } },
    ]
    const edges = [{ source: 'start-1', target: 'end-1' }]

    const groups = getReferencedVariables(nodes, edges, 'end-1')

    expect(groups).toHaveLength(1)
    expect(groups[0].isGroup).toBe(true)
    expect(groups[0].label).toBe('Start')
    expect(groups[0].options).toEqual([
      { label: 'query', value: 'start-1/query' },
      { label: 'location', value: 'start-1/location' },
    ])
  })

  it('uses outputs for non-start upstream nodes', () => {
    const nodes = [
      { id: 'start-1', type: 'start', data: { title: 'Start', inputs: [{ name: 'query' }] } },
      { id: 'llm-1', type: 'llm', data: { title: 'LLM', outputs: [{ name: 'output' }] } },
      { id: 'end-1', type: 'end', data: { title: 'End', outputs: [] } },
    ]
    const edges = [
      { source: 'start-1', target: 'llm-1' },
      { source: 'llm-1', target: 'end-1' },
    ]

    const groups = getReferencedVariables(nodes, edges, 'end-1')

    expect(groups.map((g) => g.label)).toEqual(['Start', 'LLM'])
    expect(groups[1].options).toEqual([{ label: 'output', value: 'llm-1/output' }])
  })

  it('only includes nodes reachable by walking edges backwards', () => {
    const nodes = [
      { id: 'start-1', type: 'start', data: { title: 'Start', inputs: [{ name: 'query' }] } },
      { id: 'other-1', type: 'start', data: { title: 'Other', inputs: [{ name: 'x' }] } },
      { id: 'end-1', type: 'end', data: { title: 'End', outputs: [] } },
    ]
    const edges = [{ source: 'start-1', target: 'end-1' }]

    const groups = getReferencedVariables(nodes, edges, 'end-1')

    expect(groups).toHaveLength(1)
    expect(groups[0].label).toBe('Start')
  })
})

describe('graph traversal helpers', () => {
  it('builds adjacency lists and walks predecessors', () => {
    const edges = [
      { source: 'a', target: 'b' },
      { source: 'b', target: 'c' },
    ]

    const adj = buildAdjList(edges as never)
    expect(adj.get('a')).toEqual(['b'])
    expect(adj.get('b')).toEqual(['c'])

    const reverse = buildReverseAdjList(edges as never)
    expect(reverse.get('b')).toEqual(['a'])
    expect(reverse.get('c')).toEqual(['b'])

    const predecessors = getPredecessorsByNodeId(reverse, 'c').sort()
    expect(predecessors).toEqual(['a', 'b'])
  })
})
