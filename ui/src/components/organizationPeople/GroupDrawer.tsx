import { ActionIcon, Autocomplete, Badge, Button, Drawer, Group, Modal, Select, Stack, Table, Text, TextInput, Tooltip } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';

import {
  GROUP_KINDS,
  groupAndBelow,
  groupPath,
  kindColour,
  personName,
  type GroupChange,
  type OrganizationGroup,
} from '../../domain/organizationPeople';
import {
  useChangeOrganizationGroup,
  useDeleteOrganizationGroup,
  useOrganizationGroupMembers,
  useRemoveOrganizationGroupMember,
  useSetOrganizationGroupMember,
} from '../../hooks/useOrganizationPeople';
import { MAX_UNIT_NAME_LENGTH } from '../../domain/units';
import { ErrorState, TableLoadingState } from '../state';
import { FormerNames } from '../units/FormerNames';
import { UnitSharingSection } from './UnitSharingSection';

/** The top of the chart, as the "sits in" choice names it. */
const TOP = '__top__';

/**
 * One group: who is in it and their part, where it sits, and its kind.
 *
 * Moving a group carries the groups inside it along, so it cannot be moved
 * into itself or into one of them.
 */
export function GroupDrawer({
  group,
  groups,
  canChange,
  onClose,
}: {
  group: OrganizationGroup | null;
  groups: OrganizationGroup[];
  canChange: boolean;
  onClose: () => void;
}) {
  return (
    <Drawer
      opened={group !== null}
      onClose={onClose}
      position="right"
      size="xl"
      title={
        group ? (
          <Group gap={6}>
            {group.kind && <Badge size="sm" variant="light" color={kindColour(group.kind)}>{group.kind}</Badge>}
            <Text fw={700}>{group.name}</Text>
          </Group>
        ) : null
      }
    >
      {group && <GroupDetail key={group.id} group={group} groups={groups} canChange={canChange} onDeleted={onClose} />}
    </Drawer>
  );
}

