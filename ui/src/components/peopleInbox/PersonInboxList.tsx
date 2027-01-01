import { Badge, Button, Card, Group, SegmentedControl, Stack, Table, Text, TextInput } from '@mantine/core';
import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';

import { filterInbox, inboxOrganizations, mailAddresses, type InboxRow } from '../../domain/personInbox';
import { useTranslation } from '../../i18n/context';
import type { PersonProject, TaskReason } from '../../services/domains/peopleService';

const ALL = '';

/**
 * The person's tasks from every organization they are in, in one table:
 * each with its organization and the position it came through, filtered by
 * organization and by name, and where each organization's mail goes.
 */
export function PersonInboxList({
  rows,
  projects,
  username,
  onOpen,
}: {
  rows: InboxRow[];
  projects: PersonProject[];
  username: string;
  onOpen: (taskID: string) => void;
}) {
  const { t } = useTranslation();
  const [organization, setOrganization] = useState(ALL);
  const [search, setSearch] = useState('');
  const organizations = useMemo(() => inboxOrganizations(rows), [rows]);
  const several = new Set(projects.map((project) => project.organization.id)).size > 1;
  const chosen = organizations.some((o) => o.id === organization) ? organization : ALL;
  const shown = filterInbox(rows, chosen === ALL ? null : chosen, search);
  const mail = mailAddresses(projects);

  if (rows.length === 0) {
    return <Text c="dimmed">{t('people.inbox.empty')}</Text>;
  }
  return (
    <Stack gap="sm">
      <Group justify="space-between" wrap="wrap">
        {several && organizations.length > 0 ? (
          <SegmentedControl
            size="xs"
            radius="md"
            value={chosen}
            onChange={setOrganization}
            aria-label={t('people.inbox.organizationFilter')}
            data={[
              { value: ALL, label: t('people.inbox.allCount', { count: String(rows.length) }) },
              ...organizations.map((o) => ({ value: o.id, label: `${o.name} ${o.count}` })),
            ]}
          />
        ) : (
          <span />
        )}
        <TextInput
          aria-label={t('people.inbox.search')}
          placeholder={t('people.inbox.search')}
          leftSection={<Search size={16} />}
          value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
          radius="md"
          size="sm"
          w={250}
        />
      </Group>
      <Card withBorder radius="md" p={0}>
        <Table.ScrollContainer minWidth={640}>
          <Table verticalSpacing="sm" horizontalSpacing="md" highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t('people.inbox.task')}</Table.Th>
                {several && <Table.Th>{t('people.inbox.organization')}</Table.Th>}
                <Table.Th>{t('people.inbox.because')}</Table.Th>
                <Table.Th>{t('people.inbox.dueColumn')}</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {shown.length === 0 ? (
                <Table.Tr>
                  <Table.Td colSpan={several ? 5 : 4}>
                    <Text size="sm" c="dimmed">
                      {t('people.inbox.noneMatch')}
                    </Text>
                  </Table.Td>
                </Table.Tr>
              ) : (
                shown.map(({ task, project, reason }) => (
                  <Table.Tr key={task.id}>
                    <Table.Td>
                      <Stack gap={2}>
                        <Text fw={600} size="sm">
                          {task.name}
                        </Text>
                        <Text size="xs" c="dimmed">
                          {task.assignee?.username === username ? t('people.inbox.yours') : t('people.inbox.offered')}
                        </Text>
                      </Stack>
                    </Table.Td>
                    {several && (
                      <Table.Td>
                        <Badge size="sm" variant="light" color={project.home ? 'gray' : 'cyan'}>
                          {project.organization.name}
                        </Badge>
                      </Table.Td>
                    )}
                    <Table.Td>
                      <Reason reason={reason} />
                    </Table.Td>
                    <Table.Td>
                      <Text size="sm">{task.due_date ? new Date(task.due_date).toLocaleDateString() : '—'}</Text>
                    </Table.Td>
                    <Table.Td ta="right">
                      <Button size="xs" onClick={() => onOpen(task.id)}>
                        {t('people.inbox.open')}
                      </Button>
                    </Table.Td>
                  </Table.Tr>
                ))
              )}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </Card>
      {mail.length > 0 && (
        <Text size="sm" c="dimmed">
          {t('people.inbox.mailGoesTo', {
            addresses: mail.map(({ organization: name, email }) => t('people.inbox.mailOf', { organization: name, email })).join(', '),
          })}
        </Text>
      )}
    </Stack>
  );
}

/** The positions a task came through, or that it names them. */
function Reason({ reason }: { reason?: TaskReason }) {
  const { t } = useTranslation();
  const positions = reason?.positions ?? [];
  if (positions.length === 0) {
    return (
      <Text size="sm" c="dimmed">
        {reason?.by_name ? t('people.inbox.byName') : '—'}
      </Text>
    );
  }
  return (
    <Stack gap={4}>
      {positions.map((position) => (
        <Group key={position.group_id} gap={6} wrap="nowrap">
          <Badge size="sm" variant="outline" color="gray" tt="none">
            {position.kind ? `${position.kind} · ${position.group_name}` : position.group_name}
          </Badge>
          {position.head && (
            <Badge size="xs" variant="light" color="orange">
              {t('people.inbox.head')}
            </Badge>
          )}
          {position.title && <Text size="sm">{position.title}</Text>}
        </Group>
      ))}
    </Stack>
  );
}
