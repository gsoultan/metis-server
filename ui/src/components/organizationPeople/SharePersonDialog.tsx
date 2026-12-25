import { Button, Group, Modal, Select, Stack, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useState } from 'react';

import { personName, type OrganizationPerson } from '../../domain/organizationPeople';
import { useOrganizations } from '../../hooks/useOrganization';
import { useSharePerson } from '../../hooks/useOrganizationPeople';
import { useAppStore } from '../../store/useAppStore';

/**
 * Shares one of the organization's own people with another organization.
 *
 * Nothing changes there until that organization accepts. Only the person's
 * name, username and email cross; their groups and details stay here.
 */
export function SharePersonDialog({ person, onClose }: { person: OrganizationPerson | null; onClose: () => void }) {
  return (
    <Modal opened={person !== null} onClose={onClose} radius="md" title={<Text fw={700}>Share with another organization</Text>}>
      {person && <ShareForm key={person.id} person={person} onClose={onClose} />}
    </Modal>
  );
}

function ShareForm({ person, onClose }: { person: OrganizationPerson; onClose: () => void }) {
  const currentOrganizationId = useAppStore((state) => state.currentOrganizationId);
  const { data } = useOrganizations();
  const share = useSharePerson();
  const [to, setTo] = useState<string | null>(null);
  const name = personName(person);
  const options = (data?.organizations ?? [])
    .filter((organization) => organization.id !== currentOrganizationId)
    .map((organization) => ({ value: organization.id, label: organization.name }));

  return (
    <Stack gap="md">
      <Text size="sm">
        {`${name} stays one person with one sign-in. The other organization can give them work once it accepts, and they see those tasks beside their own.`}
      </Text>
      <Text size="sm" c="dimmed">
        Only their name, username and email cross. Their groups, details and reporting line stay here, and either side can end the share.
      </Text>
      {options.length === 0 ? (
        <Text size="sm" c="dimmed">There is no other organization you can share with.</Text>
      ) : (
        <Select
          label="Organization"
          placeholder="Choose an organization"
          data={options}
          value={to}
          onChange={setTo}
          searchable
          comboboxProps={{ withinPortal: true }}
        />
      )}
      <Group justify="flex-end">
        <Button variant="default" onClick={onClose}>Cancel</Button>
        <Button
          disabled={!to}
          loading={share.isPending}
          onClick={() => {
            if (!to) return;
            share.mutate(
              { personId: person.id, to },
              {
                onSuccess: (made) => {
                  notifications.show({
                    title: 'Shared',
                    message: `${name} is waiting for ${made.to.name} to accept.`,
                    color: 'teal',
                  });
                  onClose();
                },
              },
            );
          }}
        >
          Share
        </Button>
      </Group>
    </Stack>
  );
}
