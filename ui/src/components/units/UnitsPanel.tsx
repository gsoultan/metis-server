import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Card,
  Group,
  Paper,
  SegmentedControl,
  Stack,
  Table,
  Text,
  ThemeIcon,
  Tooltip,
} from '@mantine/core';
import { AlertTriangle, Building2, FolderTree, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { useState } from 'react';

import { flatTree, personName, unitTree, type Unit, type UnitNode } from '../../domain/units';
import { useUnits } from '../../hooks/useUnits';
import { errorMessage } from '../../services/shared/errors';
import { TableLoadingState } from '../state';
import { DeleteUnitDialog } from './DeleteUnitDialog';
import { UnitDialog } from './UnitDialog';
import { UnitPeopleDialog } from './UnitPeopleDialog';

type View = 'list' | 'chart';

/**
 * The organization's units as a tree: what each is, who heads it, how many
 * people are in it. Every project of the organization sees the same units,
 * and a step offers work to a unit by its name.
 */
export function UnitsPanel({ canChange }: { canChange: boolean }) {
  const { data: units = [], isLoading, error } = useUnits();
  const [view, setView] = useState<View>('list');
  // The dialog open: a new unit, or one being moved, with its people, or being deleted.
  const [editing, setEditing] = useState<{ unit: Unit | null } | null>(null);
  const [opened, setOpened] = useState<Unit | null>(null);
  const [deleting, setDeleting] = useState<Unit | null>(null);
  const tree = unitTree(units);

  return (
    <Card withBorder radius="lg" p="lg">
      <Stack gap="md">
        <Group justify="space-between" align="flex-start">
          <Group gap="sm">
            <ThemeIcon variant="light" color="indigo" size="lg" radius="md">
              <FolderTree size={18} />
            </ThemeIcon>
            <Stack gap={0}>
              <Text fw={700}>Units</Text>
              <Text size="xs" c="dimmed">
                The parts of the organization, each inside the one above. A step can offer work to a unit, or to
                the people in it and the units inside it.
              </Text>
            </Stack>
          </Group>
          <Group gap="xs">
            <SegmentedControl
              size="xs"
              aria-label="Show the units as"
              value={view}
              onChange={(value) => setView(value as View)}
              data={[
                { label: 'List', value: 'list' },
                { label: 'Chart', value: 'chart' },
              ]}
            />
            {canChange && (
              <Button size="compact-sm" variant="light" leftSection={<Plus size={14} />} onClick={() => setEditing({ unit: null })}>
                New unit
              </Button>
            )}
          </Group>
        </Group>

        {error && (
          <Alert color="red" icon={<AlertTriangle size={16} />} radius="md">
            <Text size="sm">{errorMessage(error, 'The units could not be loaded.')}</Text>
          </Alert>
        )}

        {isLoading && <TableLoadingState columns={4} />}

        {!isLoading && !error && units.length === 0 && (
          <Alert color="gray" variant="light" radius="md">
            <Text size="sm">
              No units yet. Make the top one, such as the company, then the divisions and departments inside it.
            </Text>
          </Alert>
        )}

        {units.length > 0 && view === 'list' && (
          <UnitList
            nodes={flatTree(tree)}
            canChange={canChange}
            onOpen={setOpened}
            onMove={(unit) => setEditing({ unit })}
            onDelete={setDeleting}
          />
        )}
        {units.length > 0 && view === 'chart' && <UnitChart nodes={tree} onOpen={setOpened} />}
      </Stack>

      {editing && <UnitDialog unit={editing.unit} units={units} onClose={() => setEditing(null)} />}
      {opened && <UnitPeopleDialog unit={opened} units={units} canChange={canChange} onClose={() => setOpened(null)} />}
      {deleting && <DeleteUnitDialog unit={deleting} units={units} onClose={() => setDeleting(null)} />}
    </Card>
  );
}

interface UnitListProps {
  nodes: UnitNode[];
  canChange: boolean;
  onOpen: (unit: Unit) => void;
  onMove: (unit: Unit) => void;
  onDelete: (unit: Unit) => void;
}

/** The tree as rows, each indented under the unit it sits in. */
function UnitList({ nodes, canChange, onOpen, onMove, onDelete }: UnitListProps) {
  return (
    <Table.ScrollContainer minWidth={640}>
      <Table verticalSpacing="sm" highlightOnHover>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Unit</Table.Th>
            <Table.Th>Type</Table.Th>
            <Table.Th>Head</Table.Th>
            <Table.Th>People</Table.Th>
            <Table.Th ta="right">Actions</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {nodes.map(({ unit, depth, children }) => (
            <Table.Tr key={unit.id}>
              <Table.Td>
                <Group gap="xs" wrap="nowrap" pl={depth * 20}>
                  <Building2 size={14} aria-hidden />
                  <Button variant="subtle" size="compact-sm" px={4} onClick={() => onOpen(unit)}>
                    {unit.name}
                  </Button>
                  {children.length > 0 && (
                    <Text size="xs" c="dimmed">{children.length} inside</Text>
                  )}
                  {(unit.former_names ?? []).length > 0 && (
                    <Text size="xs" c="dimmed">{`formerly ${(unit.former_names ?? []).join(', ')}`}</Text>
                  )}
                </Group>
              </Table.Td>
              <Table.Td>
                {unit.kind ? <Badge size="sm" variant="light" color="gray">{unit.kind}</Badge> : <Text size="xs" c="dimmed">—</Text>}
              </Table.Td>
              <Table.Td>
                <Text size="sm">{unit.heads.length > 0 ? unit.heads.map(personName).join(', ') : '—'}</Text>
              </Table.Td>
              <Table.Td>
                <Group gap={4} wrap="nowrap">
                  <Users size={14} aria-hidden />
                  <Text size="sm">{unit.members}</Text>
                </Group>
              </Table.Td>
              <Table.Td>
                {canChange && (
                  <Group justify="flex-end" gap="xs" wrap="nowrap">
                    <Tooltip label="Rename it, move it or change its type">
                      <ActionIcon variant="subtle" aria-label={`Change ${unit.name}`} onClick={() => onMove(unit)}>
                        <Pencil size={14} />
                      </ActionIcon>
                    </Tooltip>
                    <Tooltip label="Delete the unit; the units inside it move up">
                      <ActionIcon variant="subtle" color="red" aria-label={`Delete ${unit.name}`} onClick={() => onDelete(unit)}>
                        <Trash2 size={14} />
                      </ActionIcon>
                    </Tooltip>
                  </Group>
                )}
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}

/** The tree as an org chart: each unit a box, the units inside it below. */
function UnitChart({ nodes, onOpen }: { nodes: UnitNode[]; onOpen: (unit: Unit) => void }) {
  return (
    <Group align="flex-start" gap="md" wrap="nowrap" style={{ overflowX: 'auto' }} pb="sm">
      {nodes.map((node) => (
        <ChartBranch key={node.unit.id} node={node} onOpen={onOpen} />
      ))}
    </Group>
  );
}

function ChartBranch({ node, onOpen }: { node: UnitNode; onOpen: (unit: Unit) => void }) {
  const { unit, children } = node;
  return (
    <Stack align="center" gap="xs">
      <Paper
        withBorder
        radius="md"
        p="xs"
        miw={160}
        component="button"
        type="button"
        onClick={() => onOpen(unit)}
        style={{ cursor: 'pointer', textAlign: 'center', background: 'var(--mantine-color-body)' }}
      >
        <Text size="sm" fw={600}>{unit.name}</Text>
        <Text size="xs" c="dimmed">
          {[unit.kind, unit.heads.length > 0 ? personName(unit.heads[0]) : '', `${unit.members} people`].filter(Boolean).join(' · ')}
        </Text>
      </Paper>
      {children.length > 0 && (
        <Group align="flex-start" gap="sm" wrap="nowrap" pt="xs" style={{ borderTop: '1px solid var(--mantine-color-default-border)' }}>
          {children.map((child) => (
            <ChartBranch key={child.unit.id} node={child} onOpen={onOpen} />
          ))}
        </Group>
      )}
    </Stack>
  );
}
