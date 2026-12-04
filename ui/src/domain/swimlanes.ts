/**
 * The "Who does what" view: the same process, drawn in one lane for each
 * party that does part of it.
 *
 * Nothing here is drawn by hand or saved. Each step's lane is read from the
 * step's own settings — who it is given or offered to, or that it runs by
 * itself — so the lanes cannot drift from what the engine will do, and
 * changing "Who does this" on a step moves it to its new lane at once.
 *
 *   A start step, and a task given to whoever started the process → "Who started it"
 *   A task given to one person                                    → that person
 *   A task offered to teams                                       → those teams
 *   A task offered to each team in a list, one after another      → "Each team in <list>"
 *   A call to another system, a message or a signal               → "Other systems"
 *   A decision, a calculation, a timer, another process           → "Metis, automatically"
 *
 * A diamond, a finish and anything else that is not done by anybody sits in
 * the lane of the step before it, so a path reads along its lane.
 */
import type { Edge, Node } from '@xyflow/react';

import { asText, asTextList } from '../types/bpmn';
import { readStartInputs, START_FORM } from './startInputs';
import { humanizeIdentifier } from './wording';

export type LaneKind = 'starter' | 'people' | 'systems' | 'automatic';

export interface Lane {
  id: string;
  label: string;
  /** Why a step is in this lane, in a few words. */
  hint: string;
  kind: LaneKind;
}

export const STARTER_LANE: Lane = {
  id: 'starter',
  label: 'Who started it',
  hint: 'starts it, and gets what is sent back',
  kind: 'starter',
};
export const SYSTEMS_LANE: Lane = {
  id: 'systems',
  label: 'Other systems',
  hint: 'calls, messages and signals',
  kind: 'systems',
};
export const AUTOMATIC_LANE: Lane = {
  id: 'automatic',
  label: 'Metis, automatically',
  hint: 'decisions, calculations and waits',
  kind: 'automatic',
};

/** Kinds that someone or something does, and so have a lane of their own. */
const PEOPLE_KINDS = new Set(['userTask', 'manualTask']);
const SYSTEM_KINDS = new Set(['serviceTask', 'sendTask', 'receiveTask', 'messageEvent', 'signalEvent']);
const AUTOMATIC_KINDS = new Set(['businessRuleTask', 'scriptTask', 'callActivity', 'subProcess', 'timerEvent']);
/** Hand-drawn pools and lanes are notes on the diagram, not steps. */
const DRAWN_ONLY = new Set(['pool', 'lane']);

type AnyNode = Node;

/** `${name}` → name, or null when the value is not one whole expression. */
function expressionName(value: string): string | null {
  const match = /^\$\{\s*([A-Za-z_][\w.]*)\s*\}$/.exec(value.trim());
  return match ? match[1] : null;
}

/** The names a start step asks for, which is what a task can be given back to. */
function startFieldNames(nodes: readonly AnyNode[]): Set<string> {
  const names = new Set<string>();
  for (const node of nodes) {
    if (node.type !== 'startEvent') continue;
    for (const field of readStartInputs(node.data?.[START_FORM]).fields) {
      if (typeof field.id === 'string') names.add(field.id);
    }
  }
  return names;
}

/** Variables that by convention name whoever started a process. */
const STARTER_NAMES = new Set(['initiator', 'starter', 'startedBy', 'submittedBy', 'requester', 'requestedBy']);

function teamWords(names: string[]): string {
  const words = names.map((name) => humanizeIdentifier(name));
  if (words.length <= 2) return words.join(' or ');
  return `${words.slice(0, -1).join(', ')} or ${words[words.length - 1]}`;
}

/**
 * The lane a step is done in, or null for a step nobody does (a diamond, a
 * finish), which then follows the step before it.
 */
export function laneOfStep(node: AnyNode, starterFields: ReadonlySet<string> = new Set()): Lane | null {
  const kind = node.type ?? '';
  const data = node.data ?? {};

  if (kind === 'startEvent') {
    return asText(data.messageName).trim() !== '' || asText(data.signalName).trim() !== '' ? SYSTEMS_LANE : STARTER_LANE;
  }
  if (PEOPLE_KINDS.has(kind)) return laneOfPersonStep(data, starterFields);
  if (SYSTEM_KINDS.has(kind)) return SYSTEMS_LANE;
  if (AUTOMATIC_KINDS.has(kind)) return AUTOMATIC_LANE;
  if (kind === 'intermediateCatchEvent' || kind === 'intermediateThrowEvent') {
    if (asText(data.messageName).trim() !== '' || asText(data.signalName).trim() !== '') return SYSTEMS_LANE;
    if (asText(data.duration).trim() !== '' || asText(data.eventType) === 'timer') return AUTOMATIC_LANE;
  }
  return null;
}