function GroupDetail({
  group,
  groups,
  canChange,
  onDeleted,
}: {
  group: OrganizationGroup;
  groups: OrganizationGroup[];
  canChange: boolean;
  onDeleted: () => void;
}) {
  const byId = useMemo(() => new Map(groups.map((g) => [g.id, g])), [groups]);
  const members = useOrganizationGroupMembers(group.id);
  const setMember = useSetOrganizationGroupMember();
  const removeMember = useRemoveOrganizationGroupMember();
  const changeGroup = useChangeOrganizationGroup();
  const deleteGroup = useDeleteOrganizationGroup();
  const [name, setName] = useState(group.name);
  const [kind, setKind] = useState(group.kind ?? '');
  const [parent, setParent] = useState<string>(group.parent_id ?? TOP);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const path = groupPath(group, byId);

  const below = groupAndBelow(group.id, groups);
  const parentOptions = [
    { value: TOP, label: 'The top of the chart' },
    ...groups
      .filter((g) => !below.has(g.id))
      .map((g) => ({ value: g.id, label: [...groupPath(g, byId), g.name].join(' › ') }))
      .sort((a, b) => a.label.localeCompare(b.label)),
  ];
  const nameChanged = name.trim() !== '' && name.trim() !== group.name;
  const kindChanged = kind.trim() !== (group.kind ?? '');
  const parentChanged = parent !== (group.parent_id ?? TOP);

  const saveChange = () => {
    const change: GroupChange = {};
    if (nameChanged) change.name = name.trim();
    if (kindChanged) change.kind = kind.trim();
    if (parentChanged) {
      if (parent === TOP) change.to_top = true;
      else change.parent_id = parent;
    }
    changeGroup.mutate(
      { id: group.id, change },
      {
        onSuccess: () =>
          notifications.show({
            title: 'Saved',
            message: nameChanged ? `${group.name} is now ${name.trim()}.` : `${group.name} was changed.`,
            color: 'teal',
          }),
      },
    );
  };

  return (
    <Stack gap="lg">
      <Text size="sm" c="dimmed">
        {path.length > 0 ? `Sits in ${path.join(' › ')}.` : 'At the top of the chart.'}
        {group.project_id ? ' Made in one project; every project of the organization can name it.' : ''}
      </Text>

      <FormerNames owner={{ kind: 'unit', id: group.id }} current={group.name} names={group.former_names ?? []} canChange={canChange} />

      <UnitSharingSection unit={group} canChange={canChange} />

      {canChange && (
        <Stack gap="sm">
          <TextInput
            label="Name"
            description="What steps offer work to. Steps that use the old name still reach it after a rename."
            value={name}
            onChange={(event) => setName(event.currentTarget.value)}
            maxLength={MAX_UNIT_NAME_LENGTH}
            required
          />
          <Group grow align="flex-end">
            <Autocomplete label="Kind" placeholder="Division, Department, Team…" data={GROUP_KINDS} value={kind} onChange={setKind} />
            <Select
              label="Sits in"
              data={parentOptions}
              value={parent}
              onChange={(value) => value && setParent(value)}
              searchable
              allowDeselect={false}
              comboboxProps={{ withinPortal: true }}
            />
          </Group>
          <Group justify="space-between">
            <Button variant="subtle" color="red" leftSection={<Trash2 size={16} />} onClick={() => setConfirmDelete(true)}>
              Delete group
            </Button>
            <Button disabled={!nameChanged && !kindChanged && !parentChanged} loading={changeGroup.isPending} onClick={saveChange}>
              Save
            </Button>
          </Group>
        </Stack>
      )}

      <Stack gap="xs">
        <Text fw={600} size="sm">{group.members === 1 ? '1 person' : `${group.members} people`}</Text>
        {members.error ? (
          <ErrorState error={members.error} action="load who is in this group" onRetry={() => members.refetch()} size="sm" />
        ) : members.isLoading ? (
          <TableLoadingState columns={3} />
        ) : (members.data ?? []).length === 0 ? (
          <Text size="sm" c="dimmed">Nobody is in this group itself. Add people from the People page.</Text>
        ) : (
          <Table verticalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Person</Table.Th>
                <Table.Th>Role</Table.Th>
                {canChange && <Table.Th />}
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {(members.data ?? []).map((member) => {
                const name = personName(member.person);
                return (
                  <Table.Tr key={member.person.id}>
                    <Table.Td>
                      <Group gap={6} wrap="nowrap">
                        <Text size="sm">{name}</Text>
                        {member.main && <Badge size="xs" variant="outline" color="gray">Main group</Badge>}
                      </Group>
                    </Table.Td>
                    <Table.Td>
                      {canChange ? (
                        <Select
                          aria-label={`${name}'s role in ${group.name}`}
                          data={[
                            { value: 'member', label: 'Member' },
                            { value: 'head', label: 'Head' },
                          ]}
                          value={member.role}
                          onChange={(value) => {
                            if (!value || value === member.role) return;
                            setMember.mutate({ groupId: group.id, personId: member.person.id, role: value as 'member' | 'head', main: member.main });
                          }}
                          size="xs"
                          w={110}
                          allowDeselect={false}
                          comboboxProps={{ withinPortal: true }}
                        />
                      ) : (
                        <Text size="sm">{member.role === 'head' ? 'Head' : 'Member'}</Text>
                      )}
                    </Table.Td>
                    {canChange && (
                      <Table.Td ta="right">
                        <Tooltip label="Take them out of this group">
                          <ActionIcon
                            variant="subtle"
                            color="red"
                            aria-label={`Take ${name} out of ${group.name}`}
                            onClick={() => removeMember.mutate({ groupId: group.id, personId: member.person.id })}
                          >
                            <Trash2 size={16} />
                          </ActionIcon>
                        </Tooltip>
                      </Table.Td>
                    )}
                  </Table.Tr>
                );
              })}
            </Table.Tbody>
          </Table>
        )}
      </Stack>

      <Modal opened={confirmDelete} onClose={() => setConfirmDelete(false)} radius="md" title={<Text fw={700}>Delete {group.name}</Text>}>
        <Stack gap="md">
          <Text size="sm">
            Its people stay in the organization and keep their other groups, and the groups inside it move up to where it
            was. It cannot be deleted while a project gives work to it or a task waiting to be claimed is offered to it.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setConfirmDelete(false)}>Cancel</Button>
            <Button
              color="red"
              loading={deleteGroup.isPending}
              onClick={() =>
                deleteGroup.mutate(group.id, {
                  onSuccess: () => {
                    notifications.show({ title: 'Deleted', message: `${group.name} was deleted.`, color: 'teal' });
                    setConfirmDelete(false);
                    onDeleted();
                  },
                })
              }
            >
              Delete
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
