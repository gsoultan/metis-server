import { ActionIcon, Anchor, Badge, Button, Group, Menu, Paper, SegmentedControl, SimpleGrid, Stack, Table, Text, TextInput } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { Link } from '@tanstack/react-router';
import { Building2, DoorOpen, LogIn, MoreHorizontal, Pause, Play, Plus, Search, Trash2, UserPlus } from 'lucide-react';
import { useMemo, useState } from 'react';

import { PageHeader } from '../components/PageHeader';
import { PlatformAdminOnly } from '../components/access/PlatformAdminOnly';
import { Figure } from '../components/platform/Figure';
import {
  AddAdministratorDialog,
  AssignMyselfDialog,
  DeleteOrganizationDialog,
  NewOrganizationDialog,
  SuspendDialog,
} from '../components/platform/OrganizationDialogs';
import { EmptyState, ErrorState, TableLoadingState } from '../components/state';
import {
  assignmentInto,
  filterOrganizations,
  needsAdministrator,
  organizationRows,
  organizationTotals,
  type OrganizationFilter,
  type PlatformOrganization,
} from '../domain/platform';
import { platformAdminRefusal } from '../domain/platformAdmin';
import {
  useEndAssignment,
  useMyAssignments,
  usePlatformOrganizations,
  usePlatformOverview,
  useReactivateOrganization,
} from '../hooks/usePlatform';
import { useTranslation } from '../i18n/context';

/**
 * Every organization on the installation, for the platform team in Global:
 * what each holds, and what the team does to one without joining it — give it
 * an administrator, suspend it, delete it, or assign themselves to look inside.
 */