function laneOfPersonStep(data: Record<string, unknown>, starterFields: ReadonlySet<string>): Lane {
  const assignee = asText(data.assignee).trim();
  if (assignee !== '') {
    const variable = expressionName(assignee);
    if (variable !== null && (STARTER_NAMES.has(variable) || starterFields.has(variable))) return STARTER_LANE;
    if (variable !== null) {
      return { id: `person:${variable}`, label: `The person in ${variable}`, hint: 'given to one person', kind: 'people' };
    }
    return { id: `person:${assignee}`, label: humanizeIdentifier(assignee), hint: 'given to this person', kind: 'people' };
  }

  const groups = asTextList(data.candidateGroups).filter((group) => group.trim() !== '');
  const users = asTextList(data.candidateUsers).filter((user) => user.trim() !== '');
  const collection = asText(data.collection).trim();
  const element = asText(data.elementVariable).trim();

  if (groups.length === 1 && collection !== '' && expressionName(groups[0]) === element) {
    return {
      id: `each:${collection}`,
      label: `Each team in ${collection}`,
      hint: 'one team after another',
      kind: 'people',
    };
  }
  if (groups.length > 0) {
    const sorted = [...groups].sort();
    return { id: `teams:${sorted.join('|')}`, label: teamWords(sorted), hint: 'offered to the team', kind: 'people' };
  }
  if (users.length > 0) {
    const sorted = [...users].sort();
    return { id: `users:${sorted.join('|')}`, label: teamWords(sorted), hint: 'offered to these people', kind: 'people' };
  }
  return { id: 'anyone', label: 'Nobody named yet', hint: 'say who does it in the step', kind: 'people' };
}

export interface LanePlacement {
  lanes: Array<Lane & { top: number; height: number }>;
  /** Where each step goes, by id. Steps inside a sub-process keep their place. */
  positions: Map<string, { x: number; y: number }>;
  /** The lane each step was put in, by id. */
  laneOf: Map<string, string>;
  width: number;
}

export const LANE_HEADER = 160;
/** Room between columns for the captions on the paths. */
const GAP = 150;
const ROW = 104;
const PAD_Y = 22;
const LEFT = LANE_HEADER + 70;

function sizeOf(node: AnyNode): { width: number; height: number } {
  const width = node.measured?.width ?? node.width ?? (node.type?.endsWith('Gateway') ? 50 : node.type?.includes('Event') ? 40 : 170);
  const height = node.measured?.height ?? node.height ?? (node.type?.endsWith('Gateway') ? 50 : node.type?.includes('Event') ? 40 : 64);
  return { width, height };
}

/**
 * Sorts steps into lanes and lays them out left to right in the order they
 * run: a step's column is one past the furthest step that leads to it, so a
 * path always reads forwards. A path back (a resubmit loop) does not push its
 * target on.
 */
