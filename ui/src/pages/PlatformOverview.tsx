import { Alert, Anchor, Badge, Group, Paper, Progress, SimpleGrid, Stack, Table, Text, Title } from '@mantine/core';
import { Link } from '@tanstack/react-router';
import { Building2, CircleAlert, Server } from 'lucide-react';

import { PageHeader } from '../components/PageHeader';
import { PlatformAdminOnly } from '../components/access/PlatformAdminOnly';
import { Figure } from '../components/platform/Figure';
import { MyAssignments } from '../components/platform/MyAssignments';
import { EmptyState, ErrorState, StatsLoadingState } from '../components/state';
import { durationLabel, machineStatus, roleLabel, statusColor } from '../domain/machines';
import { bytesLabel, overviewWarnings, percentOf, type OverviewWarning } from '../domain/platform';
import { platformAdminRefusal } from '../domain/platformAdmin';
import { usePlatformOverview } from '../hooks/usePlatform';
import { useTranslation } from '../i18n/context';

/**
 * The platform team's landing page in Global: the servers, the databases, the
 * background work, and how much of the installation each organization uses.
 * Asked again every 15 seconds.
 */
export function PlatformOverview() {
  const { t } = useTranslation();
  const { data, error, isLoading, refetch } = usePlatformOverview();
  const refusal = platformAdminRefusal(error?.message);
  const header = <PageHeader title={t('page.platformOverview.title')} description={t('page.platformOverview.subtitle')} />;

  if (refusal !== null) {
    return (
      <Stack gap="xl">
        {header}
        <PlatformAdminOnly refusal={refusal} />
      </Stack>
    );
  }

  const at = data ? new Date(data.at) : new Date();
  const warnings = data ? overviewWarnings(data) : [];

  return (
    <Stack gap="xl">
      {header}
      <MyAssignments />

      {isLoading ? (
        <StatsLoadingState count={4} />
      ) : error !== null || !data ? (
        <ErrorState error={error} action={t('platform.overview.loadAction')} onRetry={() => void refetch()} />
      ) : (
        <>
          {warnings.map((w) => (
            <Alert key={warningKey(w)} color="orange" icon={<CircleAlert size={18} />} title={warningTitle(w, t)}>
              {warningBody(w, t)}
            </Alert>
          ))}

          <Paper p="xl" radius="lg" withBorder shadow="sm">
            <Title order={4} mb="md">
              {t('platform.overview.servers')}
            </Title>
            {data.servers.length === 0 ? (
              <EmptyState icon={Server} title={t('servers.none')} size="sm" />
            ) : (
              <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="md">
                {data.servers.map((m) => {
                  const status = machineStatus(m, at);
                  const quiet = Math.max(0, Math.round((at.getTime() - new Date(m.last_seen_at).getTime()) / 1000));
                  const up = Math.max(0, Math.round((at.getTime() - new Date(m.started_at).getTime()) / 1000));
                  return (
                    <Paper key={m.id} p="md" radius="md" withBorder>
                      <Group justify="space-between" wrap="nowrap">
                        <Text fw={600}>{m.name}</Text>
                        <Group gap={6} wrap="nowrap">
                          <Badge size="xs" circle color={statusColor(status)} aria-hidden> </Badge>
                          <Text size="sm">
                            {status === 'running' ? t('servers.running') : t('servers.quiet', { ago: durationLabel(quiet) })}
                          </Text>
                        </Group>
                      </Group>
                      <Text size="sm" c="dimmed">
                        {roleLabel(m.role)} · {m.version || '—'}
                      </Text>
                      <Text size="xs" c="dimmed">
                        {t('servers.startedAgo', { ago: durationLabel(up) })}
                      </Text>
                    </Paper>
                  );
                })}
              </SimpleGrid>
            )}
          </Paper>

          <SimpleGrid cols={{ base: 1, md: 2 }} spacing="xl">
            <Paper p="xl" radius="lg" withBorder shadow="sm">
              <Title order={4} mb="md">
                {t('platform.overview.databases')}
              </Title>
              <Stack gap="md">
                {data.databases.map((d) => (
                  <Stack key={d.name} gap={4}>
                    <Group justify="space-between" wrap="nowrap">
                      <Text fw={600}>{d.name === 'main' ? t('platform.overview.mainDatabase') : d.name}</Text>
                      {!d.error && <Text size="sm">{bytesLabel(d.size_bytes)}</Text>}
                    </Group>
                    {d.error ? (
                      <Text size="sm" c="red">
                        {d.error}
                      </Text>
                    ) : (
                      <>
                        <Progress
                          value={percentOf(d.connections, d.max_connections)}
                          aria-label={t('platform.overview.connections', { used: d.connections, max: d.max_connections })}
                        />
                        <Text size="xs" c="dimmed">
                          {t('platform.overview.connections', { used: d.connections, max: d.max_connections })} ·{' '}
                          {t('platform.overview.pool', { used: d.pool_in_use, size: d.pool_size })}
                        </Text>
                      </>
                    )}
                  </Stack>
                ))}
              </Stack>
            </Paper>

            <Paper p="xl" radius="lg" withBorder shadow="sm">
              <Title order={4} mb="md">
                {t('platform.overview.jobs')}
              </Title>
              <SimpleGrid cols={3} spacing="md">
                <Figure label={t('platform.overview.jobsWaiting')} value={data.jobs.waiting} />
                <Figure label={t('platform.overview.jobsRunning')} value={data.jobs.running} />
                <Figure label={t('platform.overview.jobsFailed')} value={data.jobs.failed} />
              </SimpleGrid>
              {data.jobs.oldest_waiting_since && (
                <Text size="xs" c="dimmed" mt="md">
                  {t('platform.overview.oldestWaiting', {
                    ago: durationLabel(
                      Math.max(0, Math.round((at.getTime() - new Date(data.jobs.oldest_waiting_since).getTime()) / 1000)),
                    ),
                  })}
                </Text>
              )}
            </Paper>
          </SimpleGrid>

          <Paper p="xl" radius="lg" withBorder shadow="sm">
            <Title order={4} mb="md">
              {t('platform.overview.usage')}
            </Title>
            {data.organizations.length === 0 ? (
              <EmptyState icon={Building2} title={t('platform.organizations.none')} size="sm" />
            ) : (
              <Table verticalSpacing="sm">
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>{t('platform.column.organization')}</Table.Th>
                    <Table.Th>{t('platform.column.members')}</Table.Th>
                    <Table.Th>{t('platform.column.projects')}</Table.Th>
                    <Table.Th>{t('platform.column.running')}</Table.Th>
                    <Table.Th>{t('platform.column.waiting')}</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {data.organizations.map((o) => (
                    <Table.Tr key={o.id}>
                      <Table.Td>
                        <Group gap="xs" wrap="nowrap">
                          <Anchor
                            fw={600}
                            renderRoot={(props) => (
                              <Link {...props} to="/platform/organizations/$organizationId" params={{ organizationId: o.id }} />
                            )}
                          >
                            {o.name}
                          </Anchor>
                          {o.suspended && (
                            <Badge color="orange" variant="light" size="sm">
                              {t('platform.status.suspended')}
                            </Badge>
                          )}
                        </Group>
                      </Table.Td>
                      <Table.Td>{o.members}</Table.Td>
                      <Table.Td>{o.projects}</Table.Td>
                      <Table.Td>{o.running_processes}</Table.Td>
                      <Table.Td>{o.waiting_tasks}</Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            )}
          </Paper>
        </>
      )}
    </Stack>
  );
}

type T = (key: string, values?: Record<string, string | number>) => string;

function warningKey(w: OverviewWarning): string {
  return w.kind === 'jobs' ? 'jobs' : `${w.kind}:${w.name}`;
}

function warningTitle(w: OverviewWarning, t: T): string {
  switch (w.kind) {
    case 'database':
      return t('platform.warning.database', { name: w.name === 'main' ? t('platform.overview.mainDatabase') : w.name });
    case 'server':
      return t('platform.warning.server', { name: w.name, ago: durationLabel(w.quietSeconds) });
    case 'jobs':
      return t('platform.warning.jobs', { count: w.waiting, ago: durationLabel(w.seconds) });
  }
}

function warningBody(w: OverviewWarning, t: T): string {
  switch (w.kind) {
    case 'database':
      return w.error;
    case 'server':
      return t('platform.warning.serverBody');
    case 'jobs':
      return t('platform.warning.jobsBody');
  }
}
