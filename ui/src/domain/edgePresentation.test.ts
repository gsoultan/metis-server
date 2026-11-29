import { describe, expect, it } from 'bun:test';
import type { Edge, Node } from '@xyflow/react';

import type { BPMNEdgeData, BPMNNodeData } from '../types/bpmn';
import { edgeCaptionText, edgeKind, presentEdges } from './edgePresentation';

const gateway = { id: 'gw', type: 'exclusiveGateway', position: { x: 0, y: 0 }, data: { label: 'Approved?', defaultFlow: 'f3' } } as Node<BPMNNodeData>;
const task = { id: 't', type: 'userTask', position: { x: 0, y: 0 }, data: { label: 'Approve' } } as Node<BPMNNodeData>;
const edge = (id: string, source: string, condition?: string): Edge<BPMNEdgeData> =>
  ({ id, source, target: 'x', animated: true, data: { condition } });

describe('how a path is drawn', () => {
  it('is by what decides it', () => {
    const nodes = [gateway, task];
    expect(edgeKind(edge('f1', 't'), nodes)).toBe('always');
    expect(edgeKind(edge('f2', 'gw', 'approval = "approve"'), nodes)).toBe('conditional');
    expect(edgeKind(edge('f3', 'gw'), nodes)).toBe('default');
  });

  it('treats the fallback as the fallback even with a condition left on it', () => {
    expect(edgeKind(edge('f3', 'gw', 'approval = "revise"'), [gateway])).toBe('default');
  });

  it('gives every path an arrowhead and stops it moving', () => {
    const [drawn] = presentEdges([edge('f1', 't')], [task]);
    expect(drawn.type).toBe('flow');
    expect(drawn.animated).toBe(false);
    expect(drawn.markerEnd).toBeDefined();
    expect(drawn.data?.kind).toBe('always');
  });

  it('keeps what the edge already carried', () => {
    const [drawn] = presentEdges([edge('f2', 'gw', 'amount > 100')], [gateway]);
    expect(drawn.data?.condition).toBe('amount > 100');
  });
});

describe('paths that leave the same step', () => {
  it('are placed in the order of their targets, top first', () => {
    const at = (id: string, y: number) => ({ id, type: 'userTask', position: { x: 300, y }, data: { label: id } }) as Node<BPMNNodeData>;
    const out = (id: string, target: string): Edge<BPMNEdgeData> => ({ id, source: 'gw', target, data: { condition: 'a = 1' } });
    const drawn = presentEdges([out('low', 'c'), out('high', 'a'), out('mid', 'b')], [gateway, at('a', 0), at('b', 100), at('c', 200)]);
    const place = Object.fromEntries(drawn.map((edge) => [edge.id, [edge.data?.exitIndex, edge.data?.exitCount]]));
    expect(place).toEqual({ high: [0, 3], mid: [1, 3], low: [2, 3] });
  });
});

describe('the caption on a path', () => {
  it('drops the quotes of a simple comparison', () => {
    expect(edgeCaptionText('conditional', 'approval = "approve"')).toBe('approval = approve');
    expect(edgeCaptionText('conditional', '= approval == "approve"')).toBe('approval = approve');
  });

  it('leaves anything richer as written', () => {
    expect(edgeCaptionText('conditional', 'amount > 100 and role = "staff"')).toBe('amount > 100 and role = "staff"');
  });

  it('says otherwise on the fallback', () => {
    expect(edgeCaptionText('default', '')).toBe('otherwise');
  });

  it('is empty for a path with no condition', () => {
    expect(edgeCaptionText('always', undefined)).toBe('');
  });
});
