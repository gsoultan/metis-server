import { Box, Text } from '@mantine/core';
import { useViewport, type Node, type NodeProps } from '@xyflow/react';
import { Bot, Plug, User, Users } from 'lucide-react';

import { LANE_HEADER, WHO_LANE, type LaneKind } from '../../domain/swimlanes';

const ICONS: Record<LaneKind, typeof User> = {
  starter: User,
  people: Users,
  systems: Plug,
  automatic: Bot,
};

const shade = (shaded: unknown) =>
  shaded ? 'light-dark(var(--mantine-color-gray-0), var(--mantine-color-dark-6))' : 'var(--mantine-color-body)';

/**
 * One band of the "Who does what" view, drawn behind the steps and never
 * selected, so a click anywhere in it still reaches the step or the canvas.
 * Who the band is for is written in LaneLabels, which stays on screen.
 */
export function WhoLaneNode({ data }: NodeProps) {
  return (
    <Box
      style={{
        width: '100%',
        height: '100%',
        borderTop: '1px solid var(--mantine-color-default-border)',
        borderBottom: '1px solid var(--mantine-color-default-border)',
        background: shade(data.shaded),
        pointerEvents: 'none',
      }}
    />
  );
}

/**
 * Who each lane is for, pinned to the left edge of the canvas.
 *
 * A process can run for many columns, and somebody panning along it should
 * still see whose lane a step is in. So the names move up and down with the
 * lanes and grow with the zoom, but never scroll off to the left.
 */
export function LaneLabels({ bands }: { bands: Node[] }) {
  const { y, zoom } = useViewport();
  return (
    <Box style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: LANE_HEADER, pointerEvents: 'none', zIndex: 4 }}>
      {bands
        .filter((band) => band.type === WHO_LANE)
        .map((band) => {
          const kind = (band.data.kind as LaneKind | undefined) ?? 'people';
          const Icon = ICONS[kind];
          return (
            <Box
              key={band.id}
              role="note"
              aria-label={`Lane: ${String(band.data.label)}`}
              style={{
                position: 'absolute',
                left: 0,
                width: LANE_HEADER,
                top: y + band.position.y * zoom,
                height: (band.height ?? 0) * zoom,
                padding: '12px 14px',
                overflow: 'hidden',
                borderTop: '1px solid var(--mantine-color-default-border)',
                borderRight: '1px solid var(--mantine-color-default-border)',
                background: 'light-dark(var(--mantine-color-gray-1), var(--mantine-color-dark-5))',
                display: 'flex',
                flexDirection: 'column',
                gap: 2,
              }}
            >
              <Icon size={16} aria-hidden color="var(--mantine-color-indigo-6)" />
              <Text size="sm" fw={700} lh={1.25}>
                {String(band.data.label)}
              </Text>
              <Text size="xs" c="dimmed" lh={1.3}>
                {String(band.data.hint ?? '')}
              </Text>
            </Box>
          );
        })}
    </Box>
  );
}
