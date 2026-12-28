import { Button, Group, List, Modal, Select, Stack, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useState } from 'react';

import type { OrganizationGroup } from '../../domain/organizationPeople';
import { useOrganizations } from '../../hooks/useOrganization';
import { useShareUnit } from '../../hooks/useOrganizationPeople';
import { useAppStore } from '../../store/useAppStore';

/**
 * Shares a whole unit with another organization, instead of its people one at a time.
 *
 * Nothing changes there until that organization accepts. From then on the share
 * follows the unit: whoever joins it, or a unit inside it, is shared, and whoever
 * leaves stops being shared.
 */
export function ShareUnitDialog({
  unit,
  alreadySharedWith,
  onClose,
}: {
  unit: OrganizationGroup | null;
  alreadySharedWith: string[];
  onClose: () => void;
}) {
  return (
    <Modal opened={unit !== null} onClose={onClose} radius="md" title={<Text fw={700}>Share {unit?.name} with another organization</Text>}>
      {unit && <ShareForm key={unit.id} unit={unit} alreadySharedWith={alreadySharedWith} onClose={onClose} />}
    </Modal>
  );
}

function ShareForm({ unit, alreadySharedWith, onClose }: { unit: OrganizationGroup; alreadySharedWith: string[]; onClose: () => void }) {
  const currentOrganizationId = useAppStore((state) => state.currentOrganizationId);
  const { data } = useOrganizations();
  const share = useShareUnit();
  const [to, setTo] = useState<string | null>(null);
  const options = (data?.organizations ?? [])
    .filter((organization) => organization.id !== currentOrganizationId && !alreadySharedWith.includes(organization.id))
    .map((organization) => ({ value: organization.id, label: organization.name }));

  return (
    <Stack gap="md">
      <Text size="sm">
        {`Everybody in ${unit.name} and the units inside it is shared in one step. Once the other organization accepts, it can give them work, and they see those tasks beside their own.`}
      </Text>
      <List size="sm" spacing={4}>
        <List.Item>People who join {unit.name} later are shared too.</List.Item>
        <List.Item>People who leave it stop being shared, unless you also shared them on their own.</List.Item>
        <List.Item>Only names, usernames and emails cross. Details and reporting lines stay here.</List.Item>
      </List>
      {options.length === 0 ? (
        <Text size="sm" c="dimmed">There is no other organization you can share this unit with.</Text>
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
              { unitId: unit.id, to },
              {
                onSuccess: (made) => {
                  notifications.show({ title: 'Shared', message: `${unit.name} is waiting for ${made.to.name} to accept.`, color: 'teal' });
                  onClose();
                },
              },
            );
          }}
        >
          Share unit
        </Button>
      </Group>
    </Stack>
  );
}
