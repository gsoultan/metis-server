import { ActionIcon, Avatar, Badge, Card, Group, Pagination, Select, Stack, Table, Text, TextInput, Tooltip, VisuallyHidden } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { Search, Share2, Users, UsersRound } from 'lucide-react';
import { useMemo, useState } from 'react';

import { PageHeader } from '../components/PageHeader';
import { GroupChip } from '../components/organizationPeople/GroupChip';
import { PersonGroupsDrawer } from '../components/organizationPeople/PersonGroupsDrawer';
import { SharePersonDialog } from '../components/organizationPeople/SharePersonDialog';
import { EmptyState, ErrorState, TableLoadingState } from '../components/state';
import { hasRole } from '../domain/access';
import { initials, isHead, personName, type OrganizationGroup, type ProjectRef } from '../domain/organizationPeople';
import { PRIVILEGED_ROLE } from '../domain/roles';
import { useOrganizationGroups, useOrganizationPeople } from '../hooks/useOrganizationPeople';
import { usePersonFields } from '../hooks/usePersonFields';
import { useViewerAccess } from '../hooks/useViewerAccess';
import { useTranslation } from '../i18n/context';

const COLUMNS = 6;

/**
 * The key of the person field the Grade column shows. The column is there
 * only when the organization defines a field with this key.
 */
const GRADE_KEY = 'grade';

/** How many projects a row names before the rest fold into "+N". */
const PROJECTS_SHOWN = 3;

const PAGE_SIZES = ['25', '50', '100'];

/** How long typing pauses before the search is sent. */
const SEARCH_PAUSE_MS = 250;

/**
 * Everyone in the organization who can be given work: one record per person,
 * which every project names from, in any number of units.
 *
 * Each project's People page still brings people in and says which of them
 * that project may give work to; this page is where they are one person.
 */
