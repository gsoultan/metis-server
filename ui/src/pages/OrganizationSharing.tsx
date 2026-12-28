import { Badge, Button, Card, Group, Modal, Stack, Table, Text, Tooltip } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { Share2 } from 'lucide-react';
import { useState } from 'react';

import { PageHeader } from '../components/PageHeader';
import { UnitSharesCard } from '../components/organizationPeople/UnitSharesCard';
import { EmptyState, ErrorState, TableLoadingState } from '../components/state';
import { hasRole } from '../domain/access';
import { personName, shareEndingMessage, type PersonShare, type ShareEnding } from '../domain/organizationPeople';
import { PRIVILEGED_ROLE } from '../domain/roles';
import { useAcceptPersonShare, useEndPersonShare, usePersonShares } from '../hooks/useOrganizationPeople';
import { useViewerAccess } from '../hooks/useViewerAccess';
import { useTranslation } from '../i18n/context';

const COLUMNS = 4;

const formatDate = (value?: string) => (value ? new Date(value).toLocaleDateString() : '—');

/**
 * The people this organization shares with others, and the people others
 * share with it.
 *
 * A share waits until the receiving organization accepts it; only then can that
 * organization give the person work. Either side can end it, and ending it
 * takes nothing from the person's home organization.
 */
export function OrganizationSharing() {
  const { t } = useTranslation();
  const access = useViewerAccess();
  const isAdmin = hasRole(access, PRIVILEGED_ROLE);
  const { data, isLoading, error, refetch } = usePersonShares();
  const accept = useAcceptPersonShare();
  const end = useEndPersonShare();
  // The share being ended, with what ending it would take, read by a dry run first.
  const [ending, setEnding] = useState<ShareEnding | null>(null);

  if (error) {
    return <ErrorState error={error} action="load the people this organization shares" onRetry={() => refetch()} />;
  }

  const incoming = data?.incoming ?? [];
  const outgoing = data?.outgoing ?? [];

  const askToEnd = (share: PersonShare) =>
    end.mutate({ shareId: share.id, dryRun: true }, { onSuccess: (preview) => setEnding(preview) });

  const shareRows = (shares: PersonShare[], side: 'incoming' | 'outgoing') =>
    shares.map((share) => {
      const name = personName(share.person);
      const other = side === 'incoming' ? share.from : share.to;
      const waiting = !share.accepted_at;
      return (
        <Table.Tr key={share.id}>
          <Table.Td>
            <Stack gap={0}>
              <Text size="sm" fw={600}>{name}</Text>
              <Text size="xs" c="dimmed" ff="monospace">{share.person.username}</Text>
              {share.unit && <Text size="xs" c="dimmed">Through the unit {share.unit.name}</Text>}
            </Stack>
          </Table.Td>
          <Table.Td><Text size="sm">{other.name}</Text></Table.Td>
          <Table.Td>
            <Stack gap={2}>
              <Badge size="sm" variant="light" color={waiting ? 'yellow' : 'green'}>
                {waiting ? (side === 'incoming' ? 'Waiting for you' : 'Waiting for them') : 'Accepted'}
              </Badge>
              <Text size="xs" c="dimmed">
                {waiting ? `Shared ${formatDate(share.shared_at)} by ${share.shared_by}` : `Accepted ${formatDate(share.accepted_at)}`}
              </Text>
            </Stack>
          </Table.Td>
          <Table.Td ta="right">
            {isAdmin && (
              <Group gap="xs" justify="flex-end" wrap="nowrap">
                {side === 'incoming' && waiting && (
                  <Button
                    size="xs"
                    loading={accept.isPending && accept.variables === share.id}
                    onClick={() =>
                      accept.mutate(share.id, {
                        onSuccess: () =>
                          notifications.show({ title: 'Accepted', message: `Projects here can now give ${name} work.`, color: 'teal' }),
                      })
                    }
                  >
                    Accept
                  </Button>
                )}
                {share.unit ? (
                  <Tooltip label={`Shared through ${share.unit.name}: take them out of it, or end the unit's share below`} multiline w={240}>
                    <Button size="xs" variant="default" disabled>End</Button>
                  </Tooltip>
                ) : (
                  <Button
                    size="xs"
                    variant="default"
                    loading={end.isPending && end.variables?.shareId === share.id && end.variables.dryRun}
                    onClick={() => askToEnd(share)}
                  >
                    {waiting && side === 'incoming' ? 'Decline' : 'End'}
                  </Button>
                )}
              </Group>
            )}
          </Table.Td>
        </Table.Tr>
      );
    });

  const table = (shares: PersonShare[], side: 'incoming' | 'outgoing') => (
    <Table.ScrollContainer minWidth={720}>
      <Table verticalSpacing="sm" highlightOnHover>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Person</Table.Th>
            <Table.Th>{side === 'incoming' ? 'Shared by' : 'Shared with'}</Table.Th>
            <Table.Th>Standing</Table.Th>
            <Table.Th ta="right">Actions</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>{shareRows(shares, side)}</Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );

  return (
    <Stack gap="xl">
      <PageHeader title={t('page.organizationSharing.title')} description={t('page.organizationSharing.subtitle')} />

      <Card withBorder radius="lg" p={0}>
        <Group p="md" justify="space-between">
          <Text fw={600} size="sm">Shared with this organization</Text>
          {incoming.length > 0 && <Text size="xs" c="dimmed">{incoming.length === 1 ? '1 person' : `${incoming.length} people`}</Text>}
        </Group>
        {isLoading && <TableLoadingState columns={COLUMNS} />}
        {!isLoading && incoming.length === 0 && (
          <EmptyState icon={Share2} title="Nobody shared with you" description="When another organization shares one of its people, they wait here until you accept." />
        )}
        {!isLoading && incoming.length > 0 && table(incoming, 'incoming')}
      </Card>

      <Card withBorder radius="lg" p={0}>
        <Group p="md" justify="space-between">
          <Text fw={600} size="sm">Shared by this organization</Text>
          {outgoing.length > 0 && <Text size="xs" c="dimmed">{outgoing.length === 1 ? '1 person' : `${outgoing.length} people`}</Text>}
        </Group>
        {isLoading && <TableLoadingState columns={COLUMNS} />}
        {!isLoading && outgoing.length === 0 && (
          <EmptyState icon={Share2} title="You share nobody" description="Share one of your people from the People page, and they wait here until the other organization accepts." />
        )}
        {!isLoading && outgoing.length > 0 && table(outgoing, 'outgoing')}
      </Card>

      <UnitSharesCard isAdmin={isAdmin} />

      <Modal
        opened={ending !== null}
        onClose={() => setEnding(null)}
        radius="md"
        title={<Text fw={700}>{ending?.share.accepted_at ? 'End the share' : 'Withdraw the share'}</Text>}
      >
        {ending && (
          <Stack gap="md">
            <Text size="sm">{shareEndingMessage(ending)}</Text>
            <Text size="sm" c="dimmed">Completed tasks keep their history.</Text>
            <Group justify="flex-end">
              <Button variant="default" onClick={() => setEnding(null)}>Cancel</Button>
              <Button
                color="red"
                loading={end.isPending && end.variables?.dryRun === false}
                onClick={() =>
                  end.mutate(
                    { shareId: ending.share.id, dryRun: false },
                    {
                      onSuccess: () => {
                        notifications.show({ title: 'Ended', message: `${personName(ending.share.person)} is no longer shared with ${ending.share.to.name}.`, color: 'teal' });
                        setEnding(null);
                      },
                    },
                  )
                }
              >
                End share
              </Button>
            </Group>
          </Stack>
        )}
      </Modal>
    </Stack>
  );
}
