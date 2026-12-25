import { Autocomplete, Badge, Button, Card, Group, Modal, SegmentedControl, Select, Stack, Table, Text, TextInput, Textarea } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { Network, Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';

import { PageHeader } from '../components/PageHeader';
import { GroupChart } from '../components/organizationPeople/GroupChart';
import { GroupDrawer } from '../components/organizationPeople/GroupDrawer';
import { EmptyState, ErrorState, TableLoadingState } from '../components/state';
import { hasRole } from '../domain/access';
import { GROUP_KINDS, groupPath, groupTree, kindColour, personName, type OrganizationGroup } from '../domain/organizationPeople';
import { PRIVILEGED_ROLE } from '../domain/roles';
import { matchesQuery } from '../domain/textSearch';
import { useCreateOrganizationGroup, useOrganizationGroups } from '../hooks/useOrganizationPeople';
import { useViewerAccess } from '../hooks/useViewerAccess';
import { useTranslation } from '../i18n/context';

const COLUMNS = 4;

/** The top of the chart, as the "sits in" choice names it. */
const TOP = '__top__';

/**
 * The organization's groups — divisions, departments, teams — as a list or as
 * an org chart. Every project of the organization names the same groups.
 */
export function OrganizationGroups() {
  const { t } = useTranslation();
  const access = useViewerAccess();
  const canChange = hasRole(access, PRIVILEGED_ROLE) || hasRole(access, 'DESIGNER');
  const { data, isLoading, error, refetch } = useOrganizationGroups();
  const [view, setView] = useState<'list' | 'chart'>('list');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const groups = useMemo(() => data ?? [], [data]);
  const byId = useMemo(() => new Map(groups.map((group) => [group.id, group])), [groups]);
  const tree = useMemo(() => groupTree(groups), [groups]);
  const listed = groups
    .filter((group) => matchesQuery(query, group.name, group.kind ?? ''))
    .map((group) => ({ group, path: groupPath(group, byId) }))
    .sort((a, b) => [...a.path, a.group.name].join(' › ').localeCompare([...b.path, b.group.name].join(' › ')));
  const opened = groups.find((group) => group.id === openId) ?? null;

  if (error) {
    return <ErrorState error={error} action="load the groups of this organization" onRetry={() => refetch()} />;
  }

  return (
    <Stack gap="xl">
      <PageHeader
        title={t('page.organizationGroups.title')}
        description={t('page.organizationGroups.subtitle')}
        actions={
          canChange && (
            <Button variant="filled" color="indigo" leftSection={<Plus size={16} />} onClick={() => setCreating(true)}>
              New group
            </Button>
          )
        }
      />

      <Card withBorder radius="lg" p={0}>
        <Group p="md" justify="space-between">
          <Group gap="sm">
            <SegmentedControl
              aria-label="Show the groups as"
              value={view}
              onChange={(value) => setView(value as 'list' | 'chart')}
              data={[
                { value: 'list', label: 'List' },
                { value: 'chart', label: 'Chart' },
              ]}
            />
            {view === 'list' && (
              <TextInput
                aria-label="Search groups"
                placeholder="Search by name or kind"
                leftSection={<Search size={16} />}
                value={query}
                onChange={(e) => setQuery(e.currentTarget.value)}
                w={280}
              />
            )}
          </Group>
          {groups.length > 0 && (
            <Text size="xs" c="dimmed">{groups.length === 1 ? '1 group' : `${groups.length} groups`}</Text>
          )}
        </Group>

        {isLoading && <TableLoadingState columns={COLUMNS} />}

        {!isLoading && groups.length === 0 && (
          <EmptyState
            icon={Network}
            title="No groups yet"
            description="Make the organization's divisions, departments and teams, and put people in them. A step can then offer its task to a group."
          />
        )}

        {!isLoading && groups.length > 0 && view === 'chart' && <GroupChart tree={tree} onOpen={(group) => setOpenId(group.id)} />}

        {!isLoading && groups.length > 0 && view === 'list' && listed.length === 0 && (
          <EmptyState icon={Search} title="No group matches" description={`No group has "${query}" in its name or kind.`} />
        )}

        {!isLoading && view === 'list' && listed.length > 0 && (
          <Table.ScrollContainer minWidth={720}>
            <Table verticalSpacing="sm" highlightOnHover>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Group</Table.Th>
                  <Table.Th>Sits in</Table.Th>
                  <Table.Th>Head</Table.Th>
                  <Table.Th ta="right">People</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {listed.map(({ group, path }) => (
                  <Table.Tr key={group.id} style={{ cursor: 'pointer' }} onClick={() => setOpenId(group.id)}>
                    <Table.Td>
                      <Group gap={6} wrap="nowrap">
                        {group.kind && <Badge size="sm" variant="light" color={kindColour(group.kind)}>{group.kind}</Badge>}
                        <Button variant="transparent" color="dark" px={0} size="compact-sm" fw={600} onClick={() => setOpenId(group.id)}>
                          {group.name}
                        </Button>
                      </Group>
                    </Table.Td>
                    <Table.Td><Text size="sm" c="dimmed">{path.length > 0 ? path.join(' › ') : '—'}</Text></Table.Td>
                    <Table.Td>
                      <Text size="sm" c={(group.heads ?? []).length > 0 ? undefined : 'dimmed'}>
                        {(group.heads ?? []).length > 0 ? (group.heads ?? []).map(personName).join(', ') : '—'}
                      </Text>
                    </Table.Td>
                    <Table.Td ta="right"><Text size="sm">{group.members}</Text></Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}
      </Card>

      <GroupDrawer group={opened} groups={groups} canChange={canChange} onClose={() => setOpenId(null)} />
      <NewGroupDialog opened={creating} groups={groups} onClose={() => setCreating(false)} />
    </Stack>
  );
}

function NewGroupDialog({ opened, groups, onClose }: { opened: boolean; groups: OrganizationGroup[]; onClose: () => void }) {
  return (
    <Modal opened={opened} onClose={onClose} radius="md" title={<Text fw={700}>New group</Text>}>
      {opened && <NewGroupForm groups={groups} onClose={onClose} />}
    </Modal>
  );
}

function NewGroupForm({ groups, onClose }: { groups: OrganizationGroup[]; onClose: () => void }) {
  const createGroup = useCreateOrganizationGroup();
  const [name, setName] = useState('');
  const [kind, setKind] = useState('');
  const [parent, setParent] = useState<string>(TOP);
  const [description, setDescription] = useState('');
  const byId = new Map(groups.map((group) => [group.id, group]));
  const taken = groups.some((group) => group.name.trim().toLowerCase() === name.trim().toLowerCase());
  const parentOptions = [
    { value: TOP, label: 'The top of the chart' },
    ...groups
      .map((group) => ({ value: group.id, label: [...groupPath(group, byId), group.name].join(' › ') }))
      .sort((a, b) => a.label.localeCompare(b.label)),
  ];

  const submit = () => {
    if (!name.trim() || taken) return;
    createGroup.mutate(
      {
        name: name.trim(),
        kind: kind.trim() || undefined,
        description: description.trim() || undefined,
        parent_id: parent === TOP ? undefined : parent,
      },
      {
        onSuccess: (made) => {
          notifications.show({ title: 'Created', message: `${made.name} is ready for people.`, color: 'teal' });
          onClose();
        },
      },
    );
  };

  return (
    <Stack gap="md">
      <TextInput
        label="Name"
        description="What a process names when it offers a task to the group"
        value={name}
        onChange={(e) => setName(e.currentTarget.value)}
        error={taken ? 'The organization already has a group with this name' : undefined}
        required
        data-autofocus
      />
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
      <Textarea label="Description" value={description} onChange={(e) => setDescription(e.currentTarget.value)} autosize minRows={2} />
      <Group justify="flex-end">
        <Button variant="default" onClick={onClose}>Cancel</Button>
        <Button disabled={!name.trim() || taken} loading={createGroup.isPending} onClick={submit}>
          Create
        </Button>
      </Group>
    </Stack>
  );
}
