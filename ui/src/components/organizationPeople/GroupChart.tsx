import { Badge, Group, Paper, Stack, Text, UnstyledButton } from '@mantine/core';

import { kindColour, membersBelow, personName, type GroupNode, type OrganizationGroup } from '../../domain/organizationPeople';
import classes from './GroupChart.module.css';

/**
 * The organization's groups as a chart: each group under the one it sits in,
 * with its head and how many people it holds, counting the groups inside it.
 */
export function GroupChart({ tree, onOpen }: { tree: GroupNode[]; onOpen: (group: OrganizationGroup) => void }) {
  return (
    <div className={classes.chart}>
      <ul className={classes.level} aria-label="Org chart">
        {tree.map((node) => (
          <ChartNode key={node.group.id} node={node} onOpen={onOpen} />
        ))}
      </ul>
    </div>
  );
}

function ChartNode({ node, onOpen }: { node: GroupNode; onOpen: (group: OrganizationGroup) => void }) {
  const { group } = node;
  const heads = group.heads ?? [];
  const total = membersBelow(node);
  return (
    <li className={classes.node}>
      <UnstyledButton onClick={() => onOpen(group)} aria-label={`Open ${group.name}`}>
        <Paper withBorder radius="md" p="sm" className={classes.box}>
          <Stack gap={4}>
            <Group gap={6} justify="space-between" wrap="nowrap">
              {group.kind ? <Badge size="xs" variant="light" color={kindColour(group.kind)}>{group.kind}</Badge> : <span />}
              <Text size="xs" c="dimmed">{total === 1 ? '1 person' : `${total} people`}</Text>
            </Group>
            <Text size="sm" fw={600} lineClamp={2}>{group.name}</Text>
            <Text size="xs" c={heads.length > 0 ? undefined : 'dimmed'} lineClamp={1}>
              {heads.length > 0 ? `Head: ${heads.map(personName).join(', ')}` : 'No head'}
            </Text>
          </Stack>
        </Paper>
      </UnstyledButton>
      {node.children.length > 0 && (
        <div className={classes.children}>
          <ul className={classes.level}>
            {node.children.map((child) => (
              <ChartNode key={child.group.id} node={child} onOpen={onOpen} />
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}
