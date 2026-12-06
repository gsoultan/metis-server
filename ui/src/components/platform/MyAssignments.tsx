import { Button, Group, Paper, Stack, Text, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useNavigate } from '@tanstack/react-router';

import { openAssignments } from '../../domain/platform';
import { useEndAssignment, useMyAssignments } from '../../hooks/usePlatform';
import { useTranslation } from '../../i18n/context';
import { useSwitchOrganization } from '../../hooks/useOrganization';

/**
 * The organizations the signed-in member of the team has assigned themselves
 * to, still open: each with its role and end, to go into or to leave. Nothing
 * when there are none.
 */
export function MyAssignments() {
  const { t, locale } = useTranslation();
  const { data } = useMyAssignments();
  const leave = useEndAssignment();
  const switchOrganization = useSwitchOrganization();
  const navigate = useNavigate();
  const open = openAssignments(data ?? [], new Date());

  if (open.length === 0) return null;

  const end = async (id: string, name: string) => {
    try {
      await leave.mutateAsync(id);
      notifications.show({ color: 'green', message: t('platform.leave.done', { name }) });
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
    <Paper p="xl" radius="lg" withBorder shadow="sm">
      <Title order={4} mb="md">
        {t('platform.mine.title')}
      </Title>
      <Stack gap="sm">
        {open.map((a) => (
          <Group key={a.id} justify="space-between" wrap="nowrap">
            <Stack gap={2}>
              <Text fw={600}>{a.organization_name || a.organization_id}</Text>
              <Text size="xs" c="dimmed">
                {t('platform.mine.line', {
                  role: t(`platform.role.${a.role}`),
                  until: new Date(a.expires_at).toLocaleString(locale),
                })}
              </Text>
            </Stack>
            <Group gap="xs" wrap="nowrap">
              <Button size="xs" variant="light" onClick={() => {
                  switchOrganization(a.organization_id);
                  void navigate({ to: '/' });
                }}>
                {t('platform.mine.go')}
              </Button>
              <Button
                size="xs"
                variant="default"
                loading={leave.isPending && leave.variables === a.organization_id}
                onClick={() => void end(a.organization_id, a.organization_name ?? '')}
              >
                {t('platform.leave')}
              </Button>
            </Group>
          </Group>
        ))}
      </Stack>
    </Paper>
  );
}
