import { Anchor, Badge, Button, Group, Stack, Text } from '@mantine/core';
import { Link } from '@tanstack/react-router';
import { Share2 } from 'lucide-react';
import { useState } from 'react';

import type { OrganizationGroup } from '../../domain/organizationPeople';
import { peopleCount } from '../../domain/unitShares';
import { useUnitShares } from '../../hooks/useOrganizationPeople';
import { ShareUnitDialog } from './ShareUnitDialog';

/** Which organizations a unit is shared with, and the way to share it with another. */
export function UnitSharingSection({ unit, canChange }: { unit: OrganizationGroup; canChange: boolean }) {
  const { data } = useUnitShares();
  const [sharing, setSharing] = useState(false);
  const shares = (data?.outgoing ?? []).filter((share) => share.unit.id === unit.id);

  return (
    <Stack gap="xs">
      <Group justify="space-between">
        <Text fw={600} size="sm">Shared with other organizations</Text>
        {canChange && (
          <Button size="xs" variant="light" leftSection={<Share2 size={14} />} onClick={() => setSharing(true)}>
            Share unit
          </Button>
        )}
      </Group>
      {shares.length === 0 ? (
        <Text size="sm" c="dimmed">Not shared. Share it to let another organization give work to everybody in it.</Text>
      ) : (
        shares.map((share) => (
          <Group key={share.id} gap="xs" wrap="nowrap">
            <Text size="sm" fw={500}>{share.to.name}</Text>
            <Badge size="sm" variant="light" color={share.accepted_at ? 'green' : 'yellow'}>
              {share.accepted_at ? 'Accepted' : 'Waiting for them'}
            </Badge>
            <Text size="xs" c="dimmed">{peopleCount(share.people)}</Text>
          </Group>
        ))
      )}
      {shares.length > 0 && (
        <Anchor component={Link} to="/organization/sharing" size="xs">Manage on the Sharing page</Anchor>
      )}
      <ShareUnitDialog
        unit={sharing ? unit : null}
        alreadySharedWith={shares.map((share) => share.to.id)}
        onClose={() => setSharing(false)}
      />
    </Stack>
  );
}
