import { describe, expect, it } from 'bun:test';
import type { Edge, Node } from '@xyflow/react';

import { approvalByGradeProcess } from './examples/approvalByGrade';
import { approvalProcess } from './examples/purchaseApproval';
import { laneOfStep, nodesInLanes, placeInLanes, WHO_LANE } from './swimlanes';
import type { CreateDefinitionPayload } from '../services/types';

/** An example process as the canvas holds it. */
function canvasOf(process: CreateDefinitionPayload): { nodes: Node[]; edges: Edge[] } {
  const nodes: Node[] = process.nodes.map((node) => ({
    id: node.id,
    type: node.type,
    position: { x: node.x, y: node.y },
    data: {
      ...node.properties,
      assignee: node.assignee,
      candidateGroups: node.candidate_groups,
      candidateUsers: node.candidate_users,
      collection: node.collection,
      elementVariable: node.element_variable,
    },
  }));
  const edges: Edge[] = process.flows.map((flow) => ({ id: flow.id, source: flow.source_ref, target: flow.target_ref }));
  return { nodes, edges };
}

function step(id: string, type: string, data: Record<string, unknown> = {}): Node {
  return { id, type, position: { x: 0, y: 0 }, data };
}

describe('which lane a step is in', () => {
  it('puts a start, and a task given back to whoever started it, with who started it', () => {
    expect(laneOfStep(step('s', 'startEvent'))?.id).toBe('starter');
    expect(laneOfStep(step('t', 'userTask', { assignee: '${initiator}' }))?.id).toBe('starter');
    expect(laneOfStep(step('t', 'userTask', { assignee: '${askedBy}' }), new Set(['askedBy']))?.id).toBe('starter');
  });

  it('puts a start from a message or a signal with other systems', () => {
    expect(laneOfStep(step('s', 'startEvent', { messageName: 'order-placed' }))?.id).toBe('systems');
    expect(laneOfStep(step('s', 'startEvent', { signalName: 'go' }))?.id).toBe('systems');
  });

  it('gives teams a lane of their own, the same however they are listed', () => {
    const a = laneOfStep(step('a', 'userTask', { candidateGroups: ['unit-heads', 'finance'] }));
    const b = laneOfStep(step('b', 'userTask', { candidateGroups: ['finance', 'unit-heads'] }));
    expect(a?.id).toBe(b?.id);
    expect(a?.label).toBe('Finance or Unit heads');
  });

  it('calls a repeat over a list of teams what it is', () => {
    const lane = laneOfStep(
      step('a', 'userTask', { candidateGroups: ['${approverGroup}'], collection: 'approverGroups', elementVariable: 'approverGroup' }),
    );
    expect(lane?.label).toBe('Each team in approverGroups');
  });

  it('says so when a task names nobody, rather than hiding it', () => {
    expect(laneOfStep(step('a', 'userTask'))?.label).toBe('Nobody named yet');
  });

  it('puts calls with other systems and decisions with Metis', () => {
    expect(laneOfStep(step('a', 'serviceTask'))?.id).toBe('systems');
    expect(laneOfStep(step('a', 'businessRuleTask'))?.id).toBe('automatic');
  });

  it('leaves a diamond or a finish to follow the step before it', () => {
    expect(laneOfStep(step('g', 'exclusiveGateway'))).toBeNull();
    expect(laneOfStep(step('e', 'endEvent'))).toBeNull();
  });
});

describe('laying a process out in lanes', () => {
  it('draws the purchase approval with one lane per party, who started it first', () => {
    const { nodes, edges } = canvasOf(approvalProcess);
    const { lanes, laneOf } = placeInLanes(nodes, edges);
    expect(lanes.map((lane) => lane.label)).toEqual([
      'Who started it',
      'Metis, automatically',
      'Operating managers',
      'Unit heads',
    ]);
    expect(laneOf.get('revise')).toBe('starter');
    expect(laneOf.get('who-first')).toBe('automatic');
    expect(laneOf.get('om-decided')).toBe(laneOf.get('om-approves'));
  });

  it('draws the approval by grade with the repeating team lane', () => {
    const { nodes, edges } = canvasOf(approvalByGradeProcess);
    const { lanes } = placeInLanes(nodes, edges);
    expect(lanes.map((lane) => lane.label)).toContain('Each team in approverGroups');
  });

  it('reads forwards: every step that is not a loop back is right of the one before it', () => {
    const { nodes, edges } = canvasOf(approvalProcess);
    const { positions } = placeInLanes(nodes, edges);
    const x = (id: string) => positions.get(id)?.x ?? Number.NaN;
    expect(x('decide-route')).toBeGreaterThan(x('start'));
    expect(x('om-approves')).toBeGreaterThan(x('who-first'));
    expect(x('uh-approves')).toBeGreaterThan(x('om-approves'));
  });

  it('keeps every step inside its own lane, and lanes do not overlap', () => {
    const { nodes, edges } = canvasOf(approvalByGradeProcess);
    const { lanes, positions, laneOf } = placeInLanes(nodes, edges);
    for (let i = 1; i < lanes.length; i++) expect(lanes[i].top).toBe(lanes[i - 1].top + lanes[i - 1].height);
    for (const [id, at] of positions) {
      const lane = lanes.find((l) => l.id === laneOf.get(id));
      expect(lane).toBeDefined();
      expect(at.y).toBeGreaterThanOrEqual(lane!.top);
      expect(at.y).toBeLessThan(lane!.top + lane!.height);
    }
  });

  it('adds lane bands behind the steps and moves nothing it was not given', () => {
    const { nodes, edges } = canvasOf(approvalProcess);
    const drawn = nodesInLanes(nodes, edges);
    const bands = drawn.filter((node) => node.type === WHO_LANE);
    expect(bands).toHaveLength(4);
    expect(bands.every((band) => band.zIndex === -1 && band.selectable === false)).toBe(true);
    expect(drawn.filter((node) => node.type !== WHO_LANE).map((n) => n.id).sort()).toEqual(nodes.map((n) => n.id).sort());
    // The model the view was made from is left as it was.
    expect(nodes[0].position).toEqual({ x: approvalProcess.nodes[0].x, y: approvalProcess.nodes[0].y });
  });

  it('leaves hand-drawn pools and lanes out, since the view draws its own', () => {
    const drawn = nodesInLanes([step('s', 'startEvent'), step('p', 'pool'), step('l', 'lane')], []);
    expect(drawn.map((node) => node.id)).toEqual([`${WHO_LANE}:starter`, 's']);
  });
});
