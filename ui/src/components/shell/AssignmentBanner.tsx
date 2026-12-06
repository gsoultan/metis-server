import { Button, Group, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { ShieldCheck } from 'lucide-react';

import { assignmentInto } from '../../domain/platform';
import { useEndAssignment, useMyAssignments } from '../../hooks/usePlatform';
import { onTeam, usePlatformStanding } from '../../hooks/usePlatformStanding';
import { useTranslation } from '../../i18n/context';
import { useAppStore } from '../../store/useAppStore';

/**
 * Says so when a member of the platform team is working in an organization
 * through an assignment, rather than as one of its members: with which role,
 * until when, and a button to leave it now.
 */
export function AssignmentBanner() {
  const { t, locale } = useTranslation();
  const organizationId = useAppStore((state) => state.currentOrganizationId);
  const standing = usePlatformStanding();
  const team = onTeam(standing.data);
  const mine = useMyAssignments(team);
  const leave = useEndAssignment();
  const assignment = team && organizationId ? assignmentInto(mine.data ?? [], organizationId, new Date()) : undefined;

  if (!assignment) return null;

  const end = async () => {
    try {
      await leave.mutateAsync(assignment.organization_id);
      notifications.show({ color: 'green', message: t('platform.leave.done', { name: assignment.organization_name ?? '' }) });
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
    <Group
      role="status"
      gap="xs"
      px="xl"
      py={6}
      style={{ backgroundColor: 'light-dark(var(--mantine-color-blue-0), var(--mantine-color-dark-6))' }}
    >
      <ShieldCheck size={16} />
      <Text size="sm">
        {t('platform.banner', {
          name: assignment.organization_name ?? '',
          role: t(`platform.role.${assignment.role}`),
          until: new Date(assignment.expires_at).toLocaleString(locale),
        })}
      </Text>
      <Button size="compact-sm" variant="subtle" ml="auto" loading={leave.isPending} onClick={() => void end()}>
        {t('platform.leave')}
      </Button>
    </Group>
  );
}
