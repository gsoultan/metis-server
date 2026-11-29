import { BaseEdge, EdgeLabelRenderer, Position, getSmoothStepPath, type Edge, type EdgeProps } from '@xyflow/react';

import { edgeCaptionText, edgeColor, type EdgeKind } from '../../domain/edgePresentation';
import type { BPMNEdgeData } from '../../types/bpmn';
import classes from './FlowEdge.module.css';

/** How far along the first stretch of a path its caption sits. */
const CAPTION_OFFSET = 14;
/** How far apart the captions of paths leaving the same step stand. */
const CAPTION_SPACING = 24;

/**
 * A path between two steps: a line routed at right angles that ends in an
 * arrowhead, captioned where it leaves its source.
 *
 * The caption sits at the source end, not the middle. Several paths leave one
 * gateway, and a caption half-way along each put them where the lines cross,
 * so none could be told from its neighbour. Beside the gateway each one reads
 * as the name of that exit.
 */
export function FlowEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerEnd,
  style,
  data,
  label,
  selected,
}: EdgeProps<Edge<BPMNEdgeData>>) {
  const kind: EdgeKind = data?.kind === 'conditional' || data?.kind === 'default' ? data.kind : 'always';
  const [path] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    borderRadius: 10,
  });

  // A template captions an arrow before it has a condition; that caption is kept.
  const caption = edgeCaptionText(kind, data?.condition) || (typeof label === 'string' ? label : '');
  const place = typeof data?.exitIndex === 'number' && typeof data.exitCount === 'number'
    ? data.exitIndex - (data.exitCount - 1) / 2
    : 0;
  const at = captionPoint(sourceX, sourceY, sourcePosition, place * CAPTION_SPACING);

  // Its near edge is what stays put, so a long caption grows away from the
  // step it leaves and never over it.
  const anchor = sourcePosition === Position.Left ? '-100%' : sourcePosition === Position.Right ? '0' : '-50%';

  return (
    <>
      {/* The caption is drawn in a layer of its own, outside this edge's
          group, so the group names what decides the path as well. */}
      {caption !== '' && <title>{caption}</title>}
      <BaseEdge
        id={id}
        path={path}
        markerEnd={markerEnd}
        style={{
          ...style,
          // A run colours the path it took and leaves the rest undefined,
          // which must not blank the colour the path has by its kind.
          stroke: style?.stroke ?? edgeColor(kind),
          strokeWidth: style?.strokeWidth ?? (selected === true ? 2.6 : 1.8),
          strokeDasharray: kind === 'default' ? '6 4' : undefined,
        }}
      />
      {caption !== '' && (
        <EdgeLabelRenderer>
          <div
            className={`${classes.caption} nodrag nopan`}
            data-kind={kind}
            data-selected={selected === true}
            title={typeof data?.condition === 'string' ? data.condition : caption}
            style={{ transform: `translate(${anchor}, -50%) translate(${at.x}px, ${at.y}px)` }}
          >
            {caption}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

/**
 * A point a short way out of the source, on the side the path leaves by, moved
 * across that side by `spread` so the captions of sibling paths do not stack.
 */
function captionPoint(x: number, y: number, side: Position, spread: number): { x: number; y: number } {
  switch (side) {
    case Position.Left:
      return { x: x - CAPTION_OFFSET, y: y + spread };
    case Position.Top:
      return { x: x + spread * 3, y: y - CAPTION_OFFSET * 2 };
    case Position.Bottom:
      return { x: x + spread * 3, y: y + CAPTION_OFFSET * 2 };
    default:
      return { x: x + CAPTION_OFFSET, y: y + spread };
  }
}