export function PlatformOrganizations() {
  const { t, locale } = useTranslation();
  const { data: organizations, error, isLoading, refetch } = usePlatformOrganizations();
  const overview = usePlatformOverview();
  const mine = useMyAssignments();
  const reactivate = useReactivateOrganization();
  const leave = useEndAssignment();
  const [filter, setFilter] = useState<OrganizationFilter>('all');
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [addingTo, setAddingTo] = useState<PlatformOrganization | null>(null);
  const [assigningTo, setAssigningTo] = useState<PlatformOrganization | null>(null);
  const [suspending, setSuspending] = useState<PlatformOrganization | null>(null);
  const [deleting, setDeleting] = useState<PlatformOrganization | null>(null);
  const refusal = platformAdminRefusal(error?.message);

  const rows = useMemo(
    () => organizationRows(organizations ?? [], overview.data?.organizations ?? []),
    [organizations, overview.data],
  );
  const shown = filterOrganizations(rows, filter, search);
  const totals = organizationTotals(rows);
  const now = new Date();
  const dateOf = (iso: string) => new Date(iso).toLocaleDateString(locale);

  const run = async (work: () => Promise<unknown>, success: string) => {
    try {
      await work();
      notifications.show({ color: 'green', message: success });
    } catch (err) {
      notifications.show({
        color: 'red',
        title: t('platform.failed'),
        message: err instanceof Error ? err.message : String(err),
        autoClose: false,
      });
    }
  };

  const header = (
    <PageHeader
      title={t('page.platformOrganizations.title')}
      description={t('page.platformOrganizations.subtitle')}
      actions={
        refusal === null && (
          <Button leftSection={<Plus size={16} />} onClick={() => setCreating(true)}>
            {t('platform.create.button')}
          </Button>
        )
      }
    />
  );

  if (refusal !== null) {
    return (
      <Stack gap="xl">
        {header}
        <PlatformAdminOnly refusal={refusal} />
      </Stack>
    );
  }

  return (
    <Stack gap="xl">
      {header}

      <Paper p="xl" radius="lg" withBorder shadow="sm">
        <SimpleGrid cols={{ base: 2, sm: 3, lg: 6 }} spacing="md">
          <Figure label={t('platform.totals.organizations')} value={totals.organizations} />
          <Figure label={t('platform.totals.suspended')} value={totals.suspended} />
          <Figure label={t('platform.totals.members')} value={totals.members} />
          <Figure label={t('platform.totals.projects')} value={totals.projects} />
          <Figure label={t('platform.totals.running')} value={totals.runningProcesses} />
          <Figure label={t('platform.totals.waiting')} value={totals.waitingTasks} />
        </SimpleGrid>
      </Paper>

      <Paper p="xl" radius="lg" withBorder shadow="sm">
        <Group justify="space-between" mb="md">
          <TextInput
            aria-label={t('platform.search')}
            placeholder={t('platform.search')}
            leftSection={<Search size={16} />}
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
          />
          <SegmentedControl
            aria-label={t('platform.filter')}
            value={filter}
            onChange={(v) => setFilter(v as OrganizationFilter)}
            data={[
              { value: 'all', label: t('platform.filter.all') },
              { value: 'active', label: t('platform.filter.active') },
              { value: 'suspended', label: t('platform.filter.suspended') },
              { value: 'needsAdmin', label: t('platform.filter.needsAdmin') },
            ]}
          />
        </Group>

        {isLoading ? (
          <TableLoadingState rows={5} columns={7} />
        ) : error !== null ? (
          <ErrorState error={error} action={t('platform.organizations.loadAction')} onRetry={() => void refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={Building2}
            title={t('platform.organizations.none')}
            description={t('platform.organizations.noneBody')}
            action={
              <Button leftSection={<Plus size={16} />} onClick={() => setCreating(true)}>
                {t('platform.create.button')}
              </Button>
            }
          />
        ) : shown.length === 0 ? (
          <EmptyState variant="filtered" icon={Search} title={t('platform.organizations.noMatch')} size="sm" />
        ) : (
          <Table verticalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t('platform.column.organization')}</Table.Th>
                <Table.Th>{t('platform.column.administrators')}</Table.Th>
                <Table.Th>{t('platform.column.members')}</Table.Th>
                <Table.Th>{t('platform.column.projects')}</Table.Th>
                <Table.Th>{t('platform.column.running')}</Table.Th>
                <Table.Th>{t('platform.column.status')}</Table.Th>
                <Table.Th aria-label={t('platform.column.manage')} />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {shown.map((o) => {
                const assigned = assignmentInto(mine.data ?? [], o.id, now);
                return (
                  <Table.Tr key={o.id}>
                    <Table.Td>
                      <Anchor
                        fw={600}
                        renderRoot={(props) => <Link {...props} to="/platform/organizations/$organizationId" params={{ organizationId: o.id }} />}
                      >
                        {o.name}
                      </Anchor>
                      <Text size="xs" c="dimmed">
                        {o.suspended_at
                          ? t('platform.suspendedOn', { date: dateOf(o.suspended_at), by: o.suspended_by || '—' })
                          : t('platform.createdOn', { date: dateOf(o.created_at) })}
                      </Text>
                    </Table.Td>
                    <Table.Td>
                      {needsAdministrator(o) ? (
                        <Badge color="orange" variant="light" size="sm">
                          {t('platform.noAdmin')}
                        </Badge>
                      ) : (
                        (o.usage?.administrators ?? '—')
                      )}
                    </Table.Td>
                    <Table.Td>{o.usage?.members ?? '—'}</Table.Td>
                    <Table.Td>{o.usage?.projects ?? '—'}</Table.Td>
                    <Table.Td>{o.usage?.running_processes ?? '—'}</Table.Td>
                    <Table.Td>
                      <Group gap={6} wrap="nowrap">
                        <Badge size="xs" circle color={o.suspended_at ? 'orange' : 'green'} aria-hidden> </Badge>
                        <Text size="sm">{o.suspended_at ? t('platform.status.suspended') : t('platform.status.active')}</Text>
                        {assigned && (
                          <Badge variant="light" size="sm">
                            {t('platform.assignedBadge')}
                          </Badge>
                        )}
                      </Group>
                    </Table.Td>
                    <Table.Td>
                      <Menu position="bottom-end" shadow="md" width={240}>
                        <Menu.Target>
                          <ActionIcon variant="subtle" color="gray" aria-label={t('platform.more', { name: o.name })}>
                            <MoreHorizontal size={16} />
                          </ActionIcon>
                        </Menu.Target>
                        <Menu.Dropdown>
                          {assigned ? (
                            <Menu.Item
                              leftSection={<DoorOpen size={14} />}
                              onClick={() => void run(() => leave.mutateAsync(o.id), t('platform.leave.done', { name: o.name }))}
                            >
                              {t('platform.leave')}
                            </Menu.Item>
                          ) : (
                            <Menu.Item leftSection={<LogIn size={14} />} disabled={!!o.suspended_at} onClick={() => setAssigningTo(o)}>
                              {t('platform.assign.button')}
                            </Menu.Item>
                          )}
                          <Menu.Item leftSection={<UserPlus size={14} />} onClick={() => setAddingTo(o)}>
                            {t('platform.addAdmin.button')}
                          </Menu.Item>
                          {o.suspended_at ? (
                            <Menu.Item
                              leftSection={<Play size={14} />}
                              onClick={() => void run(() => reactivate.mutateAsync(o.id), t('platform.reactivate.done', { name: o.name }))}
                            >
                              {t('platform.reactivate.button')}
                            </Menu.Item>
                          ) : (
                            <Menu.Item leftSection={<Pause size={14} />} onClick={() => setSuspending(o)}>
                              {t('platform.suspend.button')}
                            </Menu.Item>
                          )}
                          <Menu.Divider />
                          <Menu.Item color="red" leftSection={<Trash2 size={14} />} onClick={() => setDeleting(o)}>
                            {t('platform.delete.button')}
                          </Menu.Item>
                        </Menu.Dropdown>
                      </Menu>
                    </Table.Td>
                  </Table.Tr>
                );
              })}
            </Table.Tbody>
          </Table>
        )}
      </Paper>

      <NewOrganizationDialog opened={creating} onClose={() => setCreating(false)} />
      <AddAdministratorDialog organization={addingTo} onClose={() => setAddingTo(null)} />
      <AssignMyselfDialog organization={assigningTo} onClose={() => setAssigningTo(null)} />
      <SuspendDialog organization={suspending} onClose={() => setSuspending(null)} />
      <DeleteOrganizationDialog organization={deleting} onClose={() => setDeleting(null)} />
    </Stack>
  );
}
