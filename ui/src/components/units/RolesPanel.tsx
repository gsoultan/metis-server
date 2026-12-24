import { ActionIcon, Alert, Button, Card, Group, Modal, Stack, Table, Text, TextInput, ThemeIcon, Tooltip } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { AlertTriangle, BadgeCheck, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { MAX_ROLE_NAME_LENGTH, type WorkRole } from '../../domain/units';
import { useChangeRole, useCreateRole, useDeleteRole, useWorkRoles } from '../../hooks/useUnits';
import { errorMessage } from '../../services/shared/errors';
import { TableLoadingState } from '../state';

/** The longest description a role keeps, as the engine allows. */
const MAX_ROLE_DESCRIPTION_LENGTH = 500;

/**
 * The organization's work roles: what people can be given work as, in any
 * unit. A role grants nothing; a step offers work to whoever holds it.
 */
export function RolesPanel({ canChange }: { canChange: boolean }) {
  const { data: roles = [], isLoading, error } = useWorkRoles();
  const remove = useDeleteRole();
  const [editing, setEditing] = useState<{ role: WorkRole | null } | null>(null);
  const [removing, setRemoving] = useState<WorkRole | null>(null);

  return (
    <Card withBorder radius="lg" p="lg">
      <Stack gap="md">
        <Group justify="space-between" align="flex-start">
          <Group gap="sm">
            <ThemeIcon variant="light" color="indigo" size="lg" radius="md">
              <BadgeCheck size={18} />
            </ThemeIcon>
            <Stack gap={0}>
              <Text fw={700}>Roles</Text>
              <Text size="xs" c="dimmed">
                Work people can be given as, such as Approver or Buyer. A person holds any number. Roles grant no access.
              </Text>
            </Stack>
          </Group>
          {canChange && (
            <Button size="compact-sm" variant="light" leftSection={<Plus size={14} />} onClick={() => setEditing({ role: null })}>
              New role
            </Button>
          )}
        </Group>

        {error && (
          <Alert color="red" icon={<AlertTriangle size={16} />} radius="md">
            <Text size="sm">{errorMessage(error, 'The roles could not be loaded.')}</Text>
          </Alert>
        )}
        {isLoading && <TableLoadingState columns={3} />}
        {!isLoading && !error && roles.length === 0 && (
          <Alert color="gray" variant="light" radius="md">
            <Text size="sm">No roles yet. Make one, like Approver, then give it to people from their row.</Text>
          </Alert>
        )}

        {roles.length > 0 && (
          <Table verticalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Role</Table.Th>
                <Table.Th>People</Table.Th>
                <Table.Th ta="right">Actions</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {roles.map((role) => (
                <Table.Tr key={role.id}>
                  <Table.Td>
                    <Stack gap={0}>
                      <Text size="sm" fw={600}>{role.name}</Text>
                      {role.description && <Text size="xs" c="dimmed">{role.description}</Text>}
                    </Stack>
                  </Table.Td>
                  <Table.Td><Text size="sm">{role.holders}</Text></Table.Td>
                  <Table.Td>
                    {canChange && (
                      <Group justify="flex-end" gap="xs" wrap="nowrap">
                        <Tooltip label="Rename it, or change its description">
                          <ActionIcon variant="subtle" aria-label={`Change ${role.name}`} onClick={() => setEditing({ role })}>
                            <Pencil size={14} />
                          </ActionIcon>
                        </Tooltip>
                        <Tooltip label="Delete the role and take it from everyone">
                          <ActionIcon variant="subtle" color="red" aria-label={`Delete ${role.name}`} onClick={() => setRemoving(role)}>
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
        )}
      </Stack>

      {editing && <RoleDialog role={editing.role} onClose={() => setEditing(null)} />}
      <Modal opened={removing !== null} onClose={() => setRemoving(null)} radius="md" title={<Text fw={700}>Delete {removing?.name}</Text>}>
        <Stack gap="md">
          <Text size="sm">
            {removing?.holders === 1 ? '1 person holds it and loses it.' : `${removing?.holders ?? 0} people hold it and lose it.`}{' '}
            Steps that offer work to it then find nobody, so check the processes that use it first. Tasks already offered
            keep their people.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setRemoving(null)}>Cancel</Button>
            <Button
              color="red"
              loading={remove.isPending}
              onClick={() => removing && remove.mutate(removing.id, { onSuccess: () => setRemoving(null) })}
            >
              Delete
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Card>
  );
}

/** Makes a role, or renames one. */
function RoleDialog({ role, onClose }: { role: WorkRole | null; onClose: () => void }) {
  const [name, setName] = useState(role?.name ?? '');
  const [description, setDescription] = useState(role?.description ?? '');
  const create = useCreateRole();
  const change = useChangeRole();
  const done = () => {
    notifications.show({ title: 'Role saved', message: `${name.trim()} is saved.`, color: 'teal' });
    onClose();
  };

  return (
    <Modal opened onClose={onClose} radius="md" title={<Text fw={700}>{role ? `Change ${role.name}` : 'New role'}</Text>}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (name.trim() === '') return;
          if (role) {
            change.mutate({ id: role.id, name: name.trim(), description: description.trim() }, { onSuccess: done });
          } else {
            create.mutate({ name: name.trim(), description: description.trim() }, { onSuccess: done });
          }
        }}
      >
        <Stack gap="md">
          <TextInput
            label="Name"
            placeholder="e.g. Approver"
            description={role ? 'Steps that name the old name find nobody until they are changed too.' : undefined}
            value={name}
            onChange={(event) => setName(event.currentTarget.value)}
            maxLength={MAX_ROLE_NAME_LENGTH}
            required
            data-autofocus
          />
          <TextInput
            label="Description"
            placeholder="What people with it do (optional)"
            value={description}
            onChange={(event) => setDescription(event.currentTarget.value)}
            maxLength={MAX_ROLE_DESCRIPTION_LENGTH}
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={create.isPending || change.isPending} disabled={name.trim() === ''}>
              Save
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