export function OrganizationPeople({ embedded = false }: { embedded?: boolean } = {}) {
  const { t } = useTranslation();
  const access = useViewerAccess();
  const isAdmin = hasRole(access, PRIVILEGED_ROLE);
  const isDesigner = isAdmin || hasRole(access, 'DESIGNER');
  const [query, setQuery] = useState('');
  const [sentQuery] = useDebouncedValue(query.trim(), SEARCH_PAUSE_MS);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const { data, isLoading, error, refetch } = useOrganizationPeople({ page, pageSize, search: sentQuery });
  const groupsQuery = useOrganizationGroups();
  const fieldsQuery = usePersonFields();
  const [groupsOf, setGroupsOf] = useState<string | null>(null);
  const [sharing, setSharing] = useState<string | null>(null);

  const groups = useMemo(() => groupsQuery.data ?? [], [groupsQuery.data]);
  const byId = useMemo(() => new Map(groups.map((group) => [group.id, group])), [groups]);
  const people = data?.people ?? [];
  const gradeField = fieldsQuery.data?.find((field) => field.key === GRADE_KEY);
  const pageInfo = data?.pageInfo;
  const total = pageInfo?.total ?? people.length;
  const pageCount = pageInfo ? Math.max(1, Math.ceil(pageInfo.total / pageInfo.pageSize)) : 1;
  const groupsPerson = people.find((person) => person.id === groupsOf) ?? null;
  const sharedPerson = people.find((person) => person.id === sharing) ?? null;

  if (error) {
    return <ErrorState error={error} action="load the people in this organization" onRetry={() => refetch()} />;
  }

  return (
    <Stack gap="xl">
      {!embedded && <PageHeader title={t('page.organizationPeople.title')} description={t('page.organizationPeople.subtitle')} />}

      <Card withBorder radius="lg" p={0}>
        <Group p="md" justify="space-between">
          <TextInput
            aria-label="Search people"
            placeholder="Search by name, username or email"
            leftSection={<Search size={16} />}
            value={query}
            onChange={(e) => {
              setQuery(e.currentTarget.value);
              setPage(1);
            }}
            w={320}
          />
          {total > 0 && (
            <Text size="xs" c="dimmed">
              {sentQuery
                ? `${total.toLocaleString()} ${total === 1 ? 'matches' : 'match'}`
                : `${total.toLocaleString()} ${total === 1 ? 'person' : 'people'} · ${groups.length} ${groups.length === 1 ? 'unit' : 'units'}`}
            </Text>
          )}
        </Group>

        {isLoading && <TableLoadingState columns={gradeField ? COLUMNS + 1 : COLUMNS} />}

        {!isLoading && people.length === 0 && !sentQuery && (
          <EmptyState
            icon={Users}
            title="Nobody here yet"
            description="People come in through each project's People page. Once they are in, they are one record here for every project."
          />
        )}

        {!isLoading && people.length === 0 && sentQuery !== '' && (
          <EmptyState
            icon={Search}
            title="Nobody matches"
            description={`Nobody in this organization has "${sentQuery}" in their name, username or email.`}
          />
        )}

        {!isLoading && people.length > 0 && (
          <Table.ScrollContainer minWidth={1040}>
            <Table verticalSpacing="sm" highlightOnHover>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Person</Table.Th>
                  <Table.Th>Units</Table.Th>
                  <Table.Th>Reports to</Table.Th>
                  {gradeField && <Table.Th>{gradeField.label}</Table.Th>}
                  <Table.Th>Works in projects</Table.Th>
                  <Table.Th>Standing</Table.Th>
                  <Table.Th ta="right">Actions</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {people.map((person) => {
                  const name = personName(person);
                  const memberOf = (person.groups ?? [])
                    .map((id) => byId.get(id))
                    .filter((group): group is OrganizationGroup => !!group)
                    .sort((a, b) => a.name.localeCompare(b.name));
                  return (
                    <Table.Tr key={person.id}>
                      <Table.Td>
                        <Group gap="sm" wrap="nowrap">
                          <Avatar radius="xl" size="md" color="indigo" variant="light">{initials(person)}</Avatar>
                          <Stack gap={0}>
                            <Text size="sm" fw={600}>{name}</Text>
                            <Text size="xs" c="dimmed" ff="monospace">{person.username}</Text>
                          </Stack>
                        </Group>
                      </Table.Td>
                      <Table.Td>
                        <Group gap={4}>
                          {memberOf.length === 0
                            ? <Text size="xs" c="dimmed">—</Text>
                            : memberOf.map((group) => (
                                <GroupChip key={group.id} group={group} head={isHead(group, person.id)} />
                              ))}
                        </Group>
                      </Table.Td>
                      <Table.Td>
                        {person.reports_to
                          ? <Text size="sm">{personName(person.reports_to)}</Text>
                          : <Text size="xs" c="dimmed">—</Text>}
                      </Table.Td>
                      {gradeField && (
                        <Table.Td>
                          {person.fields?.[GRADE_KEY]
                            ? <Text size="sm">{person.fields[GRADE_KEY]}</Text>
                            : <Text size="xs" c="dimmed">—</Text>}
                        </Table.Td>
                      )}
                      <Table.Td>
                        <PersonProjects projects={person.projects ?? []} shown={PROJECTS_SHOWN} />
                      </Table.Td>
                      <Table.Td>
                        <Group gap={4} wrap="nowrap">
                          <Badge size="sm" variant="light" color={person.active ? 'green' : 'gray'} miw="max-content">
                            {person.active ? 'Active' : 'Inactive'}
                          </Badge>
                          {person.shared_from && (
                            <Tooltip label="Their home is another organization, which shares them with this one">
                              <Badge size="sm" variant="light" color="cyan">{`Shared by ${person.shared_from.name}`}</Badge>
                            </Tooltip>
                          )}
                        </Group>
                      </Table.Td>
                      <Table.Td ta="right">
                        <Group gap={4} justify="flex-end" wrap="nowrap">
                          <Tooltip label={isDesigner ? 'Put them in units or take them out' : 'See their units'}>
                            <ActionIcon variant="subtle" aria-label={`The units of ${name}`} onClick={() => setGroupsOf(person.id)}>
                              <UsersRound size={16} />
                            </ActionIcon>
                          </Tooltip>
                          {isAdmin && !person.shared_from && (
                            <Tooltip label="Share them with another organization">
                              <ActionIcon variant="subtle" aria-label={`Share ${name} with another organization`} onClick={() => setSharing(person.id)}>
                                <Share2 size={16} />
                              </ActionIcon>
                            </Tooltip>
                          )}
                        </Group>
                      </Table.Td>
                    </Table.Tr>
                  );
                })}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}

        {pageInfo && pageInfo.total > pageInfo.pageSize && (
          <Group justify="space-between" px="md" py="sm" wrap="wrap" gap="sm">
            <Text size="sm" c="dimmed">
              {`${(pageInfo.page - 1) * pageInfo.pageSize + 1}–` +
                `${Math.min(pageInfo.page * pageInfo.pageSize, pageInfo.total)}` +
                ` of ${pageInfo.total.toLocaleString()} people`}
            </Text>
            <Group gap="sm" wrap="nowrap">
              <Select
                aria-label="People per page"
                data={PAGE_SIZES}
                value={String(pageSize)}
                onChange={(value) => {
                  if (!value) return;
                  setPageSize(Number(value));
                  setPage(1);
                }}
                size="xs"
                w={92}
                allowDeselect={false}
                comboboxProps={{ withinPortal: true }}
              />
              <Pagination
                value={pageInfo.page}
                onChange={setPage}
                total={pageCount}
                size="sm"
                withEdges
                getControlProps={(control) => ({
                  'aria-label': {
                    first: 'First page',
                    last: 'Last page',
                    next: 'Next page',
                    previous: 'Previous page',
                  }[control] ?? undefined,
                })}
              />
            </Group>
          </Group>
        )}
      </Card>

      <PersonGroupsDrawer person={groupsPerson} groups={groups} canChange={isDesigner} canUnlink={isAdmin} onClose={() => setGroupsOf(null)} />
      <SharePersonDialog person={sharedPerson} onClose={() => setSharing(null)} />
    </Stack>
  );
}

/**
 * The projects that can give a person work, as chips. Past `shown` the rest
 * fold into one "+N more" chip whose tooltip names them, so a person every
 * project reaches does not stretch their row. The tooltip opens on focus too,
 * and the names are in the chip for a screen reader.
 */
function PersonProjects({ projects, shown }: { projects: ProjectRef[]; shown: number }) {
  if (projects.length === 0) {
    return <Text size="xs" c="dimmed">—</Text>;
  }
  const named = projects.slice(0, shown);
  const rest = projects.slice(shown);
  const restNames = rest.map((project) => project.name).join(', ');
  return (
    <Group gap={4}>
      {named.map((project) => (
        <Badge key={project.id} size="sm" radius="sm" variant="default" tt="none" fw={500}>{project.name}</Badge>
      ))}
      {rest.length > 0 && (
        <Tooltip label={restNames} multiline maw={320} events={{ hover: true, focus: true, touch: true }}>
          <Badge size="sm" radius="sm" variant="light" color="gray" tt="none" tabIndex={0}>
            {`+${rest.length} more`}
            <VisuallyHidden>{`: ${restNames}`}</VisuallyHidden>
          </Badge>
        </Tooltip>
      )}
    </Group>
  );
}