export function placeInLanes(nodes: readonly AnyNode[], edges: readonly Edge[]): LanePlacement {
  const steps = nodes.filter((node) => !node.parentId && !DRAWN_ONLY.has(node.type ?? '') && node.type !== 'boundaryEvent');
  const ids = new Set(steps.map((node) => node.id));
  const flows = edges.filter((edge) => ids.has(edge.source) && ids.has(edge.target));
  const outgoing = new Map<string, string[]>();
  const incoming = new Map<string, string[]>();
  for (const flow of flows) {
    outgoing.set(flow.source, [...(outgoing.get(flow.source) ?? []), flow.target]);
    incoming.set(flow.target, [...(incoming.get(flow.target) ?? []), flow.source]);
  }

  // Run order: from each start (or anything nothing leads to), depth first,
  // marking the paths that lead back to a step already on the way.
  const starts = steps.filter((node) => node.type === 'startEvent' || (incoming.get(node.id) ?? []).length === 0);
  const order: string[] = [];
  const backEdges = new Set<string>();
  const state = new Map<string, 'open' | 'done'>();
  const visit = (id: string) => {
    state.set(id, 'open');
    for (const next of outgoing.get(id) ?? []) {
      const seen = state.get(next);
      if (seen === 'open') backEdges.add(`${id}>${next}`);
      else if (seen === undefined) visit(next);
    }
    state.set(id, 'done');
    order.push(id);
  };
  for (const start of starts) if (!state.has(start.id)) visit(start.id);
  for (const node of steps) if (!state.has(node.id)) visit(node.id);
  order.reverse();

  const column = new Map<string, number>();
  for (const id of order) {
    const before = (incoming.get(id) ?? []).filter((source) => !backEdges.has(`${source}>${id}`));
    column.set(id, before.length === 0 ? 0 : Math.max(...before.map((source) => (column.get(source) ?? 0) + 1)));
  }

  // Lanes, in the order steps first appear; who started it on top, other
  // systems at the bottom.
  const starterFields = startFieldNames(nodes);
  const laneById = new Map<string, Lane>();
  const laneOf = new Map<string, string>();
  for (const id of order) {
    const node = steps.find((step) => step.id === id);
    if (node === undefined) continue;
    let lane = laneOfStep(node, starterFields);
    if (lane === null) {
      const from = (incoming.get(id) ?? []).find((source) => laneOf.has(source));
      lane = from !== undefined ? (laneById.get(laneOf.get(from) ?? '') ?? AUTOMATIC_LANE) : AUTOMATIC_LANE;
    }
    laneById.set(lane.id, lane);
    laneOf.set(id, lane.id);
  }
  const rank = (lane: Lane) => (lane.kind === 'starter' ? 0 : lane.kind === 'systems' ? 2 : 1);
  const lanes = [...laneById.values()].sort((a, b) => rank(a) - rank(b));

  // Each column is as wide as its widest step plus room for the captions on
  // the paths between, so a column of diamonds does not take a task's width.
  const nodeById = new Map(steps.map((node) => [node.id, node]));
  const columns = Math.max(0, ...column.values()) + 1;
  const columnWidth = Array.from({ length: columns }, () => 0);
  for (const [id, col] of column) columnWidth[col] = Math.max(columnWidth[col], sizeOf(nodeById.get(id)!).width);
  const columnLeft: number[] = [];
  let left = LEFT;
  for (let col = 0; col < columns; col++) {
    columnLeft.push(left);
    left += columnWidth[col] + GAP;
  }

  // Within a lane, steps in the same column stack.
  const positions = new Map<string, { x: number; y: number }>();
  const placed: LanePlacement['lanes'] = [];
  let top = 0;
  for (const lane of lanes) {
    const members = order.filter((id) => laneOf.get(id) === lane.id);
    const stacked = new Map<number, number>();
    for (const id of members) {
      const col = column.get(id) ?? 0;
      const row = stacked.get(col) ?? 0;
      stacked.set(col, row + 1);
      const { width, height } = sizeOf(nodeById.get(id)!);
      const centreX = columnLeft[col] + columnWidth[col] / 2;
      const centreY = top + PAD_Y + row * ROW + ROW / 2;
      positions.set(id, { x: centreX - width / 2, y: centreY - height / 2 });
    }
    const rows = Math.max(1, ...stacked.values());
    const height = PAD_Y * 2 + rows * ROW;
    placed.push({ ...lane, top, height });
    top += height;
  }
  const widest = left;

  // A step on a step's edge (a timer on a task) keeps its place on that step.
  for (const node of nodes) {
    if (node.type !== 'boundaryEvent') continue;
    const host = asText(node.data?.attachedToRef);
    const hostNode = nodes.find((candidate) => candidate.id === host);
    const hostAt = positions.get(host);
    if (hostNode === undefined || hostAt === undefined) continue;
    positions.set(node.id, {
      x: hostAt.x + (node.position.x - hostNode.position.x),
      y: hostAt.y + (node.position.y - hostNode.position.y),
    });
    laneOf.set(node.id, laneOf.get(host) ?? AUTOMATIC_LANE.id);
  }

  return { lanes: placed, positions, laneOf, width: Math.max(widest, 900) };
}

/** The node type the lane bands are drawn with. */
export const WHO_LANE = 'whoLane';

/**
 * The canvas for the lanes view: lane bands behind, and every step moved into
 * its lane. Steps keep their data and their ids, so selecting one opens its
 * settings as usual; nothing here is written back to the model.
 */
export function nodesInLanes<N extends Node>(nodes: readonly N[], edges: readonly Edge[]): N[] {
  const placement = placeInLanes(nodes, edges);
  const bands = placement.lanes.map((lane, index) => ({
    id: `${WHO_LANE}:${lane.id}`,
    type: WHO_LANE,
    position: { x: 0, y: lane.top },
    data: { label: lane.label, hint: lane.hint, kind: lane.kind, shaded: index % 2 === 1 },
    style: { width: placement.width, height: lane.height },
    width: placement.width,
    height: lane.height,
    draggable: false,
    selectable: false,
    connectable: false,
    focusable: false,
    deletable: false,
    zIndex: -1,
  })) as unknown as N[];
  const moved = nodes
    .filter((node) => !DRAWN_ONLY.has(node.type ?? ''))
    .map((node) => {
      const at = placement.positions.get(node.id);
      return at === undefined ? node : { ...node, position: at, draggable: false };
    });
  return [...bands, ...moved];
}
