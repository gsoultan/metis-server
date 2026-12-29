import { Badge, Button, Card, Group, Stack, Table, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { Fragment } from 'react';

import { linkSentence, personName, type OrganizationPerson, type PositionsElsewhere } from '../../domain/organizationPeople';
import { useUnlinkSharedPerson } from '../../hooks/useOrganizationPeople';
import classes from './SharedPersonRecord.module.css';

const formatDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

function Facts({ rows }: { rows: [string, string | undefined][] }) {
  return (
    <div className={classes.facts}>
      {rows.map(([label, value]) => (
        <Fragment key={label}>
          <Text size="sm" c="dimmed">{label}</Text>
          <Text size="sm" ff={label.endsWith('ID') ? 'monospace' : undefined}>{value || '—'}</Text>
        </Fragment>
      ))}
    </div>
  );
}

/**
 * Somebody another organization shares with this one: what this
 * organization recorded to find them, which is its own to change, beside
 * who they are at home, which only their home changes.
 */
export function SharedPersonRecord({ person, canUnlink }: { person: OrganizationPerson; canUnlink: boolean }) {
  const unlink = useUnlinkSharedPerson();
  const home = person.shared_from?.name ?? 'their home organization';
  const link = person.link;
  const linked = !!(link?.external_id || link?.email);
  return (
    <Stack gap="sm">
      <Card withBorder padding="md">
        <Stack gap="xs">
          <Text size="xs" fw={700} tt="uppercase" c="dimmed">In your organization · yours to change</Text>
          <Facts rows={[['Your ID', link?.external_id], ['Email', link?.email]]} />
          <Text size="xs" c="dimmed">
            Your imports find them by this ID, then by this email. Your organization&apos;s email goes to this address.
          </Text>
        </Stack>
      </Card>
      <Card withBorder padding="md" className={classes.home}>
        <Stack gap="xs">
          <Text size="xs" fw={700} tt="uppercase" c="dimmed">{`Home record · ${home}, read only`}</Text>
          <Facts rows={[['Username', person.username], ['Email', person.email]]} />
          <Text size="xs" c="dimmed">{`Only ${home} changes these. Your import never does. Their positions there and in other organizations are not shown here.`}</Text>
        </Stack>
      </Card>
      <Card withBorder padding="md">
        <Stack gap="xs">
          <Text size="xs" fw={700} tt="uppercase" c="dimmed">Link</Text>
          <Text size="sm">{linkSentence(link, formatDate)}</Text>
          {canUnlink && linked && (
            <Group>
              <Button
                variant="default"
                size="xs"
                loading={unlink.isPending}
                onClick={() =>
                  unlink.mutate(person.id, {
                    onSuccess: () =>
                      notifications.show({
                        title: 'Unlinked',
                        message: `Your next import asks again whether a row is ${personName(person)}.`,
                        color: 'teal',
                      }),
                  })
                }
              >
                Unlink
              </Button>
            </Group>
          )}
        </Stack>
      </Card>
    </Stack>
  );
}

/** A person's positions in the organizations their home shares them with, read only. */
export function PositionsElsewhereList({ elsewhere }: { elsewhere: PositionsElsewhere[] }) {
  return (
    <Stack gap="xs">
      <Text fw={600} size="sm">All positions in other organizations</Text>
      {elsewhere.map((place) => (
        <Card key={place.organization.id} withBorder padding="sm">
          <Stack gap={6}>
            <Group justify="space-between" wrap="nowrap">
              <Group gap={6}>
                <Text size="sm" fw={700}>{place.organization.name}</Text>
                <Badge size="xs" variant="light" color="cyan">Shared</Badge>
              </Group>
              <Text size="xs" c="dimmed">{[place.external_id && `ID ${place.external_id}`, place.email].filter(Boolean).join(' · ')}</Text>
            </Group>
            {place.positions.length === 0 ? (
              <Text size="sm" c="dimmed">No position there yet.</Text>
            ) : (
              <Table verticalSpacing={4} fz="sm">
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Unit</Table.Th>
                    <Table.Th>Title</Table.Th>
                    <Table.Th>From</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {place.positions.map((position) => (
                    <Table.Tr key={position.group_id}>
                      <Table.Td>
                        <Group gap={6} wrap="nowrap">
                          <Text size="sm">{position.group_name}</Text>
                          {position.head && <Badge size="xs" variant="light" color="orange">Head</Badge>}
                          {position.main && <Badge size="xs" variant="light">Main</Badge>}
                        </Group>
                      </Table.Td>
                      <Table.Td>{position.title || '—'}</Table.Td>
                      <Table.Td c="dimmed">{position.from_directory ? 'Their directory' : 'Added by hand'}</Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            )}
          </Stack>
        </Card>
      ))}
      <Text size="xs" c="dimmed">Only each of those organizations changes its own. They do not see each other&apos;s.</Text>
    </Stack>
  );
}
