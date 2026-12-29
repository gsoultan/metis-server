import { ActionIcon, Badge, Button, Drawer, Group, Select, Stack, Switch, Table, Text, Tooltip } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';

import {
  groupPath,
  isHead,
  kindColour,
  personName,
  type GroupRole,
  type OrganizationGroup,
  type OrganizationPerson,
} from '../../domain/organizationPeople';
import { useRemoveOrganizationGroupMember, useSetOrganizationGroupMember } from '../../hooks/useOrganizationPeople';
import { FormerNames } from '../units/FormerNames';
import { PositionsElsewhereList, SharedPersonRecord } from './SharedPersonRecord';

const ROLE_OPTIONS = [
  { value: 'member', label: 'Member' },
  { value: 'head', label: 'Head' },
];

/**
 * The units one person is in, their part in each, and their main unit.
 *
 * A person can sit in any number of units and head some of them. The main
 * unit is the one "the starter's department" means when they are in more than
 * one; marking another takes the mark off the old one.
 */
export function PersonGroupsDrawer({
  person,
  groups,
  canChange,
  canUnlink,
  onClose,
}: {
  person: OrganizationPerson | null;
  groups: OrganizationGroup[];
  canChange: boolean;
  /** An administrator can unlink a shared person, so the next import asks again. */
  canUnlink: boolean;
  onClose: () => void;
}) {
  return (
    <Drawer
      opened={person !== null}
      onClose={onClose}
      position="right"
      size="xl"
      title={person ? <Text fw={700}>{personName(person)}</Text> : null}
    >
      {person && <PersonGroups key={person.id} person={person} groups={groups} canChange={canChange} canUnlink={canUnlink} />}
    </Drawer>
  );
}

function PersonGroups({
  person,
  groups,
  canChange,
  canUnlink,
}: {
  person: OrganizationPerson;
  groups: OrganizationGroup[];
  canChange: boolean;
  canUnlink: boolean;
}) {
  const setMember = useSetOrganizationGroupMember();
  const removeMember = useRemoveOrganizationGroupMember();
  const [adding, setAdding] = useState<string | null>(null);
  const byId = useMemo(() => new Map(groups.map((group) => [group.id, group])), [groups]);
  const name = personName(person);
  const memberOf = (person.groups ?? []).map((id) => byId.get(id)).filter((group): group is OrganizationGroup => !!group);
  const others = groups
    .filter((group) => !(person.groups ?? []).includes(group.id))
    .map((group) => ({ value: group.id, label: [...groupPath(group, byId), group.name].join(' › ') }))
    .sort((a, b) => a.label.localeCompare(b.label));

  const save = (group: OrganizationGroup, role: GroupRole, main: boolean, done: string) =>
    setMember.mutate(
      { groupId: group.id, personId: person.id, role, main },
      { onSuccess: () => notifications.show({ title: 'Saved', message: done, color: 'teal' }) },
    );

  return (
    <Stack gap="lg">
      <Stack gap={2}>
        <Text size="sm" c="dimmed">
          {[person.username, person.email, person.external_id && `external ID ${person.external_id}`].filter(Boolean).join(' · ')}
        </Text>
        {person.shared_from && (
          <Text size="sm" c="dimmed">{`Shared by ${person.shared_from.name}. Their units here are this organization's own.`}</Text>
        )}
      </Stack>

      {person.shared_from && <SharedPersonRecord person={person} canUnlink={canUnlink} />}

      <FormerNames owner={{ kind: 'person', id: person.id }} current={name} names={person.former_names ?? []} canChange={canChange} />

      <Stack gap="xs">
        <Group justify="space-between">
          <Text fw={600} size="sm">Units</Text>
          <Text size="xs" c="dimmed">{memberOf.length === 1 ? 'In 1 unit' : `In ${memberOf.length} units`}</Text>
        </Group>

        {memberOf.length === 0 ? (
          <Text size="sm" c="dimmed">Not in any unit yet.</Text>
        ) : (
          <Table verticalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Unit</Table.Th>
                <Table.Th>Role</Table.Th>
                <Table.Th>Main unit</Table.Th>
                {canChange && <Table.Th />}
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {memberOf.map((group) => {
                const head = isHead(group, person.id);
                const main = person.main_group === group.id;
                const path = groupPath(group, byId);
                return (
                  <Table.Tr key={group.id}>
                    <Table.Td>
                      <Stack gap={0}>
                        <Group gap={6} wrap="nowrap">
                          {group.kind && <Badge size="xs" variant="light" color={kindColour(group.kind)}>{group.kind}</Badge>}
                          <Text size="sm">{group.name}</Text>
                        </Group>
                        {path.length > 0 && <Text size="xs" c="dimmed">{path.join(' › ')}</Text>}
                      </Stack>
                    </Table.Td>
                    <Table.Td>
                      {canChange ? (
                        <Select
                          aria-label={`${name}'s role in ${group.name}`}
                          data={ROLE_OPTIONS}
                          value={head ? 'head' : 'member'}
                          onChange={(value) => {
                            if (!value || (value === 'head') === head) return;
                            save(group, value as GroupRole, main, value === 'head' ? `${name} heads ${group.name}.` : `${name} is a member of ${group.name}.`);
                          }}
                          size="xs"
                          w={110}
                          allowDeselect={false}
                          comboboxProps={{ withinPortal: true }}
                        />
                      ) : (
                        <Text size="sm">{head ? 'Head' : 'Member'}</Text>
                      )}
                    </Table.Td>
                    <Table.Td>
                      <Switch
                        aria-label={`Make ${group.name} ${name}'s main unit`}
                        checked={main}
                        disabled={!canChange}
                        onChange={(event) =>
                          save(
                            group,
                            head ? 'head' : 'member',
                            event.currentTarget.checked,
                            event.currentTarget.checked ? `${group.name} is ${name}'s main unit.` : `${name} has no main unit.`,
                          )
                        }
                      />
                    </Table.Td>
                    {canChange && (
                      <Table.Td ta="right">
                        <Tooltip label="Take them out of this unit">
                          <ActionIcon
                            variant="subtle"
                            color="red"
                            aria-label={`Take ${name} out of ${group.name}`}
                            loading={removeMember.isPending && removeMember.variables?.groupId === group.id}
                            onClick={() =>
                              removeMember.mutate(
                                { groupId: group.id, personId: person.id },
                                { onSuccess: () => notifications.show({ title: 'Saved', message: `${name} left ${group.name}.`, color: 'teal' }) },
                              )
                            }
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

        <Text size="xs" c="dimmed">
          The main unit answers &quot;the starter&apos;s department&quot; when a person sits in more than one. Being in a
          unit also counts as being in the units it sits in.
        </Text>
      </Stack>

      {!person.shared_from && (person.elsewhere?.length ?? 0) > 0 && <PositionsElsewhereList elsewhere={person.elsewhere ?? []} />}

      {canChange && others.length > 0 && (
        <Group align="flex-end" gap="sm">
          <Select
            label="Add to a unit"
            placeholder="Choose a unit"
            data={others}
            value={adding}
            onChange={setAdding}
            searchable
            style={{ flex: 1 }}
            comboboxProps={{ withinPortal: true }}
          />
          <Button
            leftSection={<Plus size={16} />}
            disabled={!adding}
            loading={setMember.isPending}
            onClick={() => {
              const group = adding ? byId.get(adding) : undefined;
              if (!group) return;
              save(group, 'member', false, `${name} is in ${group.name}.`);
              setAdding(null);
            }}
          >
            Add
          </Button>
        </Group>
      )}
    </Stack>
  );
}
