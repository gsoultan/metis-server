import { MarkerType, type Edge, type Node } from '@xyflow/react';

import type { BPMNEdgeData, BPMNNodeData } from '../types/bpmn';

/** What decides whether a path is taken, which is what its line shows. */
export type EdgeKind = 'always' | 'conditional' | 'default';

/** The edge type the designer's canvas registers. */
export const FLOW_EDGE = 'flow';

const KIND_COLOR: Record<EdgeKind, string> = {
  always: 'var(--mantine-color-gray-6)',
  conditional: 'var(--mantine-color-indigo-6)',
  default: 'var(--mantine-color-gray-5)',
};

/** The stroke a path of this kind is drawn with. */
export function edgeColor(kind: EdgeKind): string {
  return KIND_COLOR[kind];
}

/**
 * Which kind a path is: the one its gateway falls back to, one taken when its
 * condition holds, or one that is always taken.
 *
 * The fallback wins over a condition. A gateway takes its default only when
 * nothing else matched, so a condition left on that path is never read.
 */
export function edgeKind(edge: Edge<BPMNEdgeData>, nodes: Node<BPMNNodeData>[]): EdgeKind {
  const source = nodes.find((node) => node.id === edge.source);
  if (source?.data.defaultFlow === edge.id) return 'default';
  const condition = edge.data?.condition;
  return typeof condition === 'string' && condition.trim() !== '' ? 'conditional' : 'always';
}

/**
 * The designer's edges as the canvas draws them.
 *
 * Every arrow used to be the same grey, moving, dashed curve with no head, so
 * a diagram did not say which way a path ran, which paths depended on a
 * condition, or which one a gateway fell back to. Each is now a routed line
 * that ends in an arrowhead and is drawn by what decides it. Nothing is
 * animated here: movement is kept for a run, where it marks the path taken.
 */
export function presentEdges(
  edges: Edge<BPMNEdgeData>[],
  nodes: Node<BPMNNodeData>[],
): Edge<BPMNEdgeData>[] {
  const exits = exitOrder(edges, nodes);
  return edges.map((edge) => {
    const kind = edgeKind(edge, nodes);
    return {
      ...edge,
      type: FLOW_EDGE,
      animated: false,
      markerEnd: { type: MarkerType.ArrowClosed, width: 18, height: 18, color: edgeColor(kind) },
      data: { ...edge.data, kind, ...exits.get(edge.id) },
    };
  });
}

/** Where a path sits among the paths leaving the same step, top to bottom. */
export interface ExitPlace {
  exitIndex: number;
  exitCount: number;
}

/**
 * Each path's place among those leaving its source, ordered by where their
 * targets are, top first.
 *
 * Every path out of a step leaves from the same point, so captions placed
 * there by each path alone land on top of one another. With its place known a
 * caption can stand above, on or below that point, on the side its path goes.
 */
function exitOrder(edges: Edge<BPMNEdgeData>[], nodes: Node<BPMNNodeData>[]): Map<string, ExitPlace> {
  const position = new Map(nodes.map((node) => [node.id, node.position]));
  const bySource = new Map<string, Edge<BPMNEdgeData>[]>();
  for (const edge of edges) {
    bySource.set(edge.source, [...(bySource.get(edge.source) ?? []), edge]);
  }
  const places = new Map<string, ExitPlace>();
  for (const siblings of bySource.values()) {
    const ordered = [...siblings].sort((a, b) => {
      const pa = position.get(a.target);
      const pb = position.get(b.target);
      return (pa?.y ?? 0) - (pb?.y ?? 0) || (pa?.x ?? 0) - (pb?.x ?? 0);
    });
    ordered.forEach((edge, exitIndex) => places.set(edge.id, { exitIndex, exitCount: ordered.length }));
  }
  return places;
}

/**
 * A condition as the canvas captions it: "approval = approve" for
 * `approval = "approve"`, and "otherwise" for the fallback.
 *
 * The quotes are the expression language's, not the author's, and on a pill
 * the width of a step they are most of what crowds the diagram.
 */
export function edgeCaptionText(kind: EdgeKind, condition: unknown): string {
  if (kind === 'default') return 'otherwise';
  if (typeof condition !== 'string') return '';
  const text = condition.trim().replace(/^=\s*/, '');
  const simple = /^([A-Za-z_][\w.]*)\s*(==|=|!=|>=|<=|>|<)\s*"([^"]*)"$/.exec(text);
  if (!simple) return text;
  return `${simple[1]} ${simple[2] === '==' ? '=' : simple[2]} ${simple[3]}`;
}
