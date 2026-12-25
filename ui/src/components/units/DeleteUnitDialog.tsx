import { Button, Group, List, Modal, Stack, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';

import { unitPath, type Unit } from '../../domain/units';
import { useDeleteUnit } from '../../hooks/useUnits';

/**
 * Deletes a unit, saying first what happens: the units inside it move up to
 * the unit it sits in, and the positions in it end. The engine refuses while
 * a waiting task or a project's people scope still uses it, and says which.
 */
export function DeleteUnitDialog({ unit, units, onClose }: { unit: Unit; units: readonly Unit[]; onClose: () => void }) {
  const remove = useDeleteUnit();
  const inside = units.filter((candidate) => candidate.parent_id === unit.id);
  const above = unit.parent_id ? units.find((candidate) => candidate.id === unit.parent_id) : undefined;

  return (
    <Modal opened onClose={onClose} radius="md" title={<Text fw={700}>Delete {unit.name}</Text>}>
      <Stack gap="md">
        <Text size="sm">{unitPath(unit.id, units)}</Text>
        <List size="sm" spacing={4}>
          {inside.length > 0 && (
            <List.Item>
              {inside.map((child) => child.name).join(', ')} {inside.length === 1 ? 'moves' : 'move'} up to{' '}
              {above ? above.name : 'the top'}.
            </List.Item>
          )}
          <List.Item>
            {unit.members === 1 ? 'The 1 position in it ends.' : `The ${unit.members} positions in it end.`}
          </List.Item>
          <List.Item>Steps that name it find nobody in it, so check the processes that use it first.</List.Item>
        </List>
        <Text size="sm" c="dimmed">
          It cannot be deleted while a waiting task is offered to it or a project reaches its people through it.
        </Text>
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>Cancel</Button>
          <Button
            color="red"
            loading={remove.isPending}
            onClick={() =>
              remove.mutate(unit.id, {
                onSuccess: () => {
                  notifications.show({ title: 'Unit deleted', message: `${unit.name} is gone.`, color: 'teal' });
                  onClose();
                },
              })
            }
          >
            Delete
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
