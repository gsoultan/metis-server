import { Alert, Badge, Button, Card, Group, Modal, Stack, Table, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { Network, TriangleAlert } from 'lucide-react';
import { useState } from 'react';

import { peopleCount, unitShareEndingMessage, type UnitShare, type UnitShareEnding } from '../../domain/unitShares';
import { useAcceptUnitShare, useEndUnitShare, useUnitShares } from '../../hooks/useOrganizationPeople';
import { EmptyState, ErrorState, TableLoadingState } from '../state';

const COLUMNS = 5;

const formatDate = (value?: string) => (value ? new Date(value).toLocaleDateString() : '—');

/**
 * The units this organization shares with others, and the units others share
 * with it. A unit share stands for everybody in the unit, now and later.
 */
export function UnitSharesCard({ isAdmin }: { isAdmin: boolean }) {
  const { data, isLoading, error, refetch } = useUnitShares();
  const accept = useAcceptUnitShare();
  const end = useEndUnitShare();
  const [ending, setEnding] = useState<UnitShareEnding | null>(null);

  if (error) {
    return <ErrorState error={error} action="load the units this organization shares" onRetry={() => refetch()} />;
  }
  const incoming = data?.incoming ?? [];
  const outgoing = data?.outgoing ?? [];
  const askToEnd = (share: UnitShare) =>
    end.mutate({ shareId: share.id, dryRun: true }, { onSuccess: (preview) => setEnding(preview) });

  const row = (share: UnitShare, side: 'incoming' | 'outgoing') => {
    const waiting = !share.accepted_at;
    const other = side === 'incoming' ? share.from : share.to;
    const gaps = share.not_shared ?? [];
    return (
      <Table.Tr key={share.id}>
        <Table.Td>
          <Stack gap={4}>
            <Text size="sm" fw={600}>{share.unit.name}</Text>
            {gaps.length > 0 && (
              <Alert variant="light" color="yellow" p={6} icon={<TriangleAlert size={14} />}>
                <Text size="xs">
                  {gaps.length === 1 ? '1 person is' : `${gaps.length} people are`} not shared:{' '}
                  {gaps.map((gap) => gap.reason).join(' ')}
                </Text>
              </Alert>
            )}
          </Stack>
        </Table.Td>
        <Table.Td><Text size="sm">{other.name}</Text></Table.Td>
        <Table.Td><Text size="sm">{peopleCount(share.people)}</Text></Table.Td>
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
                      onSuccess: (accepted) =>
                        notifications.show({
                          title: 'Accepted',
                          message: `Projects here can now give work to everybody in ${accepted.unit.name}.`,
                          color: 'teal',
                        }),
                    })
                  }
                >
                  Accept
                </Button>
              )}
              <Button
                size="xs"
                variant="default"
                loading={end.isPending && end.variables?.shareId === share.id && end.variables.dryRun}
                onClick={() => askToEnd(share)}
              >
                {waiting && side === 'incoming' ? 'Decline' : 'End'}
              </Button>
            </Group>
          )}
        </Table.Td>
      </Table.Tr>
    );
  };

  const table = (shares: UnitShare[], side: 'incoming' | 'outgoing') => (
    <Table.ScrollContainer minWidth={760}>
      <Table verticalSpacing="sm" highlightOnHover>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Unit</Table.Th>
            <Table.Th>{side === 'incoming' ? 'Shared by' : 'Shared with'}</Table.Th>
            <Table.Th>People</Table.Th>
            <Table.Th>Standing</Table.Th>
            <Table.Th ta="right">Actions</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>{shares.map((share) => row(share, side))}</Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );

  const section = (title: string, shares: UnitShare[], side: 'incoming' | 'outgoing', empty: { title: string; description: string }) => (
    <Card withBorder radius="lg" p={0}>
      <Group p="md" justify="space-between">
        <Text fw={600} size="sm">{title}</Text>
        {shares.length > 0 && <Text size="xs" c="dimmed">{shares.length === 1 ? '1 unit' : `${shares.length} units`}</Text>}
      </Group>
      {isLoading && <TableLoadingState columns={COLUMNS} />}
      {!isLoading && shares.length === 0 && <EmptyState icon={Network} title={empty.title} description={empty.description} />}
      {!isLoading && shares.length > 0 && table(shares, side)}
    </Card>
  );

  return (
    <>
      {section('Units shared with this organization', incoming, 'incoming', {
        title: 'No units shared with you',
        description: 'When another organization shares a whole unit, it waits here until you accept. Accepting shares everybody in it.',
      })}
      {section('Units shared by this organization', outgoing, 'outgoing', {
        title: 'You share no units',
        description: 'Open one of your units and choose Share unit to share everybody in it at once.',
      })}
      <Modal
        opened={ending !== null}
        onClose={() => setEnding(null)}
        radius="md"
        title={<Text fw={700}>{ending?.share.accepted_at ? `End the share of ${ending.share.unit.name}` : `Withdraw ${ending?.share.unit.name}`}</Text>}
      >
        {ending && (
          <Stack gap="md">
            <Text size="sm">{unitShareEndingMessage(ending)}</Text>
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
                        notifications.show({ title: 'Ended', message: `${ending.share.unit.name} is no longer shared with ${ending.share.to.name}.`, color: 'teal' });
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
    </>
  );
}
