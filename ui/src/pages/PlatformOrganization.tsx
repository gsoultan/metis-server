import { Anchor, Badge, Button, Code, Group, Paper, SimpleGrid, Stack, Table, Text, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { Link, useNavigate } from '@tanstack/react-router';
import { ArrowLeft, Building2, DoorOpen, LogIn, Pause, Play, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { useState } from 'react';

import { PageHeader } from '../components/PageHeader';
import { PlatformAdminOnly } from '../components/access/PlatformAdminOnly';
import { Figure } from '../components/platform/Figure';
import {
  AddAdministratorDialog,
  AssignMyselfDialog,
  DeleteOrganizationDialog,
  SuspendDialog,
} from '../components/platform/OrganizationDialogs';
import { EmptyState, ErrorState, TableLoadingState } from '../components/state';
import { assignmentInto, assignmentOpen, type PlatformOrganization as Organization } from '../domain/platform';
import { platformAdminRefusal } from '../domain/platformAdmin';
import {
  useEndAssignment,
  useMyAssignments,
  useOrganizationAccess,
  usePlatformOrganizations,
  usePlatformOverview,
  useReactivateOrganization,
} from '../hooks/usePlatform';
import { useTranslation } from '../i18n/context';

/**
 * One organization as the platform team sees it from Global: what it holds,
 * who of the team was let into it and why, and the danger zone. Its processes
 * and tasks stay closed until a member of the team assigns themselves.
 */
export function PlatformOrganization({ organizationId }: { organizationId: string }) {
  const { t } = useTranslation();
  const { data: organizations, error, isLoading, refetch } = usePlatformOrganizations();
  const refusal = platformAdminRefusal(error?.message);
  const organization = organizations?.find((o) => o.id === organizationId);

  if (!organization) {
    return (
      <Stack gap="xl">
        <BackLink />
        <PageHeader title={t('page.platformOrganizations.title')} description={t('page.platformOrganizations.subtitle')} />
        {refusal !== null ? (
          <PlatformAdminOnly refusal={refusal} />
        ) : isLoading ? (
          <TableLoadingState rows={4} columns={2} />
        ) : error !== null ? (
          <ErrorState error={error} action={t('platform.organizations.loadAction')} onRetry={() => void refetch()} />
        ) : (
          <EmptyState icon={Building2} title={t('platform.organization.missing')} description={t('platform.organization.missingBody')} />
        )}
      </Stack>
    );
  }
  return <Known organization={organization} />;
}

function BackLink() {
  const { t } = useTranslation();
  return (
    <Anchor component={Link} to="/platform/organizations" size="sm">
      <Group gap={6} wrap="nowrap">
        <ArrowLeft size={14} aria-hidden />
        {t('platform.organization.back')}
      </Group>
    </Anchor>
  );
}

function Known({ organization }: { organization: Organization }) {
  const { t, locale } = useTranslation();
  const navigate = useNavigate();
  const overview = usePlatformOverview();
  const access = useOrganizationAccess(organization.id);
  const mine = useMyAssignments();
  const reactivate = useReactivateOrganization();
  const leave = useEndAssignment();
  const [adding, setAdding] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [suspending, setSuspending] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const usage = overview.data?.organizations.find((o) => o.id === organization.id);
  const now = new Date();
  const assigned = assignmentInto(mine.data ?? [], organization.id, now);
  const when = (iso: string) => new Date(iso).toLocaleString(locale);
  const suspended = !!organization.suspended_at;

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

  return (
    <Stack gap="xl">
      <BackLink />
      <PageHeader
        title={organization.name}
        description={organization.description || t('platform.organization.subtitle')}
        actions={
          <Group gap="sm">
            <Button variant="default" leftSection={<UserPlus size={16} />} onClick={() => setAdding(true)}>
              {t('platform.addAdmin.button')}
            </Button>
            {assigned ? (
              <Button
                variant="default"
                leftSection={<DoorOpen size={16} />}
                loading={leave.isPending}
                onClick={() => void run(() => leave.mutateAsync(organization.id), t('platform.leave.done', { name: organization.name }))}
              >
                {t('platform.leave')}
              </Button>
            ) : (
              <Button leftSection={<LogIn size={16} />} disabled={suspended} onClick={() => setAssigning(true)}>
                {t('platform.assign.button')}
              </Button>
            )}
          </Group>
        }
      />

      <Paper p="xl" radius="lg" withBorder shadow="sm">
        <Group justify="space-between" mb="md">
          <Title order={4}>{t('platform.organization.overview')}</Title>
          <Group gap={6} wrap="nowrap">
            <Badge size="xs" circle color={suspended ? 'orange' : 'green'} aria-hidden> </Badge>
            <Text size="sm">{suspended ? t('platform.status.suspended') : t('platform.status.active')}</Text>
          </Group>
        </Group>
        <SimpleGrid cols={{ base: 2, sm: 3, lg: 5 }} spacing="md">
          <Figure label={t('platform.column.administrators')} value={usage?.administrators ?? '—'} />
          <Figure label={t('platform.column.members')} value={usage?.members ?? '—'} />
          <Figure label={t('platform.column.projects')} value={usage?.projects ?? '—'} />
          <Figure label={t('platform.column.running')} value={usage?.running_processes ?? '—'} />
          <Figure label={t('platform.column.waiting')} value={usage?.waiting_tasks ?? '—'} />
        </SimpleGrid>
        <Group gap="xs" mt="md">
          <Text size="xs" c="dimmed">
            {t('platform.organization.id')}
          </Text>
          <Code>{organization.id}</Code>
          <Text size="xs" c="dimmed">
            {t('platform.createdOn', { date: new Date(organization.created_at).toLocaleDateString(locale) })}
          </Text>
        </Group>
        {suspended && (
          <Text size="sm" mt="md">
            {t('platform.organization.suspendedBecause', {
              by: organization.suspended_by || '—',
              date: when(organization.suspended_at ?? ''),
              reason: organization.suspension_reason || '—',
            })}
          </Text>
        )}
      </Paper>

      <Paper p="xl" radius="lg" withBorder shadow="sm">
        <Title order={4} mb="xs">
          {t('platform.access.title')}
        </Title>
        <Text size="sm" c="dimmed" mb="md">
          {t('platform.access.body')}
        </Text>
        {access.isLoading ? (
          <TableLoadingState rows={3} columns={5} />
        ) : access.error ? (
          <ErrorState error={access.error} action={t('platform.access.loadAction')} onRetry={() => void access.refetch()} size="sm" />
        ) : (access.data ?? []).length === 0 ? (
          <EmptyState icon={ShieldCheck} title={t('platform.access.none')} size="sm" />
        ) : (
          <Table verticalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t('platform.access.who')}</Table.Th>
                <Table.Th>{t('platform.access.role')}</Table.Th>
                <Table.Th>{t('platform.access.reason')}</Table.Th>
                <Table.Th>{t('platform.access.from')}</Table.Th>
                <Table.Th>{t('platform.access.until')}</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {(access.data ?? []).map((a) => (
                <Table.Tr key={a.id}>
                  <Table.Td>
                    <Text fw={600}>{a.username || a.account_id}</Text>
                  </Table.Td>
                  <Table.Td>{t(`platform.role.${a.role}`)}</Table.Td>
                  <Table.Td>
                    <Text size="sm">{a.reason}</Text>
                  </Table.Td>
                  <Table.Td>{when(a.assigned_at)}</Table.Td>
                  <Table.Td>
                    {assignmentOpen(a, now) ? (
                      when(a.expires_at)
                    ) : (
                      <Text size="sm" c="dimmed">
                        {t('platform.access.ended', { date: when(a.ended_at ?? a.expires_at) })}
                      </Text>
                    )}
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
      </Paper>

      <Paper p="xl" radius="lg" withBorder shadow="sm">
        <Title order={4} mb="md" c="red">
          {t('platform.danger.title')}
        </Title>
        <Stack gap="lg">
          <Group justify="space-between" wrap="nowrap" align="flex-start">
            <Stack gap={2}>
              <Text fw={600}>{suspended ? t('platform.reactivate.button') : t('platform.suspend.button')}</Text>
              <Text size="sm" c="dimmed">
                {suspended ? t('platform.danger.reactivateBody') : t('platform.suspend.body')}
              </Text>
            </Stack>
            {suspended ? (
              <Button
                variant="default"
                leftSection={<Play size={16} />}
                loading={reactivate.isPending}
                onClick={() =>
                  void run(() => reactivate.mutateAsync(organization.id), t('platform.reactivate.done', { name: organization.name }))
                }
              >
                {t('platform.reactivate.button')}
              </Button>
            ) : (
              <Button color="orange" variant="light" leftSection={<Pause size={16} />} onClick={() => setSuspending(true)}>
                {t('platform.suspend.button')}
              </Button>
            )}
          </Group>
          <Group justify="space-between" wrap="nowrap" align="flex-start">
            <Stack gap={2}>
              <Text fw={600}>{t('platform.delete.button')}</Text>
              <Text size="sm" c="dimmed">
                {t('platform.danger.deleteBody')}
              </Text>
            </Stack>
            <Button color="red" variant="light" leftSection={<Trash2 size={16} />} onClick={() => setDeleting(true)}>
              {t('platform.delete.button')}
            </Button>
          </Group>
        </Stack>
      </Paper>

      <AddAdministratorDialog organization={adding ? organization : null} onClose={() => setAdding(false)} />
      <AssignMyselfDialog organization={assigning ? organization : null} onClose={() => setAssigning(false)} />
      <SuspendDialog organization={suspending ? organization : null} onClose={() => setSuspending(false)} />
      <DeleteOrganizationDialog
        organization={deleting ? organization : null}
        onClose={() => setDeleting(false)}
        onDeleted={() => void navigate({ to: '/platform/organizations' })}
      />
    </Stack>
  );
}
